"""Authentication, scrypt password hashing, HS256 JWT tokens, refresh rotation, and RBAC."""
from __future__ import annotations

import base64
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from enum import Enum
import hashlib
import hmac
import json
import secrets
from typing import Any, Callable
import uuid

from fastapi import Depends, Header, HTTPException, Request, status


class Role(str, Enum):
    CUSTOMER = "Customer"
    RESTAURANT_OPERATOR = "RestaurantOperator"
    DELIVERY_PARTNER = "DeliveryPartner"
    FLEET_OPERATOR = "FleetOperator"
    ENGINEERING_ADMIN = "EngineeringAdmin"
    READ_ONLY_ANALYST = "ReadOnlyAnalyst"


ROLE_PERMISSIONS: dict[Role, frozenset[str]] = {
    Role.CUSTOMER: frozenset({"orders:create", "orders:read_own", "orders:cancel_own", "reviews:create"}),
    Role.RESTAURANT_OPERATOR: frozenset({"prep:read_own", "prep:manage_own", "orders:read_restaurant"}),
    Role.DELIVERY_PARTNER: frozenset({"assignments:read_own", "assignments:update_own"}),
    Role.FLEET_OPERATOR: frozenset({
        "fleet:operate",
        "routing:compute",
        "allocation:execute",
        "batching:execute",
        "quality:execute",
        "des:control",
        "orders:read_all",
        "metrics:read",
    }),
    Role.ENGINEERING_ADMIN: frozenset({
        "admin:all",
        "fleet:operate",
        "routing:compute",
        "allocation:execute",
        "batching:execute",
        "quality:execute",
        "des:control",
        "benchmarks:run",
        "orders:read_all",
        "metrics:read",
        "simulation:control",
    }),
    Role.READ_ONLY_ANALYST: frozenset({"metrics:read", "benchmarks:read", "des:read", "orders:read_all"}),
}


def hash_password(password: str, *, salt: bytes | None = None) -> str:
    """Hash a password using standard NIST/OWASP scrypt KDF."""
    if not password or len(password) < 6:
        raise ValueError("Password must be at least 6 characters")
    salt_bytes = salt or secrets.token_bytes(16)
    n, r, p = 16384, 8, 1
    derived = hashlib.scrypt(password.encode("utf-8"), salt=salt_bytes, n=n, r=r, p=p, dklen=32)
    return f"scrypt${n}${r}${p}${salt_bytes.hex()}${derived.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Constant-time password verification against a stored scrypt hash."""
    try:
        scheme, n_s, r_s, p_s, salt_hex, hash_hex = stored_hash.split("$")
        if scheme != "scrypt":
            return False
        derived = hashlib.scrypt(
            password.encode("utf-8"),
            salt=bytes.fromhex(salt_hex),
            n=int(n_s),
            r=int(r_s),
            p=int(p_s),
            dklen=32,
        )
        return hmac.compare_digest(derived, bytes.fromhex(hash_hex))
    except Exception:
        return False


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    pad = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode((data + pad).encode("ascii"))


