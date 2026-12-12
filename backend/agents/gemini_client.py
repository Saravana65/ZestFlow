from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from datetime import datetime
import json
from typing import Any, Generic, Optional, Type, TypeVar

from pydantic import BaseModel, ValidationError

from config import IST_TZ
from core.ai_budget import AIBudgetGuard
from models.intelligence import GroundingSourceRef

try:
    from google import genai
    from google.genai import types

    HAS_GOOGLE_GENAI = True
except ImportError:  # pragma: no cover
    genai = None  # type: ignore[assignment]
    types = None  # type: ignore[assignment]
    HAS_GOOGLE_GENAI = False

TModel = TypeVar("TModel", bound=BaseModel)


@dataclass
class GeminiCallResult(Generic[TModel]):
    ok: bool
    model_id: str
    parsed: Optional[TModel] = None
    raw_text: str = ""
    grounding_sources: list[GroundingSourceRef] = field(default_factory=list)
    search_queries: list[str] = field(default_factory=list)
    prompt_tokens: int = 0
    candidates_tokens: int = 0
    total_tokens: int = 0
    fallback_reason: Optional[str] = None
    error_message: Optional[str] = None


def _extract_grounding_metadata(response: Any) -> tuple[list[GroundingSourceRef], list[str]]:
    sources: list[GroundingSourceRef] = []
    queries: list[str] = []
    now_iso = datetime.now(IST_TZ).isoformat()
    seen_urls: set[str] = set()

    candidates = getattr(response, "candidates", None) or []
    for cand in candidates:
        meta = getattr(cand, "grounding_metadata", None)
        if not meta:
            continue
        raw_queries = getattr(meta, "web_search_queries", None) or []
        for q in raw_queries:
            if isinstance(q, str) and q.strip():
                queries.append(q.strip())

        chunks = getattr(meta, "grounding_chunks", None) or []
        for chunk in chunks:
            web = getattr(chunk, "web", None)
            if not web:
                continue
            url = (getattr(web, "uri", None) or "").strip()
            title = (getattr(web, "title", None) or "").strip() or "Web Source"
            if url.startswith("http") and url not in seen_urls:
                seen_urls.add(url)
                sources.append(
                    GroundingSourceRef(
                        title=title[:200],
                        url=url[:1024],
                        retrieved_at=now_iso,
                    )
                )
    return sources, queries


def _extract_token_usage(response: Any) -> tuple[int, int, int]:
    usage = getattr(response, "usage_metadata", None)
    if not usage:
        return 0, 0, 0
    prompt = int(getattr(usage, "prompt_token_count", 0) or 0)
    candidates = int(getattr(usage, "candidates_token_count", 0) or 0)
    total = int(getattr(usage, "total_token_count", 0) or (prompt + candidates))
    return prompt, candidates, total


def _parse_json_payload(raw_text: str, schema: Type[TModel]) -> TModel:
    cleaned = (raw_text or "").strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if len(lines) >= 3 and lines[0].startswith("```") and lines[-1].startswith("```"):
            cleaned = "\n".join(lines[1:-1]).strip()
    data = json.loads(cleaned)
    return schema.model_validate(data)


