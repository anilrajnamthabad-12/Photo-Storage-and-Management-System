"""Authentication routes: login, register, logout, session check, forgot/reset/change password."""

from __future__ import annotations

import smtplib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage

from flask import Blueprint, current_app, jsonify, request, session
from sqlalchemy import func, or_

from backend.models import PasswordResetToken, User, get_session, utcnow
from backend.security import (
    generate_reset_token,
    get_current_user,
    get_or_create_csrf_token,
    hash_password,
    hash_token,
    login_limiter,
    login_required_api,
    validate_email,
    validate_password_strength,
    validate_phone,
    validate_username,
    verify_password,
)

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def _send_reset_email(recipient: str, username: str, reset_url: str) -> bool:
    """Send password reset email if SMTP is configured; returns True if sent."""
    host = current_app.config.get("SMTP_HOST", "")
    if not host:
        return False
    msg = EmailMessage()
    msg["Subject"] = f"{current_app.config['APP_NAME']} — Password Reset Request"
    msg["From"] = current_app.config.get("SMTP_FROM", "no-reply@luminavault.local")
    msg["To"] = recipient
    msg.set_content(
        f"Hello {username},\n\n"
        f"We received a request to reset your password.\n"
        f"Open the link below within {current_app.config['RESET_TOKEN_EXPIRY_MINUTES']} minutes:\n\n"
        f"{reset_url}\n\n"
        f"If you did not request this, you can safely ignore this email."
    )
    port = current_app.config.get("SMTP_PORT", 587)
    use_tls = current_app.config.get("SMTP_USE_TLS", True)
    smtp_user = current_app.config.get("SMTP_USERNAME", "")
    smtp_pass = current_app.config.get("SMTP_PASSWORD", "")
    with smtplib.SMTP(host, port, timeout=10) as server:
        if use_tls:
            server.starttls()
        if smtp_user and smtp_pass:
            server.login(smtp_user, smtp_pass)
        server.send_message(msg)
    return True


