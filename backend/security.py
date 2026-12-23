"""Security utilities: bcrypt hashing, CSRF tokens, auth decorators, rate limiting, validation."""

from __future__ import annotations

import hashlib
import hmac
import re
import secrets
import threading
import time
from collections import defaultdict, deque
from functools import wraps
from typing import Callable, Optional

import bcrypt
from flask import current_app, g, jsonify, redirect, request, session, url_for

from backend.models import User, get_session

USERNAME_RE = re.compile(r"^[A-Za-z0-9._-]{3,40}$")
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
PHONE_RE = re.compile(r"^[0-9+\-() ]{0,30}$")
SAFE_NAME_FORBIDDEN = re.compile(r'[\x00-\x1f<>:"/\\|?*]')


def hash_password(plain_password: str, rounds: Optional[int] = None) -> str:
    """Hash a password using bcrypt."""
    work_factor = rounds if rounds is not None else current_app.config.get("BCRYPT_ROUNDS", 12)
    salt = bcrypt.gensalt(rounds=work_factor)
    return bcrypt.hashpw(plain_password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plaintext password against a stored bcrypt hash."""
    if not plain_password or not password_hash:
        return False
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), password_hash.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def hash_token(raw_token: str) -> str:
    """Return SHA-256 hex digest of a reset token so raw tokens are never stored in DB."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def generate_reset_token() -> tuple[str, str]:
    """Generate a URL-safe token and its SHA-256 hash."""
    raw = secrets.token_urlsafe(32)
    return raw, hash_token(raw)


def get_or_create_csrf_token() -> str:
    """Return session CSRF token, creating one if absent."""
    token = session.get("csrf_token")
    if not token:
        token = secrets.token_urlsafe(32)
        session["csrf_token"] = token
    return token


def validate_csrf() -> bool:
    """Validate X-CSRF-Token header (constant-time) against the session token."""
    expected = session.get("csrf_token")
    provided = request.headers.get("X-CSRF-Token", "")
    if not expected or not provided:
        return False
    return hmac.compare_digest(str(expected), str(provided))


def validate_password_strength(password: str) -> Optional[str]:
    """Return error message if password is too weak, else None."""
    if not password or len(password) < 8:
        return "Password must be at least 8 characters long."
    if len(password) > 128:
        return "Password must not exceed 128 characters."
    if not re.search(r"[A-Za-z]", password) or not re.search(r"\d", password):
        return "Password must contain at least one letter and one number."
    return None


def validate_username(username: str) -> Optional[str]:
    if not username or not USERNAME_RE.match(username):
        return "Username must be 3-40 characters (letters, numbers, dot, underscore, hyphen)."
    return None


def validate_email(email: str) -> Optional[str]:
    if not email or len(email) > 160 or not EMAIL_RE.match(email):
        return "Please enter a valid email address."
    return None


def validate_phone(phone: str) -> Optional[str]:
    if phone and not PHONE_RE.match(phone):
        return "Phone number contains invalid characters."
    return None


def sanitize_display_name(raw_name: str, max_len: int = 120) -> str:
    """Clean folder or photo display names while preserving readable characters."""
    cleaned = SAFE_NAME_FORBIDDEN.sub("", (raw_name or "").strip())
    cleaned = re.sub(r"\s+", " ", cleaned)
    return cleaned[:max_len].strip()


def sanitize_download_filename(name: str, extension: str) -> str:
    """Build a safe download filename with proper extension."""
    cleaned = sanitize_display_name(name, max_len=150) or "photo"
    ext = extension.lower().lstrip(".")
    if cleaned.lower().endswith(f".{ext}"):
        return cleaned
    return f"{cleaned}.{ext}"


def get_current_user() -> Optional[User]:
    """Resolve authenticated user from server-side session."""
    if hasattr(g, "_current_user"):
        return g._current_user
    user_id = session.get("user_id")
    if not user_id:
        g._current_user = None
        return None
    db = get_session()
    user = db.get(User, int(user_id))
    if user is None:
        session.clear()
    g._current_user = user
    return user


def login_required_api(fn: Callable) -> Callable:
    """Protect JSON API endpoints; also enforces CSRF on mutating HTTP methods."""
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = get_current_user()
        if user is None:
            return jsonify({"error": "Authentication required. Please sign in."}), 401
        if request.method in {"POST", "PUT", "PATCH", "DELETE"}:
            if not validate_csrf():
                return jsonify({"error": "Invalid or missing security token (CSRF)."}), 403
        return fn(*args, **kwargs)

    return wrapper


def login_required_page(fn: Callable) -> Callable:
    """Protect HTML dashboard pages by redirecting unauthorized users to /login."""
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = get_current_user()
        if user is None:
            next_url = request.path
            if request.query_string:
                next_url = f"{next_url}?{request.query_string.decode('utf-8', errors='ignore')}"
            return redirect(url_for("pages.login_page", next=next_url))
        return fn(*args, **kwargs)

    return wrapper


class LoginRateLimiter:
    """Thread-safe in-memory sliding-window rate limiter for login attempts."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._attempts: dict[str, deque[float]] = defaultdict(deque)

    def _prune(self, key: str, window_seconds: int, now: float) -> None:
        dq = self._attempts[key]
        cutoff = now - window_seconds
        while dq and dq[0] < cutoff:
            dq.popleft()
        if not dq:
            self._attempts.pop(key, None)

    def is_blocked(self, key: str, max_attempts: int, window_seconds: int) -> tuple[bool, int]:
        now = time.monotonic()
        with self._lock:
            self._prune(key, window_seconds, now)
            dq = self._attempts.get(key)
            if dq and len(dq) >= max_attempts:
                retry_after = max(1, int(window_seconds - (now - dq[0])))
                return True, retry_after
            return False, 0

    def record_failure(self, key: str, window_seconds: int) -> None:
        now = time.monotonic()
        with self._lock:
            self._prune(key, window_seconds, now)
            self._attempts[key].append(now)

    def reset(self, key: str) -> None:
        with self._lock:
            self._attempts.pop(key, None)


login_limiter = LoginRateLimiter()
