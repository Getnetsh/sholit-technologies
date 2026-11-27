from typing import Literal

from fastapi import FastAPI

app = FastAPI(title="Sholit Technologies API", version="0.1.0")


@app.get("/health", tags=["operations"])
def health() -> dict[str, Literal["ok"]]:
    return {"status": "ok"}
