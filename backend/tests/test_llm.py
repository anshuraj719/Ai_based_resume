"""
test_llm.py - checks llm.py against a PRETEND internet (httpx.MockTransport).

No real provider is contacted. In each test a tiny function plays the provider, so we can
make it succeed, fail, hang or send nonsense on demand and see how llm.py copes.
"""

import asyncio
import json
import logging

import httpx
import pytest

from app import llm
from app.config import PRESETS, load_settings

USER_HI = [{"role": "user", "content": "hi"}]


def ask(provider, settings, messages=None):
    """Run llm.complete() once, with the function `provider` playing the AI company."""

    async def go():
        async with httpx.AsyncClient(transport=httpx.MockTransport(provider)) as client:
            return await llm.complete(client, settings, "SYSTEM PROMPT", messages or USER_HI)

    return asyncio.run(go())


def answer(text, finish_reason="stop"):
    """A successful provider reply, in the OpenAI chat format."""
    body = {"choices": [{"message": {"content": text}, "finish_reason": finish_reason}]}
    return httpx.Response(200, json=body)


@pytest.fixture(autouse=True)
def no_waiting(monkeypatch):
    """The real code pauses a second before its retry. Tests should not wait."""
    monkeypatch.setattr(llm, "RETRY_DELAY_S", 0)


# ── What we send ────────────────────────────────────────────────────────────────


def test_the_request_we_send(settings):
    seen = {}

    def provider(request: httpx.Request):
        seen["url"] = str(request.url)
        seen["authorization"] = request.headers["authorization"]
        seen["body"] = json.loads(request.content)
        return answer("Hello!")

    reply = ask(provider, settings, [{"role": "user", "content": "What is Nexora?"}])

    assert reply == "Hello!"
    assert seen["url"] == "http://provider.test/v1/chat/completions"
    assert seen["authorization"] == "Bearer test-key-1234"
    body = seen["body"]
    assert body["model"] == "test-model"
    assert body["messages"][0] == {"role": "system", "content": "SYSTEM PROMPT"}
    assert body["messages"][1] == {"role": "user", "content": "What is Nexora?"}
    assert body["max_tokens"] == settings.max_tokens
    assert "temperature" not in body  # not sent unless you set LLM_TEMPERATURE


@pytest.mark.parametrize("provider", [name for name in PRESETS if name != "custom"])
def test_every_preset_builds_a_valid_request(provider):
    preset = PRESETS[provider]
    s = load_settings(
        {"LLM_PROVIDER": provider, "LLM_API_KEY": "k", "LLM_MODEL": preset.model or "some-model"}
    )

    url, headers, body = llm.build_request(s, "SYS", USER_HI)

    assert url == preset.base_url + "/chat/completions"
    assert url.startswith("https://")
    assert headers["Authorization"] == "Bearer k"
    for key, value in preset.extra_body.items():
        assert body[key] == value  # the provider-specific extras travel with the request


def test_extra_body_can_be_switched_off():
    env = {"LLM_PROVIDER": "gemini", "LLM_API_KEY": "k", "LLM_EXTRA_BODY": "{}"}
    _, _, body = llm.build_request(load_settings(env), "SYS", USER_HI)
    assert "reasoning_effort" not in body


# ── How we read the answer ──────────────────────────────────────────────────────


def test_think_blocks_never_reach_visitors(settings):
    reply = ask(lambda request: answer("<think>my secret plan</think>Hello there"), settings)
    assert reply == "Hello there"


def test_content_sent_as_a_list_of_parts(settings):
    parts = [{"type": "text", "text": "Hello "}, {"type": "text", "text": "world"}]
    assert ask(lambda request: answer(parts), settings) == "Hello world"


def test_a_cut_off_answer_is_still_returned_with_a_warning(settings, caplog):
    caplog.set_level(logging.WARNING, logger="leo.llm")
    assert ask(lambda request: answer("Partial answer", "length"), settings) == "Partial answer"
    assert "cut off" in caplog.text


def test_a_cut_off_answer_ends_on_a_complete_sentence(settings):
    cut = "He built Nexora with three agents. It reduced the manual effort by"
    assert ask(lambda request: answer(cut, "length"), settings) == (
        "He built Nexora with three agents."
    )


