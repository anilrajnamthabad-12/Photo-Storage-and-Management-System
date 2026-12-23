"""Application configuration loaded from environment variables."""

from __future__ import annotations

import os
import secrets
from datetime import timedelta
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
BACKEND_DIR = BASE_DIR / "backend"
FRONTEND_DIR = BASE_DIR / "frontend"
IS_VERCEL = os.getenv("VERCEL", "").lower() in {"1", "true", "yes"} or bool(
    os.getenv("VERCEL_ENV")
)
# Serverless filesystems (e.g. Vercel /var/task) are read-only; only /tmp is writable.
WRITABLE_ROOT = Path("/tmp/luminavault") if IS_VERCEL else BACKEND_DIR
DATA_DIR = WRITABLE_ROOT / "data"

load_dotenv(BASE_DIR / ".env")


def _load_or_create_secret_key() -> str:
    env_key = os.getenv("SECRET_KEY", "").strip()
    if env_key:
        return env_key
    try:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        key_file = DATA_DIR / ".secret_key"
        if key_file.exists():
            stored = key_file.read_text(encoding="utf-8").strip()
            if len(stored) >= 32:
                return stored
        generated = secrets.token_hex(32)
        key_file.write_text(generated, encoding="utf-8")
        return generated
    except OSError:
        return secrets.token_hex(32)


def _default_sqlite_uri() -> str:
    env_url = os.getenv("DATABASE_URL", "").strip()
    if env_url:
        if env_url.startswith("postgres://"):
            env_url = "postgresql://" + env_url[len("postgres://"):]
        return env_url
    try:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
    except OSError:
        fallback = Path("/tmp/luminavault/data")
        fallback.mkdir(parents=True, exist_ok=True)
        return f"sqlite:///{(fallback / 'luminavault.db').as_posix()}"
    return f"sqlite:///{(DATA_DIR / 'luminavault.db').as_posix()}"


class Config:
    """Central Flask configuration."""

    APP_NAME: str = os.getenv("APP_NAME", "LuminaVault")
    ENV: str = os.getenv("FLASK_ENV", "development").lower()
    DEBUG: bool = os.getenv("FLASK_DEBUG", "false").lower() in {"1", "true", "yes"}
    SECRET_KEY: str = _load_or_create_secret_key()

    # Database: SQLite by default for immediate local run; set DATABASE_URL for MySQL/PostgreSQL
    # Examples:
    #   mysql+mysqlconnector://user:pass@localhost:3306/luminavault
    #   postgresql://user:pass@localhost:5432/luminavault
    SQLALCHEMY_DATABASE_URI: str = _default_sqlite_uri()

    # Storage backend: "local" (default) or "s3"
    STORAGE_BACKEND: str = os.getenv("STORAGE_BACKEND", "local").lower()
    STORAGE_ROOT: Path = Path(
        os.getenv("STORAGE_ROOT", str(WRITABLE_ROOT / "storage"))
    ).resolve()

    # Optional AWS S3 settings (for STORAGE_BACKEND=s3)
    AWS_S3_BUCKET: str = os.getenv("AWS_S3_BUCKET", "")
    AWS_REGION: str = os.getenv("AWS_REGION", "us-east-1")
    AWS_ACCESS_KEY_ID: str = os.getenv("AWS_ACCESS_KEY_ID", "")
    AWS_SECRET_ACCESS_KEY: str = os.getenv("AWS_SECRET_ACCESS_KEY", "")

    # Upload limits & quotas
    MAX_FILE_SIZE_BYTES: int = int(os.getenv("MAX_FILE_SIZE_MB", "25")) * 1024 * 1024
    # Flask global max content length allows multi-file batch uploads up to 150 MB per request
    MAX_CONTENT_LENGTH: int = int(os.getenv("MAX_REQUEST_MB", "150")) * 1024 * 1024
    DEFAULT_STORAGE_QUOTA_BYTES: int = (
        int(os.getenv("DEFAULT_STORAGE_QUOTA_GB", "5")) * 1024 * 1024 * 1024
    )
    ALLOWED_EXTENSIONS: frozenset[str] = frozenset({"jpg", "jpeg", "png", "webp"})
    ALLOWED_MIME_TYPES: frozenset[str] = frozenset(
        {"image/jpeg", "image/png", "image/webp"}
    )
    THUMBNAIL_MAX_SIZE: tuple[int, int] = (480, 480)
    AVATAR_MAX_SIZE: tuple[int, int] = (320, 320)

    # Session security
    SESSION_COOKIE_NAME: str = "luminavault_session"
    SESSION_COOKIE_HTTPONLY: bool = True
    SESSION_COOKIE_SAMESITE: str = "Lax"
    SESSION_COOKIE_SECURE: bool = os.getenv(
        "SESSION_COOKIE_SECURE", "true" if IS_VERCEL else "false"
    ).lower() in {
        "1",
        "true",
        "yes",
    }
    PERMANENT_SESSION_LIFETIME: timedelta = timedelta(
        hours=int(os.getenv("SESSION_LIFETIME_HOURS", "12"))
    )

    # Auth / password reset
    BCRYPT_ROUNDS: int = int(os.getenv("BCRYPT_ROUNDS", "12"))
    RESET_TOKEN_EXPIRY_MINUTES: int = int(os.getenv("RESET_TOKEN_EXPIRY_MINUTES", "30"))
    EXPOSE_RESET_LINK_IN_DEV: bool = (
        os.getenv("EXPOSE_RESET_LINK_IN_DEV", "true" if ENV != "production" else "false").lower()
        in {"1", "true", "yes"}
    )

    # Optional starter account (empty vault — zero dummy photos/folders)
    DEFAULT_ADMIN_USERNAME: str = os.getenv("DEFAULT_ADMIN_USERNAME", "").strip()
    DEFAULT_ADMIN_PASSWORD: str = os.getenv("DEFAULT_ADMIN_PASSWORD", "")
    DEFAULT_ADMIN_EMAIL: str = os.getenv("DEFAULT_ADMIN_EMAIL", "admin@luminavault.local").strip()
    DEFAULT_ADMIN_FULL_NAME: str = os.getenv("DEFAULT_ADMIN_FULL_NAME", "Workspace Administrator").strip()

    # Optional SMTP for Forgot Password emails in production
    SMTP_HOST: str = os.getenv("SMTP_HOST", "")
    SMTP_PORT: int = int(os.getenv("SMTP_PORT", "587"))
    SMTP_USERNAME: str = os.getenv("SMTP_USERNAME", "")
    SMTP_PASSWORD: str = os.getenv("SMTP_PASSWORD", "")
    SMTP_FROM: str = os.getenv("SMTP_FROM", "no-reply@luminavault.local")
    SMTP_USE_TLS: bool = os.getenv("SMTP_USE_TLS", "true").lower() in {"1", "true", "yes"}

    # Rate limiting for login attempts
    LOGIN_MAX_ATTEMPTS: int = int(os.getenv("LOGIN_MAX_ATTEMPTS", "8"))
    LOGIN_WINDOW_SECONDS: int = int(os.getenv("LOGIN_WINDOW_SECONDS", "300"))
