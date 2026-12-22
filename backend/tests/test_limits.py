"""
test_limits.py - the per-visitor speed limit and the daily budget (limits.py).

A FakeClock lets a test jump forward in time instantly, so nothing here ever sleeps.
"""

from datetime import date, timedelta

from app import limits
from app.limits import DailyBudget, SlidingWindowLimiter


class FakeClock:
    """A pretend stopwatch. Call it to read the time; call advance() to move it forward."""

    def __init__(self):
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now

    def advance(self, seconds: float) -> None:
        self.now += seconds


def test_allows_up_to_the_limit_then_refuses():
    limiter = SlidingWindowLimiter(max_hits=3, window_s=60, clock=FakeClock())
    assert [limiter.allow("a") for _ in range(5)] == [True, True, True, False, False]


def test_each_visitor_is_counted_separately():
    limiter = SlidingWindowLimiter(max_hits=1, window_s=60, clock=FakeClock())
    assert limiter.allow("alice") is True
    assert limiter.allow("alice") is False
    assert limiter.allow("bob") is True


def test_the_window_slides():
    clock = FakeClock()
    limiter = SlidingWindowLimiter(max_hits=2, window_s=60, clock=clock)
    assert limiter.allow("a")  # at 0 seconds
    clock.advance(40)
    assert limiter.allow("a")  # at 40 seconds
    clock.advance(19)  # at 59 seconds: both questions are still inside the window
    assert not limiter.allow("a")
    clock.advance(1)  # at 60 seconds: the first one has just expired
    assert limiter.allow("a")


def test_refused_requests_are_not_recorded():
    # If refusals counted, a visitor who keeps retrying could never get back in.
    clock = FakeClock()
    limiter = SlidingWindowLimiter(max_hits=1, window_s=60, clock=clock)
    assert limiter.allow("a")
    for _ in range(10):
        clock.advance(5)
        assert not limiter.allow("a")
    clock.advance(11)  # 61 seconds after the only recorded request
    assert limiter.allow("a")


def test_quiet_visitors_are_forgotten(monkeypatch):
    # The server must not remember every visitor forever, or memory would grow without end.
    monkeypatch.setattr(limits, "SWEEP_AT", 3)
    clock = FakeClock()
    limiter = SlidingWindowLimiter(max_hits=5, window_s=60, clock=clock)
    for name in ("a", "b", "c"):
        limiter.allow(name)
    clock.advance(100)  # a, b and c have been quiet for longer than the window
    limiter.allow("d")  # 4 visitors are now remembered, which is over our limit of 3
    assert set(limiter._hits) == {"d"}


def test_daily_budget_runs_out():
    budget = DailyBudget(max_per_day=2, today=lambda: date(2026, 12, 20))
    assert [budget.try_spend() for _ in range(3)] == [True, True, False]


def test_daily_budget_resets_on_a_new_day():
    calendar = {"today": date(2026, 12, 20)}
    budget = DailyBudget(max_per_day=1, today=lambda: calendar["today"])
    assert budget.try_spend() is True
    assert budget.try_spend() is False
    calendar["today"] += timedelta(days=1)
    assert budget.try_spend() is True
