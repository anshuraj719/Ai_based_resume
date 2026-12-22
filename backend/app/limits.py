"""
limits.py - two small guards that protect your AI bill and quota.

    SlidingWindowLimiter   "one visitor may ask at most N questions every M seconds"
    DailyBudget            "all visitors together may ask at most N questions per day"

WHY BOTH?
    The per-visitor limit stops one person (or a script) from hammering Leo.
    The daily budget is the safety net: even if someone dodges the per-visitor
    limit by using many different addresses, your total cost for the day has a ceiling.

GOTCHA: both live in this server's memory.
    * Restarting the server (or Render waking it from sleep) resets the counters.
    * That is correct for ONE server process, which is what render.yaml runs.
      If you ever run several copies, move the counters to Redis.
    * There are no locks because these methods never "await", so two requests
      cannot run them at the same time.

The strongest protection is still a spending limit in your AI provider's dashboard.
"""

from __future__ import annotations

import time
from collections import deque
from collections.abc import Callable
from datetime import date, datetime, timezone

SWEEP_AT = 10_000  # when we remember this many visitors, forget the ones who went quiet


class SlidingWindowLimiter:
    """Allow `max_hits` requests per `window_s` seconds for each key (a visitor's IP address).

    "Sliding window" = we remember WHEN each recent request happened. A request is
    allowed if fewer than `max_hits` of them fall inside the last `window_s` seconds.

    TRY IT: with max_hits=3 and window_s=60, three questions pass, the fourth is
    refused, and one minute after the first question the visitor can ask again.
    """

    def __init__(self, max_hits: int, window_s: float, clock: Callable[[], float] = time.monotonic):
        self.max_hits = max_hits
        self.window_s = window_s
        self._clock = clock  # tests pass a fake clock so they never have to wait
        self._hits: dict[str, deque[float]] = {}

    def allow(self, key: str) -> bool:
        """Record one request for `key` and return True if it is allowed."""
        now = self._clock()
        recent = self._hits.setdefault(key, deque())

        # Forget requests that are older than the window.
        while recent and now - recent[0] >= self.window_s:
            recent.popleft()

        if len(recent) >= self.max_hits:
            return False  # refused requests are NOT recorded, so waiting always helps

        recent.append(now)
        if len(self._hits) > SWEEP_AT:
            self._sweep(now)
        return True

    def _sweep(self, now: float) -> None:
        """Housekeeping: drop visitors with no recent requests so memory cannot grow forever."""
        quiet = [key for key, q in self._hits.items() if not q or now - q[-1] >= self.window_s]
        for key in quiet:
            del self._hits[key]


class DailyBudget:
    """Allow at most `max_per_day` questions per UTC day, for everyone together."""

    def __init__(
        self,
        max_per_day: int,
        today: Callable[[], date] = lambda: datetime.now(timezone.utc).date(),
    ):
        self.max_per_day = max_per_day
        self._today = today  # tests pass a fake calendar
        self._day = today()
        self._count = 0

    def try_spend(self) -> bool:
        """Use up one question from today's budget. Returns False when it is all gone."""
        day = self._today()
        if day != self._day:  # a new day started: reset the counter
            self._day, self._count = day, 0
        if self._count >= self.max_per_day:
            return False
        self._count += 1
        return True
