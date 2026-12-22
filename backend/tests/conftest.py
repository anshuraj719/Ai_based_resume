"""
conftest.py - helpers shared by every test file. pytest finds and loads it by itself.

THE GOLDEN RULE OF THESE TESTS
    They never contact a real AI provider and never need a real API key.

        test_llm.py   uses httpx.MockTransport (a pretend internet) to check what we
                      send to a provider and how we read its reply.
        test_api.py   swaps llm.complete for a stub (the `calls` fixture below) to check
                      the web server's own rules: origins, limits and error codes.

    So `pytest` is free, takes about a second, and works offline.

RUN THEM
    cd backend
    pip install -r requirements-dev.txt
    pytest

NEW TO FIXTURES?
    A fixture is a helper that pytest hands to a test when the test lists its name as a
    parameter. `def test_x(settings):` receives the object built by `settings()` below.
"""

from __future__ import annotations

from dataclasses import replace

import pytest
from fastapi.testclient import TestClient

from app import llm
from app.config import Settings, load_settings
from app.main import create_app


@pytest.fixture
def ready_env() -> dict[str, str]:
    """A complete, fake configuration. 'custom' means we choose every address ourselves."""
    return {
        "LLM_PROVIDER": "custom",
        "LLM_API_KEY": "test-key-1234",
        "LLM_BASE_URL": "http://provider.test/v1",
        "LLM_MODEL": "test-model",
        "ALLOWED_ORIGINS": "https://site.test",
    }


@pytest.fixture
def settings(ready_env) -> Settings:
    return load_settings(ready_env)


class StubComplete:
    """Stands in for llm.complete(). Records every call and returns (or raises) what a test says."""

    def __init__(self):
        self.reply = "Stub answer."
        self.error = None  # set this to an llm.LLMError to make the pretend AI fail
        self.log = []  # one entry per call: {"system": ..., "messages": ...}

    async def __call__(self, client, settings, system_prompt, messages):
        self.log.append({"system": system_prompt, "messages": messages})
        if self.error:
            raise self.error
        return self.reply


@pytest.fixture
def calls(monkeypatch) -> StubComplete:
    """Swap the real AI call for a stub. `calls.log == []` later proves the AI was never asked."""
    stub = StubComplete()
    # main.py calls llm.complete(...), so swapping it here takes effect for the whole app.
    monkeypatch.setattr(llm, "complete", stub)
    return stub


@pytest.fixture
def make_client(settings):
    """Build a test web client. Change any setting by name: make_client(rate_limit=2)."""
    opened: list[TestClient] = []

    def make(**overrides) -> TestClient:
        client = TestClient(create_app(replace(settings, **overrides)))
        client.__enter__()  # starts the app, including its shared HTTP client
        opened.append(client)
        return client

    yield make

    for client in opened:
        client.__exit__(None, None, None)
