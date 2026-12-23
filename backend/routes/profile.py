"""Customer profile routes: view/update profile, upload/serve/remove profile picture."""

from __future__ import annotations

import uuid

from flask import Blueprint, Response, current_app, jsonify, request, send_file
from sqlalchemy import func

from backend.models import User, get_session
from backend.security import (
    get_current_user,
    login_required_api,
    validate_email,
    validate_phone,
    validate_username,
)
from backend.storage import get_storage
from backend.utils.images import ImageValidationError, process_avatar_image

profile_bp = Blueprint("profile", __name__, url_prefix="/api/profile")


@profile_bp.get("")
@login_required_api
def get_profile():
    user = get_current_user()
    assert user is not None
    return jsonify({"profile": user.to_dict()})


@profile_bp.put("")
@login_required_api
def update_profile():
    user = get_current_user()
    assert user is not None
    data = request.get_json(silent=True) or {}

    full_name = str(data.get("full_name", user.full_name)).strip()
    username = str(data.get("username", user.username)).strip()
    email = str(data.get("email", user.email)).strip().lower()
    phone_number = str(data.get("phone_number", user.phone_number)).strip()
    address = str(data.get("address", user.address)).strip()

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

    db = get_session()

    if username.lower() != user.username.lower():
        taken = (
            db.query(User.user_id)
            .filter(func.lower(User.username) == username.lower(), User.user_id != user.user_id)
            .first()
        )
        if taken:
            return jsonify({"error": "That username is already in use."}), 409

    if email.lower() != user.email.lower():
        taken = (
            db.query(User.user_id)
            .filter(func.lower(User.email) == email.lower(), User.user_id != user.user_id)
            .first()
        )
        if taken:
            return jsonify({"error": "That email address is already in use."}), 409

    user.full_name = full_name
    user.username = username
    user.email = email
    user.phone_number = phone_number
    user.address = address
    db.commit()
    db.refresh(user)

    return jsonify({"message": "Profile updated successfully.", "profile": user.to_dict()})


@profile_bp.post("/avatar")
@login_required_api
def upload_avatar():
    user = get_current_user()
    assert user is not None

    file = request.files.get("avatar")
    if file is None or not file.filename:
        return jsonify({"error": "Please select a profile picture to upload."}), 400

    raw = file.read()
    try:
        webp_bytes, mime_type = process_avatar_image(
            raw,
            file.filename,
            max_file_size=5 * 1024 * 1024,
            avatar_size=current_app.config["AVATAR_MAX_SIZE"],
        )
    except ImageValidationError as exc:
        return jsonify({"error": str(exc)}), 400

    storage = get_storage()
    new_key = f"avatars/{user.user_id}/{uuid.uuid4().hex}.webp"
    storage.save_bytes(new_key, webp_bytes, mime_type)

    old_key = user.profile_picture
    db = get_session()
    user.profile_picture = new_key
    db.commit()
    db.refresh(user)

    if old_key and old_key != new_key:
        storage.delete(old_key)

    return jsonify({"message": "Profile picture updated.", "profile": user.to_dict()})


@profile_bp.get("/avatar")
@login_required_api
def serve_avatar():
    user = get_current_user()
    assert user is not None
    if not user.profile_picture:
        return jsonify({"error": "No profile picture set."}), 404

    storage = get_storage()
    local_path = storage.get_local_path(user.profile_picture)
    if local_path is not None:
        resp = send_file(local_path, mimetype="image/webp", conditional=True)
    else:
        if not storage.exists(user.profile_picture):
            return jsonify({"error": "Profile picture file not found."}), 404
        resp = Response(storage.read_bytes(user.profile_picture), mimetype="image/webp")

    resp.headers["Cache-Control"] = "private, max-age=300"
    resp.headers["X-Content-Type-Options"] = "nosniff"
    return resp


@profile_bp.delete("/avatar")
@login_required_api
def delete_avatar():
    user = get_current_user()
    assert user is not None
    if not user.profile_picture:
        return jsonify({"message": "No profile picture to remove.", "profile": user.to_dict()})

    old_key = user.profile_picture
    db = get_session()
    user.profile_picture = None
    db.commit()
    db.refresh(user)

    get_storage().delete(old_key)
    return jsonify({"message": "Profile picture removed.", "profile": user.to_dict()})
