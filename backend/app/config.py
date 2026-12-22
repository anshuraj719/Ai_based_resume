"""
config.py - every setting Leo's backend reads, gathered in ONE place.

WHERE SETTINGS COME FROM
    * On your computer:  backend/.env      (copy .env.example to start)
    * On Render:         the "Environment" tab of the service
                         (render.yaml already lists the important ones)
    Real environment variables always beat the .env file, so a value set on
    Render can never be overridden by a stray file.

YOU WILL EDIT THIS FILE WHEN
    * you want to support another AI provider  ->  add one line to PRESETS
    * you want different built-in defaults     ->  change the numbers in load_settings()
    Everything else (key, model, limits) is changed with environment variables,
    not with code.
"""

from __future__ import annotations

import json
import logging
import os
from collections.abc import Mapping
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv

log = logging.getLogger("leo.config")

# This file is backend/app/config.py, so two folders up is the backend/ folder.
BACKEND_DIR = Path(__file__).resolve().parent.parent

# Read backend/.env if it exists. On Render there is no such file, so this line
# quietly does nothing there. It never overwrites a real environment variable.
load_dotenv(BACKEND_DIR / ".env")


# ── 1. AI providers ───────────────────────────────────────────────────────────
# Almost every AI company offers an "OpenAI-style" chat endpoint:
#
#       POST  {base_url}/chat/completions      with the header  Authorization: Bearer <key>
#
# That is the one door we knock on. Supporting a new provider usually means adding
# ONE line below (or using LLM_PROVIDER=custom together with LLM_BASE_URL).
#
# The defaults were checked against each provider's docs on 19 Dec 2026.
# GOTCHA: model names get renamed and retired often (Groq retired its Llama 3.3
#         model in Aug 2026, for example). If Leo suddenly says "can't answer" and
#         the logs show HTTP 404, set LLM_MODEL to a current name from your
#         provider's docs.


@dataclass(frozen=True)
class Preset:
    """What we know about one provider."""

    base_url: str  # where the provider's OpenAI-style API lives
    model: str  # default model; "" means "you must set LLM_MODEL yourself"
    extra_body: dict  # extra JSON fields sent with every request ({} = none)


PRESETS: dict[str, Preset] = {
    # Google Gemini. "-latest" is an alias that Google keeps pointing at the newest Flash model.
    # reasoning_effort "low" keeps the model's hidden "thinking" short, so answers stay fast
    # and do not run out of tokens before the visible text starts.
    "gemini": Preset(
        "https://generativelanguage.googleapis.com/v1beta/openai",
        "gemini-flash-latest",
        {"reasoning_effort": "low"},
    ),
    # Groq. gpt-oss is a reasoning model, so the same "keep thinking short" switch applies.
    "groq": Preset(
        "https://api.groq.com/openai/v1", "openai/gpt-oss-120b", {"reasoning_effort": "low"}
    ),
    # Mistral. "-latest" is their always-current alias.
    "mistral": Preset("https://api.mistral.ai/v1", "mistral-small-latest", {}),
    # DeepSeek. We switch "thinking" off because Leo only needs short, factual answers.
    "deepseek": Preset(
        "https://api.deepseek.com", "deepseek-flash", {"thinking": {"type": "disabled"}}
    ),
    # OpenRouter hosts hundreds of models, so there is no sensible default: set LLM_MODEL yourself.
    "openrouter": Preset("https://openrouter.ai/api/v1", "", {}),
    # Any other provider that speaks the OpenAI-style format. Needs LLM_BASE_URL and LLM_MODEL.
    "custom": Preset("", "", {}),
}


# ── 2. Websites allowed to call this API ──────────────────────────────────────
# While you develop, the React site runs at one of these addresses. On Render you
# replace the whole list with your real site address using ALLOWED_ORIGINS.
DEV_ORIGINS = (
    "http://localhost:5173",  # the Vite dev server (npm run dev)
    "http://127.0.0.1:5173",
    "http://localhost:8000",  # this server's own /docs page (only when DEBUG=1)
    "http://127.0.0.1:8000",
)


# ── 3. The Settings object ────────────────────────────────────────────────────
@dataclass(frozen=True)
class Settings:
    """All settings in one read-only object. Build one with load_settings()."""

    provider: str  # "gemini", "groq", ... ("" when not set)
    api_key: str  # SECRET. Never print or log it.
    base_url: str  # provider address, without /chat/completions
    model: str  # which model answers
    extra_body: dict  # provider-specific extras sent with each request
    max_tokens: int  # longest answer we allow
    temperature: float | None  # how adventurous the wording is; None = the provider decides
    timeout_s: float  # how long we wait for the provider
    owner_name: str  # whose portfolio this is
    allowed_origins: tuple[str, ...]  # websites allowed to call this API
    rate_limit: int  # questions per visitor ...
    rate_window_s: int  # ... per this many seconds
    daily_limit: int  # questions per day, all visitors together
    debug: bool  # True = also serve the interactive /docs page
    knowledge_dir: Path  # folder with the .md files Leo reads
    config_error: str = ""  # a mistake we found while reading the settings

    @property
    def problem(self) -> str | None:
        """Plain-English reason Leo cannot answer yet, or None when everything is set."""
        if self.config_error:
            return self.config_error
        if not self.provider:
            return "LLM_PROVIDER is not set. Set it to one of: " + ", ".join(PRESETS) + "."
        if self.provider not in PRESETS:
            return (
                f"LLM_PROVIDER={self.provider!r} is not known. Use one of: "
                + ", ".join(PRESETS)
                + "."
            )
        if not self.api_key:
            return "LLM_API_KEY is not set."
        if not self.base_url:
            return "LLM_BASE_URL is not set (the 'custom' provider needs it)."
        if not self.model:
            return "LLM_MODEL is not set (this provider has no default model)."
        return None


