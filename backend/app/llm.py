"""
llm.py - the ONLY file that talks to the AI provider.

THE IDEA
    We send the provider a list of messages and get one text answer back:

        [ system ]  "You are Leo ... PROFILE: ..."   <- Leo's rules + the resume
        [ user   ]  "What is Nexora?"                <- what the visitor typed
        [ ...earlier turns of the chat... ]

    Nearly every provider accepts this same "OpenAI-style" format, which is why
    one small function can serve Gemini, Groq, Mistral, DeepSeek, OpenRouter and more.

WHAT CAN GO WRONG, AND WHAT WE DO
    * provider hiccup (HTTP 5xx, network error, timeout)  -> retry ONCE after a short pause
    * key rejected (401/403), wrong model (404)           -> LLMError with advice for YOU in .hint
    * free quota used up (429)                            -> LLMError("busy")

    The advice in .hint goes to the server logs (Render dashboard > Logs).
    Visitors only ever see a short code such as "busy", never the details.

You'd edit this file when a provider needs something special in its request
(or, much more often, you would just use LLM_EXTRA_BODY instead of editing code).
"""

from __future__ import annotations

import asyncio
import logging
import re
from typing import Any

import httpx

from .config import Settings

log = logging.getLogger("leo.llm")

RETRY_STATUSES = {500, 502, 503, 504}  # "the provider stumbled": worth one more try
RETRY_DELAY_S = 1.0  # pause before that second try

# Some models think out loud inside <think> ... </think>. Visitors should never see that.
_THINK_BLOCK = re.compile(r"<think>.*?</think>", re.DOTALL)

# The end of a sentence: ". " or "! " or "? " (maybe with a closing quote or bracket), or the
# end of the text.
_SENTENCE_END = re.compile(r"[.!?][\"')\]]*(?=\s|$)")


class LLMError(Exception):
    """Something went wrong while asking the AI provider.

    code  - a short word the website understands: "busy", "timeout", "upstream" or "empty"
    hint  - plain-English advice for YOU, the owner. It is logged, never sent to visitors.
    """

    def __init__(self, code: str, hint: str = ""):
        super().__init__(f"{code}: {hint}")
        self.code = code
        self.hint = hint


def build_request(
    settings: Settings, system_prompt: str, messages: list[dict]
) -> tuple[str, dict, dict]:
    """Assemble the three parts of the HTTP call: address, headers and JSON body.

    It is a separate function so you can read (and test) exactly what is sent.
    NOTE: we send no "temperature" unless you set LLM_TEMPERATURE. Some newer models refuse
    any value except their own default, so leaving it out is the safe choice.
    """
    url = settings.base_url.rstrip("/") + "/chat/completions"
    headers = {
        "Authorization": f"Bearer {settings.api_key}",  # this is where the SECRET key travels
        "Content-Type": "application/json",
    }
    body = {
        "model": settings.model,
        "messages": [{"role": "system", "content": system_prompt}, *messages],
        "max_tokens": settings.max_tokens,
    }
    if settings.temperature is not None:
        body["temperature"] = settings.temperature
    body.update(settings.extra_body)  # provider extras, e.g. {"reasoning_effort": "low"}
    return url, headers, body


async def complete(
    client: httpx.AsyncClient, settings: Settings, system_prompt: str, messages: list[dict]
) -> str:
    """Ask the AI and return its answer as plain text. Raises LLMError on any failure."""
    url, headers, body = build_request(settings, system_prompt, messages)
    response = await _post_with_one_retry(client, url, headers, body)
    if response.status_code >= 400:
        raise _explain_http_error(response)
    return _read_reply(response)


