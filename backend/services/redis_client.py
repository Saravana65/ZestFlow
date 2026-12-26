"""Phase 11B Redis Client, Keyspace Convention, Cache-Aside, and Pub/Sub Support."""
from __future__ import annotations

import hashlib
import json
import logging
from typing import Any, Optional

logger = logging.getLogger("zestflow.redis")


class RedisService:
    """Async Redis wrapper with namespaced keyspace, pooling, hit/miss metrics, and safe degradation."""

    def __init__(
        self,
        *,
        redis_url: str,
        environment: str = "development",
        enabled: bool = False,
        socket_timeout: float = 2.0,
        max_connections: int = 50,
    ) -> None:
        self.redis_url = redis_url
        self.environment = environment
        self.enabled = bool(enabled and redis_url)
        self.socket_timeout = socket_timeout
        self.max_connections = max_connections
        self._client: Any = None
        self.connected: bool = False
        self.cache_hits: int = 0
        self.cache_misses: int = 0
        self.cache_errors: int = 0
        self.pubsub_published: int = 0

    @property
    def namespace(self) -> str:
        env_short = {"development": "dev", "testing": "test", "staging": "stg", "production": "prod"}.get(
            self.environment, self.environment
        )
        return f"zf:{env_short}"

    def key(self, category: str, *parts: str) -> str:
        clean = ":".join(str(p).strip().replace(" ", "_") for p in parts if p is not None)
        return f"{self.namespace}:{category}:{clean}"

    def cache_key(self, domain: str, version: str, payload: Any) -> str:
        digest = hashlib.sha256(json.dumps(payload, sort_keys=True, default=str).encode("utf-8")).hexdigest()[:24]
        return self.key("cache", domain, version, digest)

    async def initialize(self) -> bool:
        if not self.enabled:
            self.connected = False
            return False
        try:
            import redis.asyncio as aioredis

            self._client = aioredis.from_url(
                self.redis_url,
                encoding="utf-8",
                decode_responses=True,
                max_connections=self.max_connections,
                socket_timeout=self.socket_timeout,
                socket_connect_timeout=self.socket_timeout,
                retry_on_timeout=True,
            )
            await self._client.ping()
            self.connected = True
            return True
        except Exception as exc:
            logger.warning("Redis initialization failed (%s)", type(exc).__name__)
            self.connected = False
            return False

    async def ping(self) -> bool:
        if not self.enabled or self._client is None:
            self.connected = False
            return False
        try:
            await self._client.ping()
            self.connected = True
            return True
        except Exception:
            self.connected = False
            return False

    async def close(self) -> None:
        if self._client is not None:
            try:
                await self._client.aclose()
            except Exception:
                pass
            self._client = None
        self.connected = False

    @property
    def client(self) -> Any:
        return self._client

    async def get_json(self, cache_key: str) -> Optional[Any]:
        if not self.enabled or self._client is None:
            return None
        try:
            raw = await self._client.get(cache_key)
            if raw is None:
                self.cache_misses += 1
                return None
            self.cache_hits += 1
            return json.loads(raw)
        except Exception:
            self.cache_errors += 1
            return None

    async def set_json(self, cache_key: str, value: Any, *, ttl_seconds: int = 300) -> bool:
        if not self.enabled or self._client is None:
            return False
        try:
            await self._client.set(cache_key, json.dumps(value, default=str), ex=max(1, int(ttl_seconds)))
            return True
        except Exception:
            self.cache_errors += 1
            return False

    async def delete_key(self, cache_key: str) -> bool:
        if not self.enabled or self._client is None:
            return False
        try:
            await self._client.delete(cache_key)
            return True
        except Exception:
            self.cache_errors += 1
            return False

    async def publish_json(self, channel: str, payload: dict[str, Any]) -> bool:
        if not self.enabled or self._client is None:
            return False
        try:
            await self._client.publish(channel, json.dumps(payload, default=str))
            self.pubsub_published += 1
            return True
        except Exception:
            self.cache_errors += 1
            return False
