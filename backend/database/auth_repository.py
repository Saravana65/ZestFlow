"""PostgreSQL-backed authentication, atomic refresh rotation, revocation, and audit persistence."""
from __future__ import annotations

from typing import Any, Optional

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession


class AuthRepository:
    """Durable PostgreSQL storage for users, refresh tokens, revoked access JTIs, and audit logs."""

    async def upsert_user(
        self,
        session: AsyncSession,
        *,
        user_id: str,
        email: str,
        password_hash: str,
        role: str,
        entity_id: Optional[str] = None,
    ) -> None:
        await session.execute(
            text(
                """
                INSERT INTO zf_users (user_id, email, password_hash, role, entity_id, is_active)
                VALUES (:user_id, :email, :password_hash, :role, :entity_id, true)
                ON CONFLICT (email) DO NOTHING
                """
            ),
            {
                "user_id": user_id,
                "email": email.strip().lower(),
                "password_hash": password_hash,
                "role": role,
                "entity_id": entity_id,
            },
        )
        await session.commit()

    async def get_user_by_email(self, session: AsyncSession, email: str) -> Optional[dict[str, Any]]:
        res = await session.execute(
            text(
                "SELECT user_id, email, password_hash, role, entity_id, is_active FROM zf_users WHERE email = :email"
            ),
            {"email": email.strip().lower()},
        )
        row = res.mappings().first()
        return dict(row) if row else None

    async def get_user_by_id(self, session: AsyncSession, user_id: str) -> Optional[dict[str, Any]]:
        res = await session.execute(
            text(
                "SELECT user_id, email, password_hash, role, entity_id, is_active FROM zf_users WHERE user_id = :uid"
            ),
            {"uid": user_id},
        )
        row = res.mappings().first()
        return dict(row) if row else None

    async def create_refresh_token(self, session: AsyncSession, *, jti: str, user_id: str, expires_at: int) -> None:
        await session.execute(
            text(
                """
                INSERT INTO zf_refresh_tokens (jti, user_id, expires_at, revoked)
                VALUES (:jti, :user_id, :expires_at, false)
                """
            ),
            {"jti": jti, "user_id": user_id, "expires_at": expires_at},
        )
        await session.commit()

    async def rotate_refresh_token(
        self,
        session: AsyncSession,
        *,
        old_jti: str,
        new_jti: str,
        new_expires_at: int,
    ) -> Optional[str]:
        """Atomically revoke old_jti and insert new_jti; returns user_id or None if already revoked/missing."""
        res = await session.execute(
            text(
                """
                UPDATE zf_refresh_tokens
                SET revoked = true, replaced_by = :new_jti
                WHERE jti = :old_jti AND revoked = false
                RETURNING user_id
                """
            ),
            {"old_jti": old_jti, "new_jti": new_jti},
        )
        row = res.first()
        if row is None:
            # Check if reuse occurred and revoke entire token family for that user
            reuse_res = await session.execute(
                text("SELECT user_id FROM zf_refresh_tokens WHERE jti = :old_jti"),
                {"old_jti": old_jti},
            )
            reuse_row = reuse_res.first()
            if reuse_row is not None:
                await session.execute(
                    text("UPDATE zf_refresh_tokens SET revoked = true WHERE user_id = :uid"),
                    {"uid": reuse_row[0]},
                )
            await session.commit()
            return None

        user_id = str(row[0])
        await session.execute(
            text(
                """
                INSERT INTO zf_refresh_tokens (jti, user_id, expires_at, revoked)
                VALUES (:jti, :user_id, :expires_at, false)
                """
            ),
            {"jti": new_jti, "user_id": user_id, "expires_at": new_expires_at},
        )
        await session.commit()
        return user_id

    async def revoke_refresh_token(self, session: AsyncSession, jti: str) -> None:
        await session.execute(
            text("UPDATE zf_refresh_tokens SET revoked = true WHERE jti = :jti"),
            {"jti": jti},
        )
        await session.commit()

    async def revoke_access_token(self, session: AsyncSession, *, jti: str, expires_at: int) -> None:
        await session.execute(
            text(
                """
                INSERT INTO zf_revoked_access_tokens (jti, expires_at)
                VALUES (:jti, :expires_at)
                ON CONFLICT (jti) DO NOTHING
                """
            ),
            {"jti": jti, "expires_at": expires_at},
        )
        await session.commit()

    async def is_access_token_revoked(self, session: AsyncSession, jti: str) -> bool:
        res = await session.execute(
            text("SELECT 1 FROM zf_revoked_access_tokens WHERE jti = :jti"),
            {"jti": jti},
        )
        return res.first() is not None

    async def cleanup_expired(self, session: AsyncSession, now_ts: int) -> int:
        r1 = await session.execute(
            text("DELETE FROM zf_revoked_access_tokens WHERE expires_at <= :now"),
            {"now": now_ts},
        )
        r2 = await session.execute(
            text("DELETE FROM zf_refresh_tokens WHERE expires_at <= :now"),
            {"now": now_ts},
        )
        await session.commit()
        return int((r1.rowcount or 0) + (r2.rowcount or 0))

    async def record_audit_log(
        self,
        session: AsyncSession,
        *,
        correlation_id: str,
        user_id: Optional[str],
        role: Optional[str],
        action: str,
        resource: str,
        status_code: int,
    ) -> None:
        await session.execute(
            text(
                """
                INSERT INTO zf_audit_logs (correlation_id, user_id, role, action, resource, status_code)
                VALUES (:cid, :uid, :role, :action, :resource, :status_code)
                """
            ),
            {
                "cid": correlation_id,
                "uid": user_id,
                "role": role,
                "action": action,
                "resource": resource,
                "status_code": status_code,
            },
        )
        await session.commit()