async def _post_with_one_retry(
    client: httpx.AsyncClient, url: str, headers: dict, body: dict
) -> httpx.Response:
    """POST the request. If the provider stumbles, wait a moment and try one more time."""
    failure: LLMError | None = None
    for attempt in (1, 2):
        try:
            response = await client.post(url, headers=headers, json=body)
        except httpx.TimeoutException:
            failure = LLMError(
                "timeout",
                "The provider did not answer in time. Try a faster model, "
                "or raise LLM_TIMEOUT_SECONDS.",
            )
        except httpx.HTTPError as exc:
            failure = LLMError(
                "upstream",
                f"Could not reach the provider ({type(exc).__name__}). Check LLM_BASE_URL, "
                "and that this server has internet access.",
            )
        else:
            if response.status_code not in RETRY_STATUSES:
                return response  # success, or a clear error that retrying cannot fix
            failure = _explain_http_error(response)

        if attempt == 1:
            log.warning("Provider hiccup (%s) - trying once more.", failure.hint)
            await asyncio.sleep(RETRY_DELAY_S)
    raise failure  # both tries failed


def _explain_http_error(response: httpx.Response) -> LLMError:
    """Turn an HTTP error into an LLMError whose hint tells YOU how to fix it."""
    status = response.status_code
    said = response.text[:300].replace("\n", " ")  # what the provider told us, shortened

    if status in (401, 403):
        return LLMError(
            "upstream",
            f"HTTP {status}: the provider rejected the API key. Check LLM_API_KEY, and that "
            f"LLM_PROVIDER matches the company that issued it. Provider said: {said}",
        )
    if status == 404:
        return LLMError(
            "upstream",
            "HTTP 404: model or address not found. Check LLM_MODEL (model names get retired) "
            f"and LLM_BASE_URL. Provider said: {said}",
        )
    if status == 429:
        return LLMError(
            "busy",
            "HTTP 429: the provider's rate limit or free quota is used up. Wait a while, "
            f"or check your plan. Provider said: {said}",
        )
    if status == 400:
        return LLMError(
            "upstream",
            "HTTP 400: the provider refused the request. If it complains about an unknown field "
            f"such as reasoning_effort, set LLM_EXTRA_BODY={{}} to stop sending extras. "
            f"Provider said: {said}",
        )
    return LLMError("upstream", f"HTTP {status} from the provider. It said: {said}")


def _read_reply(response: httpx.Response) -> str:
    """Pull the answer text out of the provider's JSON."""
    try:
        choice = response.json()["choices"][0]
        content = choice["message"].get("content")
    except (ValueError, KeyError, IndexError, TypeError, AttributeError):
        raise LLMError(
            "upstream",
            "The provider's answer was not in the OpenAI chat format. Is LLM_BASE_URL right? "
            "It should end with something like /v1 and NOT include /chat/completions.",
        ) from None

    text = _THINK_BLOCK.sub("", _text_of(content)).strip()
    cut_off = choice.get("finish_reason") == "length"  # the model hit the max_tokens ceiling

    if not text:
        why = (
            "It ran out of tokens, probably spent on hidden thinking: raise LLM_MAX_TOKENS."
            if cut_off
            else "Try a different LLM_MODEL."
        )
        raise LLMError("empty", "The provider returned no text. " + why)
    if cut_off:
        log.warning(
            "An answer was cut off at the token limit. "
            "Raise LLM_MAX_TOKENS if answers end mid-sentence."
        )
        text = _trim_to_last_sentence(text)
    return text


def _trim_to_last_sentence(text: str) -> str:
    """Cut a half-finished answer back to its last complete sentence.

    A visitor should never read "... which reduced the manual effort by". We only trim when
    that keeps at least half of the text, so a long answer is never reduced to a stub.
    """
    ends = [match.end() for match in _SENTENCE_END.finditer(text)]
    if ends and len(text) * 0.5 <= ends[-1] < len(text):
        return text[: ends[-1]].rstrip()
    return text


def _text_of(content: Any) -> str:
    """The message content is normally a string; a few providers send a list of parts instead."""
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        return "".join(part.get("text", "") for part in content if isinstance(part, dict))
    return ""
