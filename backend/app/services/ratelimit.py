import time
from collections import deque

from fastapi import HTTPException


class Limiter:
    """Allows a limited number of failures per key in a time window (kept in memory)."""

    def __init__(self, max_attempts: int, window_seconds: int):
        self.max_attempts = max_attempts
        self.window = window_seconds
        self.hits: dict[str, deque] = {}

    def _recent(self, key: str, now: float):
        queue = self.hits.get(key)
        if queue is None:
            return None
        while queue and queue[0] <= now - self.window:
            queue.popleft()
        return queue

    def check(self, key: str) -> None:
        now = time.monotonic()
        queue = self._recent(key, now)
        if queue and len(queue) >= self.max_attempts:
            wait = int(queue[0] + self.window - now) + 1
            minutes = max(1, (wait + 59) // 60)
            raise HTTPException(
                status_code=429,
                detail=f"Too many attempts. Try again in {minutes} minute(s).",
                headers={"Retry-After": str(wait)},
            )

    def fail(self, key: str) -> None:
        now = time.monotonic()
        queue = self._recent(key, now)
        if queue is None:
            queue = self.hits[key] = deque()
        queue.append(now)
        if len(self.hits) > 5000:
            stale = [k for k, q in self.hits.items() if not q or q[-1] <= now - self.window]
            for k in stale:
                del self.hits[k]

    def reset(self, key: str) -> None:
        self.hits.pop(key, None)


login_limiter = Limiter(5, 15 * 60)      # 5 wrong passwords per email, per 15 minutes
reset_limiter = Limiter(3, 60 * 60)      # 3 reset requests per email, per hour
pickup_limiter = Limiter(10, 10 * 60)    # 10 wrong pickup codes per merchant, per 10 minutes