from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="PORTAD_",
        case_sensitive=False,
    )

    app_name: str = "PortaD Backend"
    environment: str = "development"
    api_v1_prefix: str = "/api/v1"
    log_level: str = "INFO"

    firebase_project_id: str | None = None
    firebase_credentials_path: str | None = None


settings = Settings()
