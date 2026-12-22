"""
main.py - the web server. This is the file Render starts.

THE BIG PICTURE
    Visitor's browser (the React site)      This server                           AI provider
    ----------------------------------      -----------                           -----------
    POST /api/chat  {messages: [...]}  -->  1. Does the request come from our site?
                                            2. Is Leo configured (provider + key)?
                                            3. Is this visitor under their limit?
                                            4. Is there budget left today?
                                            5. Ask the AI (llm.py)  ----------->  /chat/completions
    {reply: "..."}                     <--  the answer  <-----------------------  text

    GET /health  ->  "is the server up, and is Leo configured?"   (Render pings this too)

START IT
    On your computer (inside backend/):   uvicorn app.main:app --reload
    On Render (see render.yaml):          uvicorn app.main:app --host 0.0.0.0 --port $PORT

    "app.main:app" reads as: package app, file main.py, the variable named `app`.
    That variable is created on the very last line of this file.

TRY IT
    With the server running, open http://127.0.0.1:8000/health in your browser.
    It shows whether Leo is configured and, if not, exactly what is missing.

WHAT THE WEBSITE GETS BACK WHEN SOMETHING GOES WRONG   (always JSON: {"error": "<code>"})
    400 bad_request      the message was empty, too long or malformed
    403 forbidden        the request came from a website that is not in ALLOWED_ORIGINS
    429 rate_limited     this visitor asked too many questions too quickly
    503 busy             today's budget is used up, or the provider's free quota is
    503 not_configured   LLM_PROVIDER / LLM_API_KEY are missing (open /health to see why)
    504 timeout          the provider took too long to answer
    502 upstream         the provider refused us or could not be reached (see the logs)
    502 empty            the provider answered with no text

    Visitors only ever see these short codes. The detailed advice for YOU goes to the logs
    (Render dashboard > your service > Logs).

READING ORDER FOR THE BACKEND
    config.py -> schemas.py -> limits.py -> knowledge.py -> llm.py -> main.py (you are here)
"""

from __future__ import annotations

import logging
import time
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from . import llm
from .config import Settings, get_settings
from .knowledge import build_system_prompt, load_knowledge
from .limits import DailyBudget, SlidingWindowLimiter
from .schemas import ChatRequest, ChatResponse

# Show our own log lines (INFO and above) in the terminal and in Render's Logs tab.
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)-7s %(name)s: %(message)s")
log = logging.getLogger("leo.api")

# Which HTTP status goes with each short code that llm.py can raise.
STATUS_FOR_CODE = {"busy": 503, "timeout": 504, "upstream": 502, "empty": 502}


class ChatError(Exception):
    """Raise this anywhere while handling a request to stop and answer {"error": code}.

    WHY an exception? Every check in chat() below becomes one plain `raise` line, so the
    successful path reads from top to bottom without nested if/else blocks.
    """

    def __init__(self, status: int, code: str):
        super().__init__(code)
        self.status = status
        self.code = code


def client_ip(request: Request) -> str:
    """Best guess at the visitor's IP address. We use it only to rate-limit.

    WHY not simply request.client.host? On Render, requests arrive through Render's own
    proxy, so that address belongs to the proxy and would be the same for every visitor.
    Proxies pass the original visitor along in the X-Forwarded-For header, where the
    first address in the list is the visitor.

    GOTCHA: anyone can fake that header, so treat this limit as a polite speed bump.
    The daily budget (limits.py) is what really caps your costs.
    """
    first = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    if first:
        return first
    return request.client.host if request.client else "unknown"


def log_startup(settings: Settings, knowledge_chars: int) -> None:
    """Print a short summary when the server starts. Open it in Render > Logs after a deploy."""
    if settings.problem:
        log.warning("Leo is NOT ready: %s", settings.problem)
    else:
        log.info("Leo is ready: provider=%s model=%s", settings.provider, settings.model)
    log.info("Websites allowed to call this API: %s", ", ".join(settings.allowed_origins))
    if knowledge_chars:
        log.info(
            "Knowledge loaded: %s characters from %s",
            f"{knowledge_chars:,}",
            settings.knowledge_dir,
        )
    else:
        log.warning(
            "No .md files found in %s, so Leo has nothing to answer from.", settings.knowledge_dir
        )