class GeminiClientWrapper:
    """
    Async wrapper around the official google-genai SDK with API-budget enforcement,
    timeouts, bounded retries, structured Pydantic output validation, and fallback handling.
    """

    def __init__(
        self,
        api_key: str,
        model_id: str,
        budget_guard: AIBudgetGuard,
        timeout_seconds: float = 20.0,
        max_retries: int = 2,
        max_output_tokens: int = 1024,
        sdk_client: Optional[Any] = None,
    ) -> None:
        self.api_key = (api_key or "").strip()
        self.model_id = (model_id or "gemini-2.5-flash").strip()
        self.budget_guard = budget_guard
        self.timeout_seconds = max(1.0, float(timeout_seconds))
        self.max_retries = max(0, int(max_retries))
        self.max_output_tokens = max(64, int(max_output_tokens))
        self._sdk_client = sdk_client

    def _get_client(self) -> Optional[Any]:
        if self._sdk_client is not None:
            return self._sdk_client
        if not HAS_GOOGLE_GENAI or not self.api_key:
            return None
        self._sdk_client = genai.Client(api_key=self.api_key)
        return self._sdk_client

    async def aclose(self) -> None:
        if self._sdk_client is not None:
            aio = getattr(self._sdk_client, "aio", None)
            aclose_fn = getattr(aio, "aclose", None) if aio else None
            if callable(aclose_fn):
                try:
                    await aclose_fn()
                except Exception:
                    pass
            close_fn = getattr(self._sdk_client, "close", None)
            if callable(close_fn):
                try:
                    close_fn()
                except Exception:
                    pass
            self._sdk_client = None

    @staticmethod
    def _is_non_retryable(exc: BaseException) -> bool:
        msg = str(exc).lower()
        return any(
            token in msg
            for token in (
                "invalid argument",
                "400",
                "401",
                "403",
                "api_key_invalid",
                "permission_denied",
                "schema",
            )
        )

    async def _invoke_model(
        self,
        contents: str,
        response_schema: Optional[Type[TModel]] = None,
        use_search_grounding: bool = False,
        temperature: float = 0.1,
    ) -> Any:
        client = self._get_client()
        if client is None:
            raise RuntimeError("gemini_client_unavailable")

        config_kwargs: dict[str, Any] = {
            "temperature": temperature,
            "max_output_tokens": self.max_output_tokens,
        }
        if response_schema is not None:
            config_kwargs["response_mime_type"] = "application/json"
            config_kwargs["response_schema"] = response_schema
        if use_search_grounding and types is not None:
            config_kwargs["tools"] = [types.Tool(google_search=types.GoogleSearch())]

        config = (
            types.GenerateContentConfig(**config_kwargs)
            if types is not None
            else config_kwargs
        )

        async def _call() -> Any:
            aio_models = client.aio.models
            return await aio_models.generate_content(
                model=self.model_id,
                contents=contents,
                config=config,
            )

        return await asyncio.wait_for(_call(), timeout=self.timeout_seconds)

    async def generate_structured(
        self,
        prompt: str,
        response_schema: Type[TModel],
        use_search_grounding: bool = False,
        temperature: float = 0.1,
    ) -> GeminiCallResult[TModel]:
        if not self.api_key and self._sdk_client is None:
            self.budget_guard.record_fallback("missing_gemini_api_key")
            return GeminiCallResult(
                ok=False,
                model_id=self.model_id,
                fallback_reason="missing_gemini_api_key",
            )

        allowed, deny_reason = await self.budget_guard.check_and_reserve(
            is_search_grounding=use_search_grounding
        )
        if not allowed:
            return GeminiCallResult(
                ok=False,
                model_id=self.model_id,
                fallback_reason=deny_reason or "budget_blocked",
            )

        last_error: Optional[str] = None
        async with self.budget_guard.semaphore:
            for attempt in range(self.max_retries + 1):
                try:
                    response = await self._invoke_model(
                        contents=prompt,
                        response_schema=response_schema,
                        use_search_grounding=use_search_grounding,
                        temperature=temperature,
                    )
                    prompt_tok, cand_tok, total_tok = _extract_token_usage(response)
                    sources, queries = _extract_grounding_metadata(response)
                    raw_text = getattr(response, "text", None) or ""
                    parsed_obj = getattr(response, "parsed", None)

                    if parsed_obj is not None and isinstance(parsed_obj, response_schema):
                        validated = parsed_obj
                    elif parsed_obj is not None and isinstance(parsed_obj, dict):
                        validated = response_schema.model_validate(parsed_obj)
                    else:
                        validated = _parse_json_payload(raw_text, response_schema)

                    await self.budget_guard.record_success(
                        prompt_tokens=prompt_tok,
                        candidates_tokens=cand_tok,
                        total_tokens=total_tok,
                    )
                    return GeminiCallResult(
                        ok=True,
                        model_id=self.model_id,
                        parsed=validated,
                        raw_text=raw_text,
                        grounding_sources=sources,
                        search_queries=queries,
                        prompt_tokens=prompt_tok,
                        candidates_tokens=cand_tok,
                        total_tokens=total_tok,
                    )
                except (ValidationError, json.JSONDecodeError) as exc:
                    last_error = f"malformed_ai_output: {exc}"
                    await self.budget_guard.record_failure("malformed_ai_output")
                    return GeminiCallResult(
                        ok=False,
                        model_id=self.model_id,
                        fallback_reason="malformed_ai_output",
                        error_message=last_error,
                    )
                except asyncio.TimeoutError:
                    last_error = "gemini_timeout"
                    if attempt < self.max_retries:
                        await asyncio.sleep(0.25 * (2**attempt))
                        continue
                    await self.budget_guard.record_failure("gemini_timeout")
                    return GeminiCallResult(
                        ok=False,
                        model_id=self.model_id,
                        fallback_reason="gemini_timeout",
                        error_message=last_error,
                    )
                except Exception as exc:
                    last_error = str(exc)
                    if self._is_non_retryable(exc) or attempt >= self.max_retries:
                        reason = "gemini_provider_error"
                        await self.budget_guard.record_failure(reason)
                        return GeminiCallResult(
                            ok=False,
                            model_id=self.model_id,
                            fallback_reason=reason,
                            error_message=last_error,
                        )
                    await asyncio.sleep(0.25 * (2**attempt))

        await self.budget_guard.record_failure("gemini_provider_error")
        return GeminiCallResult(
            ok=False,
            model_id=self.model_id,
            fallback_reason="gemini_provider_error",
            error_message=last_error,
        )

    async def generate_grounded_text(
        self,
        prompt: str,
        temperature: float = 0.1,
    ) -> GeminiCallResult[BaseModel]:
        """Stage-1 retrieval call for Search Grounding when uncoupled from structured JSON schema."""
        if not self.api_key and self._sdk_client is None:
            self.budget_guard.record_fallback("missing_gemini_api_key")
            return GeminiCallResult(
                ok=False,
                model_id=self.model_id,
                fallback_reason="missing_gemini_api_key",
            )

        allowed, deny_reason = await self.budget_guard.check_and_reserve(
            is_search_grounding=True
        )
        if not allowed:
            return GeminiCallResult(
                ok=False,
                model_id=self.model_id,
                fallback_reason=deny_reason or "budget_blocked",
            )

        async with self.budget_guard.semaphore:
            for attempt in range(self.max_retries + 1):
                try:
                    response = await self._invoke_model(
                        contents=prompt,
                        response_schema=None,
                        use_search_grounding=True,
                        temperature=temperature,
                    )
                    prompt_tok, cand_tok, total_tok = _extract_token_usage(response)
                    sources, queries = _extract_grounding_metadata(response)
                    raw_text = getattr(response, "text", None) or ""
                    await self.budget_guard.record_success(
                        prompt_tokens=prompt_tok,
                        candidates_tokens=cand_tok,
                        total_tokens=total_tok,
                    )
                    return GeminiCallResult(
                        ok=True,
                        model_id=self.model_id,
                        raw_text=raw_text,
                        grounding_sources=sources,
                        search_queries=queries,
                        prompt_tokens=prompt_tok,
                        candidates_tokens=cand_tok,
                        total_tokens=total_tok,
                    )
                except asyncio.TimeoutError:
                    if attempt < self.max_retries:
                        await asyncio.sleep(0.25 * (2**attempt))
                        continue
                    await self.budget_guard.record_failure("gemini_timeout")
                    return GeminiCallResult(
                        ok=False,
                        model_id=self.model_id,
                        fallback_reason="gemini_timeout",
                    )
                except Exception as exc:
                    if self._is_non_retryable(exc) or attempt >= self.max_retries:
                        await self.budget_guard.record_failure("gemini_provider_error")
                        return GeminiCallResult(
                            ok=False,
                            model_id=self.model_id,
                            fallback_reason="gemini_provider_error",
                            error_message=str(exc),
                        )
                    await asyncio.sleep(0.25 * (2**attempt))

        return GeminiCallResult(
            ok=False,
            model_id=self.model_id,
            fallback_reason="gemini_provider_error",
        )