def create_jwt_token(
    *,
    subject: str,
    role: Role,
    secret_key: str,
    token_type: str,
    ttl_seconds: int,
    entity_id: str | None = None,
    jti: str | None = None,
) -> tuple[str, str, int]:
    """Create a standard RFC 7519 HS256 JWT without external vulnerable deps."""
    now = int(datetime.now(timezone.utc).timestamp())
    exp = now + ttl_seconds
    token_jti = jti or uuid.uuid4().hex
    header = {"alg": "HS256", "typ": "JWT"}
    payload: dict[str, Any] = {
        "sub": subject,
        "role": role.value,
        "type": token_type,
        "jti": token_jti,
        "iat": now,
        "exp": exp,
    }
    if entity_id:
        payload["entity_id"] = entity_id
    h_b64 = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    p_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{h_b64}.{p_b64}".encode("ascii")
    sig = hmac.new(secret_key.encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{h_b64}.{p_b64}.{_b64url_encode(sig)}", token_jti, exp


def decode_jwt_token(token: str, *, secret_key: str, expected_type: str | None = None) -> dict[str, Any]:
    """Verify HS256 signature, expiry, and token type."""
    try:
        parts = token.split(".")
        if len(parts) != 3:
            raise ValueError("Malformed JWT")
        h_b64, p_b64, s_b64 = parts
        header = json.loads(_b64url_decode(h_b64).decode("utf-8"))
        if header.get("alg") != "HS256":
            raise ValueError("Unsupported JWT algorithm")
        signing_input = f"{h_b64}.{p_b64}".encode("ascii")
        expected_sig = hmac.new(secret_key.encode("utf-8"), signing_input, hashlib.sha256).digest()
        actual_sig = _b64url_decode(s_b64)
        if not hmac.compare_digest(expected_sig, actual_sig):
            raise ValueError("Invalid JWT signature")
        payload = json.loads(_b64url_decode(p_b64).decode("utf-8"))
        now = int(datetime.now(timezone.utc).timestamp())
        if int(payload.get("exp", 0)) <= now:
            raise ValueError("Token expired")
        if expected_type and payload.get("type") != expected_type:
            raise ValueError(f"Expected {expected_type} token")
        return payload
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError("Invalid token") from exc


@dataclass
class UserRecord:
    user_id: str
    email: str
    password_hash: str
    role: Role
    entity_id: str | None = None
    is_active: bool = True


@dataclass
class RefreshTokenRecord:
    jti: str
    user_id: str
    expires_at: int
    revoked: bool = False
    replaced_by: str | None = None


@dataclass
class AuthContext:
    user_id: str
    role: Role
    entity_id: str | None
    jti: str
    auth_method: str = "jwt"

    def has_permission(self, permission: str) -> bool:
        perms = ROLE_PERMISSIONS.get(self.role, frozenset())
        return "admin:all" in perms or permission in perms


class AuthService:
    """In-process user & refresh-token store (backed by PostgreSQL schema in 0009)."""

    def __init__(self, *, secret_key: str, environment: str = "development", access_ttl_seconds: int = 900, refresh_ttl_seconds: int = 604800) -> None:
        self.secret_key = secret_key
        self.environment = environment
        self.access_ttl_seconds = access_ttl_seconds
        self.refresh_ttl_seconds = refresh_ttl_seconds
        self._users_by_email: dict[str, UserRecord] = {}
        self._users_by_id: dict[str, UserRecord] = {}
        self._refresh_tokens: dict[str, RefreshTokenRecord] = {}
        self._revoked_access_jtis: set[str] = set()
        if environment in ("development", "testing"):
            self._seed_dev_accounts()

    def _seed_dev_accounts(self) -> None:
        dev_accounts = [
            ("usr-cust-1", "customer@zestflow.local", "CustDev#2026", Role.CUSTOMER, "CUST-1"),
            ("usr-cust-2", "customer2@zestflow.local", "CustDev#2026", Role.CUSTOMER, "CUST-2"),
            ("usr-rest-1", "restaurant@zestflow.local", "RestDev#2026", Role.RESTAURANT_OPERATOR, "REST-1"),
            ("usr-rider-1", "rider@zestflow.local", "RiderDev#2026", Role.DELIVERY_PARTNER, "R1"),
            ("usr-fleet-1", "fleet@zestflow.local", "FleetDev#2026", Role.FLEET_OPERATOR, None),
            ("usr-admin-1", "admin@zestflow.local", "AdminDev#2026", Role.ENGINEERING_ADMIN, None),
            ("usr-analyst-1", "analyst@zestflow.local", "AnalystDev#2026", Role.READ_ONLY_ANALYST, None),
        ]
        for uid, email, pw, role, eid in dev_accounts:
            self.register_user(user_id=uid, email=email, password=pw, role=role, entity_id=eid)

    def register_user(self, *, user_id: str, email: str, password: str, role: Role, entity_id: str | None = None) -> UserRecord:
        norm_email = email.strip().lower()
        rec = UserRecord(
            user_id=user_id,
            email=norm_email,
            password_hash=hash_password(password),
            role=role,
            entity_id=entity_id,
        )
        self._users_by_email[norm_email] = rec
        self._users_by_id[user_id] = rec
        return rec

    def authenticate(self, email: str, password: str) -> dict[str, Any]:
        norm_email = email.strip().lower()
        user = self._users_by_email.get(norm_email)
        # Constant-time style dummy verification to mitigate user enumeration
        if user is None:
            verify_password(password, "scrypt$16384$8$1$" + ("00" * 16) + "$" + ("00" * 32))
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
        if not user.is_active or not verify_password(password, user.password_hash):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
        return self._issue_token_pair(user)

    def _issue_token_pair(self, user: UserRecord) -> dict[str, Any]:
        access_tok, _, access_exp = create_jwt_token(
            subject=user.user_id,
            role=user.role,
            secret_key=self.secret_key,
            token_type="access",
            ttl_seconds=self.access_ttl_seconds,
            entity_id=user.entity_id,
        )
        refresh_tok, refresh_jti, refresh_exp = create_jwt_token(
            subject=user.user_id,
            role=user.role,
            secret_key=self.secret_key,
            token_type="refresh",
            ttl_seconds=self.refresh_ttl_seconds,
            entity_id=user.entity_id,
        )
        self._refresh_tokens[refresh_jti] = RefreshTokenRecord(
            jti=refresh_jti,
            user_id=user.user_id,
            expires_at=refresh_exp,
        )
        return {
            "access_token": access_tok,
            "refresh_token": refresh_tok,
            "token_type": "bearer",
            "expires_in": self.access_ttl_seconds,
            "expires_at": access_exp,
            "user": {
                "user_id": user.user_id,
                "email": user.email,
                "role": user.role.value,
                "entity_id": user.entity_id,
            },
        }

    def refresh(self, refresh_token: str) -> dict[str, Any]:
        try:
            payload = decode_jwt_token(refresh_token, secret_key=self.secret_key, expected_type="refresh")
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc
        jti = str(payload.get("jti", ""))
        rec = self._refresh_tokens.get(jti)
        if rec is None or rec.revoked:
            # Refresh token reuse detected: revoke all tokens for this user
            if rec is not None:
                for rt in self._refresh_tokens.values():
                    if rt.user_id == rec.user_id:
                        rt.revoked = True
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token revoked or unknown")
        user = self._users_by_id.get(rec.user_id)
        if user is None or not user.is_active:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Account inactive")
        new_pair = self._issue_token_pair(user)
        new_payload = decode_jwt_token(new_pair["refresh_token"], secret_key=self.secret_key, expected_type="refresh")
        rec.revoked = True
        rec.replaced_by = str(new_payload["jti"])
        return new_pair

    def logout(self, *, access_token: str | None = None, refresh_token: str | None = None) -> None:
        if access_token:
            try:
                p = decode_jwt_token(access_token, secret_key=self.secret_key, expected_type="access")
                self._revoked_access_jtis.add(str(p.get("jti", "")))
            except ValueError:
                pass
        if refresh_token:
            try:
                p = decode_jwt_token(refresh_token, secret_key=self.secret_key, expected_type="refresh")
                rec = self._refresh_tokens.get(str(p.get("jti", "")))
                if rec is not None:
                    rec.revoked = True
            except ValueError:
                pass

    def verify_access_token(self, token: str) -> AuthContext:
        try:
            payload = decode_jwt_token(token, secret_key=self.secret_key, expected_type="access")
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc
        jti = str(payload.get("jti", ""))
        if jti in self._revoked_access_jtis:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Access token revoked")
        return AuthContext(
            user_id=str(payload["sub"]),
            role=Role(str(payload["role"])),
            entity_id=payload.get("entity_id"),
            jti=jti,
            auth_method="jwt",
        )

    async def seed_dev_users_pg(self, pg_engine_manager: Any, auth_repo: Any) -> None:
        if pg_engine_manager is None or self.environment not in ("development", "testing"):
            return
        async with pg_engine_manager.session_factory() as session:
            for user in self._users_by_id.values():
                await auth_repo.upsert_user(
                    session,
                    user_id=user.user_id,
                    email=user.email,
                    password_hash=user.password_hash,
                    role=user.role.value,
                    entity_id=user.entity_id,
                )

    async def authenticate_async(self, email: str, password: str, pg_engine_manager: Any = None, auth_repo: Any = None) -> dict[str, Any]:
        if pg_engine_manager is None or auth_repo is None:
            return self.authenticate(email, password)
        norm_email = email.strip().lower()
        async with pg_engine_manager.session_factory() as session:
            row = await auth_repo.get_user_by_email(session, norm_email)
            if row is None:
                verify_password(password, "scrypt$16384$8$1$" + ("00" * 16) + "$" + ("00" * 32))
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
            if not row["is_active"] or not verify_password(password, row["password_hash"]):
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
            user = UserRecord(
                user_id=row["user_id"],
                email=row["email"],
                password_hash=row["password_hash"],
                role=Role(row["role"]),
                entity_id=row["entity_id"],
                is_active=bool(row["is_active"]),
            )
            pair = self._issue_token_pair(user)
            p_ref = decode_jwt_token(pair["refresh_token"], secret_key=self.secret_key, expected_type="refresh")
            await auth_repo.create_refresh_token(session, jti=str(p_ref["jti"]), user_id=user.user_id, expires_at=int(p_ref["exp"]))
            return pair

    async def refresh_async(self, refresh_token: str, pg_engine_manager: Any = None, auth_repo: Any = None) -> dict[str, Any]:
        if pg_engine_manager is None or auth_repo is None:
            return self.refresh(refresh_token)
        try:
            payload = decode_jwt_token(refresh_token, secret_key=self.secret_key, expected_type="refresh")
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc
        old_jti = str(payload.get("jti", ""))
        new_jti = uuid.uuid4().hex
        new_exp = int(datetime.now(timezone.utc).timestamp()) + self.refresh_ttl_seconds
        async with pg_engine_manager.session_factory() as session:
            uid = await auth_repo.rotate_refresh_token(session, old_jti=old_jti, new_jti=new_jti, new_expires_at=new_exp)
            if uid is None:
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token revoked or unknown")
            row = await auth_repo.get_user_by_id(session, uid)
            if row is None or not row["is_active"]:
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Account inactive")
            role = Role(row["role"])
            access_tok, _, access_exp = create_jwt_token(
                subject=uid, role=role, secret_key=self.secret_key, token_type="access", ttl_seconds=self.access_ttl_seconds, entity_id=row["entity_id"]
            )
            refresh_tok, _, _ = create_jwt_token(
                subject=uid, role=role, secret_key=self.secret_key, token_type="refresh", ttl_seconds=self.refresh_ttl_seconds, entity_id=row["entity_id"], jti=new_jti
            )
            return {
                "access_token": access_tok,
                "refresh_token": refresh_tok,
                "token_type": "bearer",
                "expires_in": self.access_ttl_seconds,
                "expires_at": access_exp,
                "user": {"user_id": uid, "email": row["email"], "role": role.value, "entity_id": row["entity_id"]},
            }

    async def logout_async(self, *, access_token: str | None = None, refresh_token: str | None = None, pg_engine_manager: Any = None, auth_repo: Any = None) -> None:
        self.logout(access_token=access_token, refresh_token=refresh_token)
        if pg_engine_manager is None or auth_repo is None:
            return
        async with pg_engine_manager.session_factory() as session:
            if access_token:
                try:
                    p = decode_jwt_token(access_token, secret_key=self.secret_key, expected_type="access")
                    await auth_repo.revoke_access_token(session, jti=str(p.get("jti", "")), expires_at=int(p.get("exp", 0)))
                except ValueError:
                    pass
            if refresh_token:
                try:
                    p = decode_jwt_token(refresh_token, secret_key=self.secret_key, expected_type="refresh")
                    await auth_repo.revoke_refresh_token(session, str(p.get("jti", "")))
                except ValueError:
                    pass

    async def verify_access_token_async(self, token: str, pg_engine_manager: Any = None, auth_repo: Any = None) -> AuthContext:
        ctx = self.verify_access_token(token)
        if pg_engine_manager is not None and auth_repo is not None:
            async with pg_engine_manager.session_factory() as session:
                if await auth_repo.is_access_token_revoked(session, ctx.jti):
                    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Access token revoked")
        return ctx


def build_auth_dependency(get_auth_service: Callable[[], AuthService], *, allowed_roles: tuple[Role, ...] | None = None, required: bool = True):
    """Create a FastAPI dependency enforcing JWT/RBAC authorization."""

    async def _dependency(
        request: Request,
        authorization: str | None = Header(default=None),
    ) -> AuthContext | None:
        svc = get_auth_service()
        if not authorization:
            if required:
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
            return None
        if not authorization.lower().startswith("bearer "):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid authorization scheme")
        token = authorization.split(" ", 1)[1].strip()
        ctx = svc.verify_access_token(token)
        if allowed_roles and ctx.role not in allowed_roles and ctx.role != Role.ENGINEERING_ADMIN:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=f"Role {ctx.role.value} is not permitted")
        request.state.auth_context = ctx
        return ctx

    return _dependency
