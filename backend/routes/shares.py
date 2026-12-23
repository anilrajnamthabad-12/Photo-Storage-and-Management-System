"""Share link management (owner) and read-only public viewer routes."""

from __future__ import annotations

import math
from datetime import timedelta, timezone

from flask import Blueprint, Response, jsonify, request, send_file, session
from sqlalchemy import desc

from backend.models import Folder, Photo, SharedLink, get_session, utcnow
from backend.security import (
    generate_reset_token,
    get_current_user,
    hash_password,
    hash_token,
    login_limiter,
    login_required_api,
    sanitize_display_name,
    sanitize_download_filename,
    verify_password,
)
from backend.storage import get_storage

shares_bp = Blueprint("shares", __name__)

MIME_TO_EXT = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
}


def _resolve_active_share(raw_token: str) -> tuple[SharedLink | None, str | None, int]:
    """Validate token exists, is not revoked, and has not expired."""
    if not raw_token or len(raw_token) < 16:
        return None, "Invalid share link.", 404
    db = get_session()
    share = (
        db.query(SharedLink)
        .filter(SharedLink.token_hash == hash_token(raw_token))
        .first()
    )
    if share is None:
        return None, "This share link does not exist or has been removed.", 404
    if share.is_revoked:
        return None, "This share link has been revoked by the owner.", 410
    if share.expires_at is not None:
        exp = share.expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp < utcnow():
            return None, "This share link has expired.", 410
    return share, None, 200


def _is_unlocked(share: SharedLink) -> bool:
    if not share.password_hash:
        return True
    unlocked = session.get("unlocked_shares", [])
    return share.share_id in unlocked


def _photo_in_share(share: SharedLink, photo_id: int) -> Photo | None:
    db = get_session()
    if share.photo_id is not None:
        if photo_id != share.photo_id:
            return None
        return (
            db.query(Photo)
            .filter(Photo.photo_id == share.photo_id, Photo.user_id == share.owner_user_id)
            .first()
        )
    if share.folder_id is not None:
        return (
            db.query(Photo)
            .filter(
                Photo.photo_id == photo_id,
                Photo.folder_id == share.folder_id,
                Photo.user_id == share.owner_user_id,
            )
            .first()
        )
    return None


def _shared_photo_dict(raw_token: str, photo: Photo, allow_download: bool) -> dict:
    return {
        "photo_id": photo.photo_id,
        "photo_name": photo.photo_name,
        "mime_type": photo.mime_type,
        "width": photo.width,
        "height": photo.height,
        "file_size": int(photo.file_size),
        "uploaded_at": photo.to_dict()["uploaded_at"],
        "thumb_url": f"/api/share/{raw_token}/photos/{photo.photo_id}/thumb",
        "file_url": f"/api/share/{raw_token}/photos/{photo.photo_id}/file",
        "download_url": (
            f"/api/share/{raw_token}/photos/{photo.photo_id}/download" if allow_download else None
        ),
    }


# ==================== Owner Management Endpoints ====================

@shares_bp.get("/api/shares")
@login_required_api
def list_shares():
    user = get_current_user()
    assert user is not None
    db = get_session()
    rows = (
        db.query(SharedLink)
        .filter(SharedLink.owner_user_id == user.user_id)
        .order_by(desc(SharedLink.created_at), desc(SharedLink.share_id))
        .all()
    )
    return jsonify({"shares": [s.to_dict() for s in rows]})