def _read_number(env: Mapping[str, str], name: str, default):
    """Read a numeric setting. A missing or invalid value falls back to the default."""
    raw = env.get(name, "").strip()
    if not raw:
        return default
    try:
        # type(default) is int or float, so "20" becomes 20 and "25" becomes 25.0 as needed.
        return type(default)(raw)
    except ValueError:
        log.warning("%s=%r is not a number, so the default (%s) is used.", name, raw, default)
        return default


def _read_temperature(env: Mapping[str, str]) -> float | None:
    """LLM_TEMPERATURE is optional. When it is empty or invalid we send none at all.

    WHY optional? Lower values (about 0.3 to 0.5) make answers steadier and more factual,
    higher ones more varied. But some newer models refuse any value except their own default,
    so the safe default is to send nothing and let the provider choose.
    """
    raw = env.get("LLM_TEMPERATURE", "").strip()
    if not raw:
        return None
    try:
        value = float(raw)
    except ValueError:
        value = -1.0
    if not 0.0 <= value <= 2.0:
        log.warning("LLM_TEMPERATURE=%r is not a number from 0 to 2, so none is sent.", raw)
        return None
    return value


def load_settings(env: Mapping[str, str] | None = None) -> Settings:
    """Read the environment and return a Settings object.

    WHY does it take `env` as a parameter? Tests can pass a plain dict and never
    touch the real environment. In the app we call it with no argument.
    """
    env = os.environ if env is None else env

    provider = env.get("LLM_PROVIDER", "").strip().lower()
    preset = PRESETS.get(provider)

    # The key. We also accept the name each provider uses in its own docs
    # (GEMINI_API_KEY, GROQ_API_KEY, ...) so copy-pasting from their tutorials works.
    api_key = env.get("LLM_API_KEY", "").strip()
    if not api_key and provider:
        api_key = env.get(f"{provider.upper()}_API_KEY", "").strip()

    # Your own LLM_BASE_URL / LLM_MODEL win over the preset's defaults.
    base_url = env.get("LLM_BASE_URL", "").strip() or (preset.base_url if preset else "")
    model = env.get("LLM_MODEL", "").strip() or (preset.model if preset else "")

    # Extra request fields. LLM_EXTRA_BODY replaces the preset's extras entirely,
    # so LLM_EXTRA_BODY={} means "send nothing extra".
    extra_body = dict(preset.extra_body) if preset else {}
    config_error = ""
    raw_extra = env.get("LLM_EXTRA_BODY", "").strip()
    if raw_extra:
        try:
            parsed = json.loads(raw_extra)
            if not isinstance(parsed, dict):
                raise ValueError("it must be a JSON object")
            extra_body = parsed
        except ValueError as exc:  # json.JSONDecodeError is a ValueError too
            config_error = (
                'LLM_EXTRA_BODY must be a JSON object such as {"reasoning_effort": "low"} ('
                + str(exc)
                + ")"
            )

    # Comma-separated list -> tuple. We tidy each entry because browsers send origins
    # in one fixed shape: lower-case and without a trailing slash ("https://site.com",
    # never "https://Site.com/"). An address typed any other way would never match.
    origins = (
        tuple(
            o.strip().rstrip("/").lower()
            for o in env.get("ALLOWED_ORIGINS", "").split(",")
            if o.strip()
        )
        or DEV_ORIGINS
    )

    return Settings(
        provider=provider,
        api_key=api_key,
        base_url=base_url,
        model=model,
        extra_body=extra_body,
        # A ceiling, not a target: answers are about 100 to 250 tokens. It is generous because
        # some models spend part of it on hidden "thinking" before they start writing.
        max_tokens=_read_number(env, "LLM_MAX_TOKENS", 2048),
        temperature=_read_temperature(env),
        # Wait at most this long for the provider, per try.
        timeout_s=_read_number(env, "LLM_TIMEOUT_SECONDS", 25.0),
        owner_name=env.get("OWNER_NAME", "").strip() or "Anshu Raj",
        allowed_origins=origins,
        # Each visitor gets 20 questions per 10 minutes ...
        rate_limit=_read_number(env, "RATE_LIMIT", 20),
        rate_window_s=_read_number(env, "RATE_WINDOW_SECONDS", 600),
        # ... and everyone together gets 500 a day.
        daily_limit=_read_number(env, "DAILY_LIMIT", 500),
        debug=env.get("DEBUG", "").strip().lower() in {"1", "true", "yes", "on"},
        knowledge_dir=BACKEND_DIR / "knowledge",
        config_error=config_error,
    )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """The app's settings, read once and remembered (lru_cache = "remember the first answer")."""
    return load_settings()
