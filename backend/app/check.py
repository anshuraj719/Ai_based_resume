"""
check.py - a 10-second self-test. Run it on YOUR computer before you deploy.

    cd backend
    python -m app.check

WHAT IT DOES
    1. Prints the settings it found (your API key is masked, never shown in full).
    2. Sends ONE small question to your AI provider, the same way the real server does.
    3. Tells you "[ok]" or tells you what to fix.

It does not start the web server, and it does not store anything.
Exit code: 0 = all good, 1 = something to fix (handy if you ever script it).
"""

from __future__ import annotations

import asyncio
import sys
import textwrap
import time

import httpx

from . import llm
from .config import Settings, get_settings
from .knowledge import build_system_prompt, load_knowledge


def mask(key: str) -> str:
    """Show just enough of a secret to recognise it, e.g. 'AIza...x9Qz (39 characters)'."""
    if not key:
        return "(not set)"
    if len(key) < 16:  # a short key: showing both ends would give away too much
        return f"set ({len(key)} characters)"
    return f"{key[:4]}...{key[-4:]} ({len(key)} characters)"


def printable(text: str) -> str:
    """Make text safe to print, even on an old Windows console that cannot show every character."""
    encoding = sys.stdout.encoding or "utf-8"
    return text.encode(encoding, errors="replace").decode(encoding)


async def run(settings: Settings) -> int:
    knowledge = load_knowledge(settings.knowledge_dir)
    endpoint = (
        settings.base_url.rstrip("/") + "/chat/completions" if settings.base_url else "(not set)"
    )

    print("Leo self-test")
    print("-------------")
    print(f"Provider  : {settings.provider or '(not set)'}")
    print(f"Model     : {settings.model or '(not set)'}")
    print(f"Endpoint  : {endpoint}")
    print(f"API key   : {mask(settings.api_key)}")
    print(f"Knowledge : {len(knowledge):,} characters from {settings.knowledge_dir}")
    print(f"Websites  : {', '.join(settings.allowed_origins)}")
    print()

    # Step 1: are the settings complete?
    if settings.problem:
        print(f"[x] Not ready: {settings.problem}")
        print("    Fix it in backend/.env (copy .env.example to start), then run this again.")
        return 1
    if not knowledge:
        print(f"[x] Not ready: no .md files found in {settings.knowledge_dir}")
        print("    Leo needs backend/knowledge/profile.md. Create it with:")
        print("      cd ../frontend && npm run export:profile")
        return 1

    # Step 2: ask the provider one real question.
    first_name = settings.owner_name.split()[0]
    question = [
        {"role": "user", "content": f"Where is {first_name} based, and what is his current role?"}
    ]
    system_prompt = build_system_prompt(settings.owner_name, knowledge)

    print("Asking the provider one small question ...")
    started = time.monotonic()
    try:
        async with httpx.AsyncClient(timeout=settings.timeout_s) as client:
            reply = await llm.complete(client, settings, system_prompt, question)
    except llm.LLMError as exc:
        print(f"[x] The provider did not give an answer ({exc.code}).")
        print(
            textwrap.fill(printable(exc.hint), 78, initial_indent="    ", subsequent_indent="    ")
        )
        return 1

    print(f"[ok] Answered in {time.monotonic() - started:.1f}s:")
    print(textwrap.fill(printable(reply), 76, initial_indent="     ", subsequent_indent="     "))
    print()
    print("All good. Next:  uvicorn app.main:app --reload")
    return 0


def main() -> None:
    sys.exit(asyncio.run(run(get_settings())))


if __name__ == "__main__":
    main()