def _client_key(identifier: str) -> str:
    ip = request.headers.get("X-Forwarded-For", request.remote_addr or "unknown").split(",")[0].strip()
    return f"{ip}:{identifier.lower()}"


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}
    full_name = str(data.get("full_name", "")).strip()
    username = str(data.get("username", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    phone_number = str(data.get("phone_number", "")).strip()
    address = str(data.get("address", "")).strip()
    password = str(data.get("password", ""))
    confirm_password = str(data.get("confirm_password", password))

    if not full_name or len(full_name) < 2 or len(full_name) > 120:
        return jsonify({"error": "Full name must be between 2 and 120 characters."}), 400
    if err := validate_username(username):
        return jsonify({"error": err}), 400
    if err := validate_email(email):
        return jsonify({"error": err}), 400
    if err := validate_phone(phone_number):
        return jsonify({"error": err}), 400
    if len(address) > 500:
        return jsonify({"error": "Address must not exceed 500 characters."}), 400
    if err := validate_password_strength(password):
        return jsonify({"error": err}), 400
    if password != confirm_password:
        return jsonify({"error": "Passwords do not match."}), 400

    db = get_session()
    existing = (
        db.query(User)
        .filter(
            or_(
                func.lower(User.username) == username.lower(),
                func.lower(User.email) == email.lower(),
            )
        )
        .first()
    )
    if existing:
        if existing.username.lower() == username.lower():
            return jsonify({"error": "That username is already taken."}), 409
        return jsonify({"error": "An account with that email already exists."}), 409

    user = User(
        full_name=full_name,
        username=username,
        password_hash=hash_password(password),
        phone_number=phone_number,
        email=email,
        address=address,
        storage_quota_bytes=current_app.config["DEFAULT_STORAGE_QUOTA_BYTES"],
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    session.clear()
    session.permanent = True
    session["user_id"] = user.user_id
    csrf_token = get_or_create_csrf_token()

    return (
        jsonify(
            {
                "message": "Account created successfully.",
                "user": user.to_dict(),
                "csrf_token": csrf_token,
            }
        ),
        201,
    )


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    username = str(data.get("username", "")).strip()
    password = str(data.get("password", ""))
    remember = bool(data.get("remember", False))

    if not username or not password:
        return jsonify({"error": "Please enter both your username and password."}), 400

    max_attempts = current_app.config["LOGIN_MAX_ATTEMPTS"]
    window = current_app.config["LOGIN_WINDOW_SECONDS"]
    key = _client_key(username)
    blocked, retry_after = login_limiter.is_blocked(key, max_attempts, window)
    if blocked:
        return (
            jsonify(
                {
                    "error": f"Too many failed login attempts. Please try again in {retry_after} seconds."
                }
            ),
            429,
        )

    db = get_session()
    user = (
        db.query(User)
        .filter(
            or_(
                func.lower(User.username) == username.lower(),
                func.lower(User.email) == username.lower(),
            )
        )
        .first()
    )

    if user is None or not verify_password(password, user.password_hash):
        login_limiter.record_failure(key, window)
        return jsonify({"error": "Invalid username or password. Please try again."}), 401

    login_limiter.reset(key)
    session.clear()
    session.permanent = remember
    session["user_id"] = user.user_id
    csrf_token = get_or_create_csrf_token()

    return jsonify(
        {
            "message": "Signed in successfully.",
            "user": user.to_dict(),
            "csrf_token": csrf_token,
        }
    )


@auth_bp.post("/logout")
@login_required_api
def logout():
    session.clear()
    return jsonify({"message": "You have been signed out securely."})


@auth_bp.get("/me")
def me():
    user = get_current_user()
    if user is None:
        return jsonify({"authenticated": False}), 401
    return jsonify(
        {
            "authenticated": True,
            "user": user.to_dict(),
            "csrf_token": get_or_create_csrf_token(),
        }
    )


@auth_bp.post("/change-password")
@login_required_api
def change_password():
    user = get_current_user()
    assert user is not None
    data = request.get_json(silent=True) or {}
    current_password = str(data.get("current_password", ""))
    new_password = str(data.get("new_password", ""))
    confirm_password = str(data.get("confirm_password", ""))

    if not verify_password(current_password, user.password_hash):
        return jsonify({"error": "Current password is incorrect."}), 400
    if err := validate_password_strength(new_password):
        return jsonify({"error": err}), 400
    if new_password != confirm_password:
        return jsonify({"error": "New passwords do not match."}), 400
    if verify_password(new_password, user.password_hash):
        return jsonify({"error": "New password must be different from your current password."}), 400

    db = get_session()
    user.password_hash = hash_password(new_password)
    db.commit()

    return jsonify({"message": "Password updated successfully."})


@auth_bp.post("/forgot-password")
def forgot_password():
    data = request.get_json(silent=True) or {}
    identifier = str(data.get("identifier", "")).strip()
    if not identifier:
        return jsonify({"error": "Please enter your username or email address."}), 400

    db = get_session()
    user = (
        db.query(User)
        .filter(
            or_(
                func.lower(User.username) == identifier.lower(),
                func.lower(User.email) == identifier.lower(),
            )
        )
        .first()
    )

    generic_message = (
        "If an account matches those details, a password reset link has been generated."
    )
    if user is None:
        return jsonify({"message": generic_message, "email_sent": False})

    # Invalidate older unused tokens for this user
    now = utcnow()
    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.user_id,
        PasswordResetToken.used_at.is_(None),
    ).update({"used_at": now})

    raw_token, token_digest = generate_reset_token()
    expires_at = now + timedelta(minutes=current_app.config["RESET_TOKEN_EXPIRY_MINUTES"])
    reset_record = PasswordResetToken(
        user_id=user.user_id,
        token_hash=token_digest,
        expires_at=expires_at,
    )
    db.add(reset_record)
    db.commit()

    reset_url = f"{request.host_url.rstrip('/')}/login?reset_token={raw_token}"
    email_sent = False
    try:
        email_sent = _send_reset_email(user.email, user.username, reset_url)
    except Exception:
        current_app.logger.exception("Failed to send password reset email")

    payload: dict = {"message": generic_message, "email_sent": email_sent}
    if not email_sent and current_app.config.get("EXPOSE_RESET_LINK_IN_DEV"):
        payload["dev_reset_token"] = raw_token
        payload["dev_reset_url"] = reset_url
        payload["dev_note"] = (
            "SMTP is not configured in this local environment. Use the token below to complete your reset."
        )
    return jsonify(payload)


@auth_bp.post("/reset-password")
def reset_password():
    data = request.get_json(silent=True) or {}
    raw_token = str(data.get("token", "")).strip()
    new_password = str(data.get("new_password", ""))
    confirm_password = str(data.get("confirm_password", new_password))

    if not raw_token:
        return jsonify({"error": "Password reset token is required."}), 400
    if err := validate_password_strength(new_password):
        return jsonify({"error": err}), 400
    if new_password != confirm_password:
        return jsonify({"error": "Passwords do not match."}), 400

    db = get_session()
    token_record = (
        db.query(PasswordResetToken)
        .filter(PasswordResetToken.token_hash == hash_token(raw_token))
        .first()
    )
    if token_record is None or token_record.used_at is not None:
        return jsonify({"error": "This reset token is invalid or has already been used."}), 400

    expires_at = token_record.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < utcnow():
        return jsonify({"error": "This reset token has expired. Please request a new one."}), 400

    user = db.get(User, token_record.user_id)
    if user is None:
        return jsonify({"error": "Account not found."}), 404

    user.password_hash = hash_password(new_password)
    token_record.used_at = utcnow()
    db.commit()

    return jsonify({"message": "Your password has been reset. You may now sign in."})
