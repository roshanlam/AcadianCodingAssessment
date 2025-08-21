from __future__ import annotations
from collections import OrderedDict
from dataclasses import dataclass
from datetime import datetime, timedelta
from threading import Lock
from typing import Any, Dict, Tuple

@dataclass
class _Entry:
    value: Any
    expires_at: datetime

class TTLCache:
    def __init__(self, ttl_seconds: int = 3600, max_size: int = 100):
        self.ttl_seconds = ttl_seconds
        self.max_size = max_size
        self._store: "OrderedDict[str, _Entry]" = OrderedDict()
        self._lock = Lock()
        self._hits = 0
        self._misses = 0

    def _now(self) -> datetime:
        return datetime.now()

    def _purge_expired(self) -> None:
        now = self._now()
        expired = [k for k, e in self._store.items() if e.expires_at <= now]
        for k in expired:
            self._store.pop(k, None)

    def _maybe_evict(self) -> None:
        while len(self._store) > self.max_size:
            self._store.popitem(last=False)  # LRU

    def get(self, key: str) -> Any | None:
        with self._lock:
            self._purge_expired()
            ent = self._store.get(key)
            if not ent:
                self._misses += 1
                return None
            # refresh LRU
            self._store.move_to_end(key)
            self._hits += 1
            return ent.value

    def set(self, key: str, value: Any) -> None:
        with self._lock:
            self._purge_expired()
            self._store[key] = _Entry(value=value, expires_at=self._now() + timedelta(seconds=self.ttl_seconds))
            self._store.move_to_end(key)
            self._maybe_evict()

    def size(self) -> int:
        with self._lock:
            self._purge_expired()
            return len(self._store)

    def clear(self) -> None:
        with self._lock:
            self._store.clear()
            self._hits = 0
            self._misses = 0

    # Helpers
    def stats(self) -> Dict[str, int]:
        return {"hits": self._hits, "misses": self._misses}

    def hit_rate(self) -> float:
        total = self._hits + self._misses
        return (self._hits / total) if total else 0.0

    @staticmethod
    def key_for(start: str, end: str, symbols: Tuple[str, ...]) -> str:
        return f"{start}:{end}:{','.join(symbols)}"