def test_trimming_never_shrinks_an_answer_to_a_stub(settings):
    cut = "Short. This second sentence is very long and it keeps going without ever finishing"
    assert ask(lambda request: answer(cut, "length"), settings) == cut


def test_a_finished_answer_is_never_trimmed(settings):
    text = "He built Nexora. It has three agents and no full stop at the end"
    assert ask(lambda request: answer(text, "stop"), settings) == text


def test_temperature_is_sent_only_when_set_and_extras_may_override_it():
    base = {"LLM_PROVIDER": "custom", "LLM_API_KEY": "k", "LLM_BASE_URL": "http://p/v1"}
    sample = {"LLM_MODEL": "m", "LLM_TEMPERATURE": "0.4"}
    _, _, body = llm.build_request(load_settings({**base, **sample}), "SYS", USER_HI)
    assert body["temperature"] == 0.4

    override = {**sample, "LLM_EXTRA_BODY": '{"temperature": 1}'}
    _, _, body = llm.build_request(load_settings({**base, **override}), "SYS", USER_HI)
    assert body["temperature"] == 1


@pytest.mark.parametrize(
    "content, finish, advice",
    [
        ("", "length", "LLM_MAX_TOKENS"),  # thinking used up every token
        ("", "stop", "LLM_MODEL"),  # the model simply said nothing
        (None, "stop", "LLM_MODEL"),  # some providers send null
    ],
)
def test_an_empty_answer_is_an_error_with_advice(settings, content, finish, advice):
    with pytest.raises(llm.LLMError) as caught:
        ask(lambda request: answer(content, finish), settings)
    assert caught.value.code == "empty"
    assert advice in caught.value.hint


def test_a_reply_in_another_format_is_explained(settings):
    with pytest.raises(llm.LLMError) as caught:
        ask(lambda request: httpx.Response(200, text="<html>not json</html>"), settings)
    assert caught.value.code == "upstream"
    assert "OpenAI chat format" in caught.value.hint


# ── When the provider says no ───────────────────────────────────────────────────


@pytest.mark.parametrize(
    "status, code, advice",
    [
        (401, "upstream", "LLM_API_KEY"),
        (403, "upstream", "LLM_API_KEY"),
        (404, "upstream", "LLM_MODEL"),
        (429, "busy", "free quota"),
        (400, "upstream", "LLM_EXTRA_BODY={}"),
    ],
)
def test_http_errors_become_advice_for_the_owner(settings, status, code, advice):
    attempts = []

    def provider(request):
        attempts.append(1)
        return httpx.Response(status, text="provider says no")

    with pytest.raises(llm.LLMError) as caught:
        ask(provider, settings)

    assert caught.value.code == code
    assert advice in caught.value.hint
    assert "provider says no" in caught.value.hint  # what the provider told us is passed along
    assert len(attempts) == 1  # these errors cannot be fixed by retrying


# ── Hiccups: one retry, then give up ────────────────────────────────────────────


def test_one_retry_rescues_a_provider_hiccup(settings):
    attempts = []

    def provider(request):
        attempts.append(1)
        return httpx.Response(503) if len(attempts) == 1 else answer("Recovered")

    assert ask(provider, settings) == "Recovered"
    assert len(attempts) == 2


def test_it_gives_up_after_the_second_failure(settings):
    attempts = []

    def provider(request):
        attempts.append(1)
        return httpx.Response(503, text="overloaded")

    with pytest.raises(llm.LLMError) as caught:
        ask(provider, settings)
    assert caught.value.code == "upstream"
    assert len(attempts) == 2


def test_a_slow_provider_is_a_timeout(settings):
    attempts = []

    def provider(request):
        attempts.append(1)
        raise httpx.ReadTimeout("too slow")

    with pytest.raises(llm.LLMError) as caught:
        ask(provider, settings)
    assert caught.value.code == "timeout"
    assert len(attempts) == 2


def test_an_unreachable_provider_is_upstream(settings):
    def provider(request):
        raise httpx.ConnectError("no route to host")

    with pytest.raises(llm.LLMError) as caught:
        ask(provider, settings)
    assert caught.value.code == "upstream"
    assert "LLM_BASE_URL" in caught.value.hint