@shares_bp.post("/api/shares")
@login_required_api
def create_share():
    user = get_current_user()
    assert user is not None
    db = get_session()
    data = request.get_json(silent=True) or {}

    folder_id_raw = data.get("folder_id")
    photo_id_raw = data.get("photo_id")

    if bool(folder_id_raw) == bool(photo_id_raw):
        return jsonify({"error": "Select either one folder or one photo to share."}), 400

    folder_id = None
    photo_id = None
    default_title = ""

    if folder_id_raw is not None:
        try:
            fid = int(folder_id_raw)
        except (TypeError, ValueError):
            return jsonify({"error": "Invalid folder ID."}), 400
        folder = (
            db.query(Folder)
            .filter(Folder.folder_id == fid, Folder.user_id == user.user_id)
            .first()
        )
        if folder is None:
            return jsonify({"error": "Folder not found."}), 404
        folder_id = folder.folder_id
        default_title = folder.folder_name
    else:
        try:
            pid = int(photo_id_raw)
        except (TypeError, ValueError):
            return jsonify({"error": "Invalid photo ID."}), 400
        photo = (
            db.query(Photo)
            .filter(Photo.photo_id == pid, Photo.user_id == user.user_id)
            .first()
        )
        if photo is None:
            return jsonify({"error": "Photo not found."}), 404
        photo_id = photo.photo_id
        default_title = photo.photo_name

    title = sanitize_display_name(str(data.get("title") or default_title), max_len=200) or default_title
    allow_download = 1 if data.get("allow_download", True) else 0

    passcode = str(data.get("passcode", "")).strip()
    if passcode and len(passcode) < 4:
        return jsonify({"error": "Optional passcode must be at least 4 characters."}), 400
    if len(passcode) > 64:
        return jsonify({"error": "Passcode must not exceed 64 characters."}), 400
    password_hash = hash_password(passcode) if passcode else None

    expires_at = None
    expires_raw = data.get("expires_in_days")
    if expires_raw not in (None, "", 0, "0", "never"):
        try:
            days = int(expires_raw)
            if days < 1 or days > 365:
                return jsonify({"error": "Expiry must be between 1 and 365 days."}), 400
            expires_at = utcnow() + timedelta(days=days)
        except (TypeError, ValueError):
            return jsonify({"error": "Invalid expiry value."}), 400

    raw_token, token_digest = generate_reset_token()
    share = SharedLink(
        owner_user_id=user.user_id,
        folder_id=folder_id,
        photo_id=photo_id,
        token_hash=token_digest,
        title=title,
        password_hash=password_hash,
        allow_download=allow_download,
        expires_at=expires_at,
    )
    db.add(share)
    db.commit()
    db.refresh(share)

    share_url = f"{request.host_url.rstrip('/')}/share/{raw_token}"
    return (
        jsonify(
            {
                "message": "Share link created successfully.",
                "share": share.to_dict(),
                "share_url": share_url,
            }
        ),
        201,
    )


@shares_bp.post("/api/shares/<int:share_id>/revoke")
@login_required_api
def revoke_share(share_id: int):
    user = get_current_user()
    assert user is not None
    db = get_session()
    share = (
        db.query(SharedLink)
        .filter(SharedLink.share_id == share_id, SharedLink.owner_user_id == user.user_id)
        .first()
    )
    if share is None:
        return jsonify({"error": "Share link not found."}), 404
    share.is_revoked = 1
    db.commit()
    return jsonify({"message": "Share link revoked immediately.", "share": share.to_dict()})


@shares_bp.delete("/api/shares/<int:share_id>")
@login_required_api
def delete_share(share_id: int):
    user = get_current_user()
    assert user is not None
    db = get_session()
    share = (
        db.query(SharedLink)
        .filter(SharedLink.share_id == share_id, SharedLink.owner_user_id == user.user_id)
        .first()
    )
    if share is None:
        return jsonify({"error": "Share link not found."}), 404
    db.delete(share)
    db.commit()
    return jsonify({"message": "Share link deleted."})


# ==================== Public Read-Only Share Endpoints ====================

@shares_bp.get("/api/share/<string:raw_token>")
def get_public_share(raw_token: str):
    share, err, status = _resolve_active_share(raw_token)
    if share is None:
        return jsonify({"error": err}), status

    resource_type = "folder" if share.folder_id is not None else "photo"
    if not _is_unlocked(share):
        return jsonify(
            {
                "locked": True,
                "title": share.title or "Protected Share",
                "resource_type": resource_type,
                "has_passcode": True,
            }
        )

    db = get_session()
    try:
        page = max(1, int(request.args.get("page", "1")))
    except ValueError:
        page = 1
    try:
        page_size = min(100, max(1, int(request.args.get("page_size", "24"))))
    except ValueError:
        page_size = 24

    # Increment view counter on initial page load
    if page == 1 and request.args.get("count_view", "1") == "1":
        share.view_count = int(share.view_count or 0) + 1
        db.commit()

    allow_dl = bool(share.allow_download)
    if share.photo_id is not None:
        photo = _photo_in_share(share, share.photo_id)
        if photo is None:
            return jsonify({"error": "The shared photo is no longer available."}), 404
        items = [_shared_photo_dict(raw_token, photo, allow_dl)]
        pagination = {"page": 1, "page_size": 1, "total": 1, "total_pages": 1, "has_next": False, "has_prev": False}
    else:
        query = (
            db.query(Photo)
            .filter(Photo.folder_id == share.folder_id, Photo.user_id == share.owner_user_id)
        )
        total = query.count()
        total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
        page = min(page, total_pages)
        rows = (
            query.order_by(desc(Photo.uploaded_at), desc(Photo.photo_id))
            .offset((page - 1) * page_size)
            .limit(page_size)
            .all()
        )
        items = [_shared_photo_dict(raw_token, p, allow_dl) for p in rows]
        pagination = {
            "page": page,
            "page_size": page_size,
            "total": total,
            "total_pages": total_pages,
            "has_next": page < total_pages,
            "has_prev": page > 1,
        }

    owner_name = share.owner.full_name if share.owner else "LuminaVault User"
    return jsonify(
        {
            "locked": False,
            "title": share.title or (share.folder.folder_name if share.folder else "Shared Photos"),
            "shared_by": owner_name,
            "resource_type": resource_type,
            "allow_download": allow_dl,
            "expires_at": share.to_dict()["expires_at"],
            "photos": items,
            "pagination": pagination,
        }
    )


