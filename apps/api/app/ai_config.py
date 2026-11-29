"""Server-side AI provider configuration."""

import os

from dataclasses import dataclass, field


@dataclass(frozen=True)
class AIConfig:

    provider: str
    model: str
    api_key: str = field(repr=False)
    api_url: str = ""

    timeout_seconds: float = 7.0

    @property
    def enabled(self) -> bool:

        return (
            self.provider == "enabled"
            and self.api_url.startswith("https://")
            and bool(self.model)
            and bool(self.api_key)
        )


def load_ai_config() -> AIConfig:

    return AIConfig(
        provider=os.getenv(
            "AI_PROVIDER", "disabled"
        ).strip().lower(),

        model=os.getenv("AI_MODEL", "").strip(),

        api_key=os.getenv(
            "AI_API_KEY", ""
        ).strip(),

        api_url=os.getenv(
            "AI_API_URL", ""
        ).strip(),
    )
