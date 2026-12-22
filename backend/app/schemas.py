"""
schemas.py - the shape of the data going in and out of POST /api/chat.

    POST /api/chat
    { "messages": [ {"role": "user", "content": "What is Nexora?"} ] }

        200  { "reply": "Nexora is an AI tool that ..." }
        4xx  { "error": "<short code>" }            (see main.py for the codes)

FastAPI + Pydantic check every incoming request against these classes BEFORE
our code runs. Anything that does not fit is rejected with HTTP 400, so the rest
of the backend can trust the data it receives.

You'd edit this file when you want to change how long a question may be or how
much of the conversation is sent to the AI.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, model_validator

MAX_USER_CHARS = 400  # longest question we accept (the website stops typing at 300)
MAX_ASSISTANT_CHARS = 1500  # earlier Leo answers are cut to this length when sent back
MAX_MESSAGES_ACCEPTED = 40  # biggest conversation we will even look at
MAX_MESSAGES_USED = 10  # how many of the latest messages the AI actually sees


class Message(BaseModel):
    """One chat bubble: what a visitor typed, or what Leo said earlier."""

    role: Literal["user", "assistant"]  # "system" is deliberately NOT allowed: only we write that
    content: str

    @model_validator(mode="after")
    def tidy_up(self) -> "Message":
        # Squeeze runs of spaces and newlines into single spaces and trim the ends.
        text = " ".join(self.content.split())
        if not text:
            raise ValueError("message is empty")
        # A visitor's question that is too long is an error ...
        if self.role == "user" and len(text) > MAX_USER_CHARS:
            raise ValueError(f"question is longer than {MAX_USER_CHARS} characters")
        # ... but an earlier answer from Leo is simply trimmed. WHY: rejecting it would
        # break a long chat, because the website sends Leo's old answers back as history.
        self.content = text[:MAX_ASSISTANT_CHARS]
        return self


class ChatRequest(BaseModel):
    """The whole conversation so far, oldest message first."""

    messages: list[Message] = Field(min_length=1, max_length=MAX_MESSAGES_ACCEPTED)

    @model_validator(mode="after")
    def last_message_is_a_question(self) -> "ChatRequest":
        if self.messages[-1].role != "user":
            raise ValueError("the last message must come from the visitor")
        return self

    def recent(self) -> list[dict[str, str]]:
        """The latest messages as plain dicts, ready to send to the AI.

        NOTE: some providers insist that a chat starts with the visitor, so if the
        slice begins with one of Leo's old answers we drop it.
        """
        latest = self.messages[-MAX_MESSAGES_USED:]
        while latest and latest[0].role != "user":
            latest = latest[1:]
        return [m.model_dump() for m in latest]


class ChatResponse(BaseModel):
    """What we send back on success."""

    reply: str
