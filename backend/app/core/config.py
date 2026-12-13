from functools import lru_cache
from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    app_name: str = "SignBridge AI API"
    app_version: str = "1.0.0"
    environment: str = "development"
    database_url: str = "sqlite:///./signbridge_ai.db"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    artifacts_dir: str = str(Path(__file__).resolve().parents[2] / "artifacts")
    confidence_threshold: float = 0.55

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
