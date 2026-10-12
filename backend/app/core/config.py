from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    database_url: str
    secret_key: str
    access_token_minutes: int = 30
    reservation_minutes: int = 120
    model_config = SettingsConfigDict(env_file=".env")
    refresh_token_days: int = 30
    reset_minutes: int = 30
    frontend_url: str = "http://localhost:3000"
    job_key: str = ""
    resend_api_key: str = ""
    mail_from: str = "ShelfSense <onboarding@resend.dev>"
    allowed_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    allowed_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

settings = Settings()