@shares_bp.post("/api/share/<string:raw_token>/unlock")
def unlock_public_share(raw_token: str):
    share, err, status = _resolve_active_share(raw_token)
    if share is None:
        return jsonify({"error": err}), status

    if not share.password_hash:
        return jsonify({"unlocked": True})

    data = request.get_json(silent=True) or {}
    passcode = str(data.get("passcode", ""))
    if not passcode:
        return jsonify({"error": "Please enter the share passcode."}), 400

    ip = request.headers.get("X-Forwarded-For", request.remote_addr or "unknown").split(",")[0].strip()
    key = f"share:{ip}:{share.share_id}"
    blocked, retry_after = login_limiter.is_blocked(key, 8, 300)
    if blocked:
        return jsonify({"error": f"Too many attempts. Try again in {retry_after}s."}), 429

    if not verify_password(passcode, share.password_hash):
        login_limiter.record_failure(key, 300)
        return jsonify({"error": "Incorrect passcode. Please try again."}), 401

    login_limiter.reset(key)
    unlocked = list(session.get("unlocked_shares", []))
    if share.share_id not in unlocked:
        unlocked.append(share.share_id)
        session["unlocked_shares"] = unlocked
    return jsonify({"unlocked": True})


@shares_bp.get("/api/share/<string:raw_token>/photos/<int:photo_id>/thumb")
def serve_shared_thumb(raw_token: str, photo_id: int):
    share, err, status = _resolve_active_share(raw_token)
    if share is None:
        return jsonify({"error": err}), status
    if not _is_unlocked(share):
        return jsonify({"error": "Passcode required."}), 403
    photo = _photo_in_share(share, photo_id)
    if photo is None:
        return jsonify({"error": "Photo not found in this share."}), 404

    storage = get_storage()
    key = photo.thumb_path if (photo.thumb_path and storage.exists(photo.thumb_path)) else photo.photo_path
    mimetype = "image/webp" if key == photo.thumb_path else photo.mime_type
    local_path = storage.get_local_path(key)
    if local_path is not None:
        resp = send_file(local_path, mimetype=mimetype, conditional=True)
    else:
        if not storage.exists(key):
            return jsonify({"error": "Thumbnail not found."}), 404
        resp = Response(storage.read_bytes(key), mimetype=mimetype)
    resp.headers["Cache-Control"] = "private, max-age=300"
    resp.headers["X-Content-Type-Options"] = "nosniff"
    return resp


@shares_bp.get("/api/share/<string:raw_token>/photos/<int:photo_id>/file")
def serve_shared_file(raw_token: str, photo_id: int):
    share, err, status = _resolve_active_share(raw_token)
    if share is None:
        return jsonify({"error": err}), status
    if not _is_unlocked(share):
        return jsonify({"error": "Passcode required."}), 403
    photo = _photo_in_share(share, photo_id)
    if photo is None:
        return jsonify({"error": "Photo not found in this share."}), 404

    storage = get_storage()
    local_path = storage.get_local_path(photo.photo_path)
    if local_path is not None:
        resp = send_file(local_path, mimetype=photo.mime_type, conditional=True)
    else:
        if not storage.exists(photo.photo_path):
            return jsonify({"error": "Photo file not found."}), 404
        resp = Response(storage.read_bytes(photo.photo_path), mimetype=photo.mime_type)
    resp.headers["Cache-Control"] = "private, max-age=300"
    resp.headers["X-Content-Type-Options"] = "nosniff"
    return resp


@shares_bp.get("/api/share/<string:raw_token>/photos/<int:photo_id>/download")
def download_shared_file(raw_token: str, photo_id: int):
    share, err, status = _resolve_active_share(raw_token)
    if share is None:
        return jsonify({"error": err}), status
    if not _is_unlocked(share):
        return jsonify({"error": "Passcode required."}), 403
    if not share.allow_download:
        return jsonify({"error": "Downloads are disabled for this share link."}), 403
    photo = _photo_in_share(share, photo_id)
    if photo is None:
        return jsonify({"error": "Photo not found in this share."}), 404

    ext = MIME_TO_EXT.get(photo.mime_type, "jpg")
    filename = sanitize_download_filename(photo.photo_name, ext)
    storage = get_storage()
    local_path = storage.get_local_path(photo.photo_path)
    if local_path is not None:
        resp = send_file(local_path, mimetype=photo.mime_type, as_attachment=True, download_name=filename)
    else:
        if not storage.exists(photo.photo_path):
            return jsonify({"error": "Photo file not found."}), 404
        resp = Response(
            storage.read_bytes(photo.photo_path),
            mimetype=photo.mime_type,
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )
    resp.headers["X-Content-Type-Options"] = "nosniff"
    return resp
