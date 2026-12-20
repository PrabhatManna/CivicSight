from functools import lru_cache
from pathlib import Path
from typing import Optional

from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_ROOT = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BACKEND_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    gemini_api_key: Optional[str] = None
    gemini_model: str = "gemini-4-carbon"
    gemini_fallback_model: str = "gemini-4-hydrogen"
    gemini_neon_model: str = "gemini-4-neon"
    gemini_helium_model: str = "gemini-helium"
    gemini_lite_model: str = "gemini-3.5-flash-lite"
    gemini_live_model: str = "gemini-3.8-live"
    gemini_live_fallback_model: str = "gemini-live-1"
    gemini_request_timeout_ms: int = 15000
    gemini_fallback_timeout_ms: int = 8000
    gemini_max_json_retries: int = 1
    live_max_concurrent_sessions: int = 5
    live_max_session_seconds: int = 300

    firebase_project_id: Optional[str] = None
    firebase_storage_bucket: Optional[str] = None
    google_application_credentials: Optional[str] = None
    firebase_service_account_json: Optional[str] = None

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    duplicate_radius_meters: float = 75.0
    max_gps_accuracy_meters: float = 50.0
    resolution_max_distance_meters: float = 100.0
    local_data_dir: str = "data"
    max_image_bytes: int = 10 * 1024 * 1024  # 10 MB
    max_video_bytes: int = 25 * 1024 * 1024  # 25 MB

    # Production guard: set REQUIRE_CLOUD_STORAGE=true on Cloud Run so missing
    # Firebase config fails fast instead of silently falling back to local JSON.
    require_cloud_storage: bool = False

    # Backend-enforced JWT authentication (override AUTH_SECRET_KEY in production)
    auth_secret_key: str = "civicsight-local-dev-secret-change-in-production"
    auth_token_ttl_hours: int = 24

    # Controlled administratively provisioned default accounts (local/dev bootstrap)
    default_authority_email: str = "authority@civicsight.city"
    default_authority_password: str = "Authority#2026"
    default_reviewer_email: str = "reviewer@civicsight.city"
    default_reviewer_password: str = "Reviewer#2026"
    default_citizen_email: str = "citizen@civicsight.city"
    default_citizen_password: str = "Citizen#2026"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def resolved_local_data_dir(self) -> Path:
        p = Path(self.local_data_dir)
        if not p.is_absolute():
            p = BACKEND_ROOT / p
        return p

    @property
    def firebase_configured(self) -> bool:
        has_creds = bool(
            self.firebase_service_account_json
            or self.google_application_credentials
            or self.firebase_project_id
        )
        return has_creds and bool(self.firebase_storage_bucket)

    @property
    def gemini_configured(self) -> bool:
        return bool(self.gemini_api_key and self.gemini_api_key.strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()
