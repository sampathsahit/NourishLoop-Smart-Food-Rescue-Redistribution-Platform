from functools import lru_cache
from pathlib import Path
from urllib.parse import quote_plus

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent.parent
_INSECURE_DEFAULTS = {
    "",
    "dev-only-change-in-production-access",
    "dev-only-change-in-production-refresh",
    "dev-only-change-before-prod-access-secret-nourishloop",
    "dev-only-change-before-prod-refresh-secret-nourishloop",
    "CHANGE_ME_TO_A_LONG_RANDOM_SECRET",
    "CHANGE_ME_TO_ANOTHER_LONG_RANDOM_SECRET",
}


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "NourishLoop API"
    APP_ENV: str = "development"
    DEBUG: bool = True
    API_V1_PREFIX: str = "/api/v1"

    DB_HOST: str = "localhost"
    DB_PORT: int = 3306
    DB_USER: str = "nourishloop_user"
    DB_PASSWORD: str = ""
    DB_NAME: str = "nourishloop_db"

    JWT_SECRET_KEY: str = "dev-only-change-in-production-access"
    JWT_REFRESH_SECRET_KEY: str = "dev-only-change-in-production-refresh"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    UPLOAD_DIR: str = "uploads"
    MAX_UPLOAD_SIZE_MB: int = 5
    MAX_OTP_ATTEMPTS: int = 5

    # Optional future integrations (left empty until provisioned)
    REDIS_URL: str = ""
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = ""
    SMS_PROVIDER: str = ""
    ADMIN_2FA_CODE_HASH: str = ""

    MEAL_CONVERSION_FACTOR: float = 2.8
    CO2_KG_PER_KG_FOOD: float = 2.5
    REVERIFICATION_CYCLE_DAYS: int = 180

    @model_validator(mode="after")
    def validate_production_secrets(self) -> "Settings":
        if self.APP_ENV.lower() == "production":
            if self.JWT_SECRET_KEY in _INSECURE_DEFAULTS or len(self.JWT_SECRET_KEY) < 32:
                raise ValueError("Production requires a strong JWT_SECRET_KEY (min 32 chars).")
            if self.JWT_REFRESH_SECRET_KEY in _INSECURE_DEFAULTS or len(self.JWT_REFRESH_SECRET_KEY) < 32:
                raise ValueError("Production requires a strong JWT_REFRESH_SECRET_KEY (min 32 chars).")
            if self.DEBUG:
                raise ValueError("DEBUG must be false when APP_ENV=production.")
        return self

    @property
    def is_production(self) -> bool:
        return self.APP_ENV.lower() == "production"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def database_url(self) -> str:
        return (
            f"mysql+pymysql://{quote_plus(self.DB_USER)}:{quote_plus(self.DB_PASSWORD)}"
            f"@{self.DB_HOST}:{self.DB_PORT}/{quote_plus(self.DB_NAME)}?charset=utf8mb4"
        )

    @property
    def upload_path(self) -> Path:
        p = BASE_DIR / self.UPLOAD_DIR
        p.mkdir(parents=True, exist_ok=True)
        return p


@lru_cache
def get_settings() -> Settings:
    return Settings()