def create_app(settings: Settings) -> FastAPI:
    """Build the whole web app from a Settings object.

    WHY a function and not top-level code? Tests can build an app with any settings
    they like (see tests/conftest.py) without touching environment variables.
    """
    # Prepared ONCE when the server starts, then shared by every request:
    knowledge = load_knowledge(settings.knowledge_dir)  # the .md files, as text
    system_prompt = build_system_prompt(settings.owner_name, knowledge)  # instructions + that text
    limiter = SlidingWindowLimiter(settings.rate_limit, settings.rate_window_s)
    budget = DailyBudget(settings.daily_limit)
    log_startup(settings, len(knowledge))

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        """Runs once at start-up (before `yield`) and once at shut-down (after it)."""
        # One shared HTTP client for the whole life of the server. It keeps its connections to
        # the provider open, so each question skips the slow "connect and handshake" step.
        app.state.http = httpx.AsyncClient(timeout=settings.timeout_s)
        yield
        await app.state.http.aclose()

    app = FastAPI(
        title="Leo API",
        lifespan=lifespan,
        # The interactive /docs page is handy while developing and pointless in production,
        # so it only exists when you set DEBUG=1.
        docs_url="/docs" if settings.debug else None,
        redoc_url=None,
        openapi_url="/openapi.json" if settings.debug else None,
    )

    # ── Middleware (code that wraps every request) ───────────────────────────
    @app.middleware("http")
    async def add_safe_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = (
            "nosniff"  # browsers must trust our Content-Type
        )
        response.headers["Cache-Control"] = "no-store"  # answers are personal: never cache them
        return response

    # NOTE: the middleware added LAST is the OUTERMOST one, the first to see a request.
    # CORS goes last on purpose, so that even our error answers carry the CORS headers.
    # Without them the browser would hide a 429 behind a vague "CORS error".
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.allowed_origins),
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type"],
        max_age=600,  # the browser may remember the "preflight" answer for 10 minutes
    )

    # ── Error answers ────────────────────────────────────────────────────────
    @app.exception_handler(ChatError)
    async def answer_chat_error(_: Request, exc: ChatError):
        return JSONResponse({"error": exc.code}, status_code=exc.status)

    @app.exception_handler(RequestValidationError)
    async def answer_bad_request(_: Request, exc: RequestValidationError):
        # FastAPI would normally reply with a long 422 that describes every problem.
        # A visitor does not need that, so we answer with one short code instead.
        return JSONResponse({"error": "bad_request"}, status_code=400)

    # ── Routes ───────────────────────────────────────────────────────────────
    @app.get("/", include_in_schema=False)
    async def root():
        """A friendly page for anyone who opens the API address in a browser."""
        return {"service": "Leo API", "chat": "POST /api/chat", "health": "GET /health"}

    @app.api_route("/health", methods=["GET", "HEAD"])
    async def health():
        """Render calls this to decide whether the service is alive.

        It answers 200 even when Leo is not configured, on purpose: a missing API key
        should not make Render think the server crashed and restart it again and again.
        Read `chat_ready` and `problem` to see whether Leo can really answer.
        """
        return {
            "ok": True,
            "chat_ready": settings.problem is None,
            "provider": settings.provider or None,
            "model": settings.model or None,
            "problem": settings.problem,  # plain English, never contains the key
        }

    @app.post("/api/chat", response_model=ChatResponse)
    async def chat(body: ChatRequest, request: Request) -> ChatResponse:
        """Answer one question.

        By the time this function runs, FastAPI has already checked that `body` fits
        ChatRequest (schemas.py). Anything that does not fit got a 400 and never gets here.
        """
        # 1. Only our own website may use this API. Browsers attach an Origin header to
        #    cross-site requests. Tools like curl send none; those are let through here
        #    and still face the limits below.
        origin = request.headers.get("origin")
        if origin is not None and origin.rstrip("/") not in settings.allowed_origins:
            raise ChatError(403, "forbidden")

        # 2. Is Leo set up? If not, say so before using up anyone's allowance.
        if settings.problem:
            raise ChatError(503, "not_configured")

        # 3. The per-visitor speed limit first, then the shared daily budget.
        if not limiter.allow(client_ip(request)):
            raise ChatError(429, "rate_limited")
        if not budget.try_spend():
            raise ChatError(503, "busy")

        # 4. Ask the AI. Failures arrive as LLMError; its hint is advice for YOU, so it
        #    goes to the logs and the visitor only gets the short code.
        started = time.monotonic()
        try:
            reply = await llm.complete(
                request.app.state.http, settings, system_prompt, body.recent()
            )
        except llm.LLMError as exc:
            log.error("Leo could not answer (%s). %s", exc.code, exc.hint)
            raise ChatError(STATUS_FOR_CODE.get(exc.code, 502), exc.code) from None

        # We log how long it took, never what was asked: nothing a visitor types is stored.
        log.info("Answered in %.1fs", time.monotonic() - started)
        return ChatResponse(reply=reply)

    return app


# The one real app. Uvicorn looks for exactly this name ("app.main:app").
app = create_app(get_settings())
