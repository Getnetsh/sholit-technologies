"""Privacy-preserving process-local AI usage monitoring."""

from collections import Counter
from datetime import datetime, timezone
from threading import Lock


class UsageMonitor:

    def __init__(self):

        self.lock = Lock()
        self.started_at = datetime.now(timezone.utc)
        self.counts = Counter()
        self.input_tokens = 0
        self.output_tokens = 0
        self.reported_usage = 0

    def record(self, result):

        with self.lock:

            self.counts[result.status] += 1

            if (
                type(result.input_tokens) is int
                and result.input_tokens >= 0
            ):

                self.input_tokens += result.input_tokens

            if (
                type(result.output_tokens) is int
                and result.output_tokens >= 0
            ):

                self.output_tokens += result.output_tokens

            if (
                type(result.input_tokens) is int
                and result.input_tokens >= 0
                and type(result.output_tokens) is int
                and result.output_tokens >= 0
            ):

                self.reported_usage += 1

    def snapshot(self):

        with self.lock:

            total = sum(self.counts.values())

            return {
                "scope": "current_process",
                "started_at": self.started_at,
                "generated_at": datetime.now(timezone.utc),
                "generation_attempts": total,
                "successful_generations": self.counts["success"],
                "status_counts": dict(self.counts),
                "input_tokens": self.input_tokens,
                "output_tokens": self.output_tokens,
                "total_tokens": (
                    self.input_tokens + self.output_tokens
                ),
                "attempts_with_reported_usage": (
                    self.reported_usage
                ),
            }


usage_monitor = UsageMonitor()
