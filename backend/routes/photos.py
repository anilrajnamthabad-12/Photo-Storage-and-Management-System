"""Photo routes: paginated gallery, multi-upload, secure streaming, rename, move, delete, ZIP bulk download."""

from __future__ import annotations

import math
import tempfile
import uuid
import zipfile
from datetime import datetime, timedelta, timezone

from flask import Blueprint, Response, current_app, jsonify, request, send_file
from sqlalchemy import asc, desc, func

from backend.models import Folder, Photo, get_session, utcnow
from backend.security import (
    get_current_user,
    login_required_api,
    sanitize_display_name,
    sanitize_download_filename,
)
from backend.storage import get_storage
from backend.utils.images import ImageValidationError, validate_and_process_image

photos_bp = Blueprint("photos", __name__, url_prefix="/api/photos")

MIME_TO_EXT = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
}


def _parse_date(date_str: str, end_of_day: bool = False) -> datetime | None:
    if not date_str:
        return None
    try:
        dt = datetime.strptime(date_str, "%Y-%m-%d").replace(tzinfo=timezone.utc)
        if end_of_day:
            dt = dt + timedelta(days=1) - timedelta(microseconds=1)
        return dt
    except ValueError:
        return None


@photos_bp.get("")
@login_required_api
def list_photos():
    """Return paginated, filtered, sorted photo metadata (never loads raw image files)."""
    user = get_current_user()
    assert user is not None
    db = get_session()

    folder_id_raw = request.args.get("folder_id", "").strip()
    search = request.args.get("search", "").strip()
    date_from_raw = request.args.get("date_from", "").strip()
    date_to_raw = request.args.get("date_to", "").strip()
    file_type = request.args.get("type", "").strip().lower()
    sort_by = request.args.get("sort", "newest").strip().lower()

    try:
        page = max(1, int(request.args.get("page", "1")))
    except ValueError:
        page = 1
    try:
        page_size = min(100, max(1, int(request.args.get("page_size", "24"))))
    except ValueError:
        page_size = 24

    query = (
        db.query(Photo, Folder.folder_name)
        .join(Folder, Photo.folder_id == Folder.folder_id)
        .filter(Photo.user_id == user.user_id)
    )

    if folder_id_raw:
        try:
            fid = int(folder_id_raw)
        except ValueError:
            return jsonify({"error": "Invalid folder filter."}), 400
        folder = (
            db.query(Folder)
            .filter(Folder.folder_id == fid, Folder.user_id == user.user_id)
            .first()
        )
        if folder is None:
            return jsonify({"error": "Folder not found."}), 404
        # Update recently accessed timestamp when opening page 1 of a folder
        if page == 1:
            folder.last_accessed_at = utcnow()
            db.commit()
        query = query.filter(Photo.folder_id == fid)

    if search:
        term = f"%{search.lower()}%"
        query = query.filter(func.lower(Photo.photo_name).like(term))

    if dt_from := _parse_date(date_from_raw, end_of_day=False):
        query = query.filter(Photo.uploaded_at >= dt_from)
    if dt_to := _parse_date(date_to_raw, end_of_day=True):
        query = query.filter(Photo.uploaded_at <= dt_to)

    if file_type in {"jpg", "jpeg"}:
        query = query.filter(Photo.mime_type == "image/jpeg")
    elif file_type == "png":
        query = query.filter(Photo.mime_type == "image/png")
    elif file_type == "webp":
        query = query.filter(Photo.mime_type == "image/webp")

    total = query.count()
    total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
    page = min(page, total_pages)

    order_map = {
        "newest": (desc(Photo.uploaded_at), desc(Photo.photo_id)),
        "oldest": (asc(Photo.uploaded_at), asc(Photo.photo_id)),
        "name_asc": (asc(func.lower(Photo.photo_name)), asc(Photo.photo_id)),
        "name_desc": (desc(func.lower(Photo.photo_name)), desc(Photo.photo_id)),
        "size_desc": (desc(Photo.file_size), desc(Photo.photo_id)),
        "size_asc": (asc(Photo.file_size), asc(Photo.photo_id)),
    }
    rows = (
        query.order_by(*order_map.get(sort_by, order_map["newest"]))
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    return jsonify(
        {
            "photos": [p.to_dict(folder_name=fname) for p, fname in rows],
            "pagination": {
                "page": page,
                "page_size": page_size,
                "total": total,
                "total_pages": total_pages,
                "has_next": page < total_pages,
                "has_prev": page > 1,
            },
        }
    )


@photos_bp.post("/upload")
@login_required_api
def upload_photos():
    """Upload one or multiple photos into a specified folder owned by the user."""
    user = get_current_user()
    assert user is not None
    db = get_session()

    folder_id_raw = request.form.get("folder_id", "").strip()
    if not folder_id_raw:
        return jsonify({"error": "Please select a destination folder before uploading."}), 400
    try:
        folder_id = int(folder_id_raw)
    except ValueError:
        return jsonify({"error": "Invalid destination folder."}), 400

    folder = (
        db.query(Folder)
        .filter(Folder.folder_id == folder_id, Folder.user_id == user.user_id)
        .first()
    )
    if folder is None:
        return jsonify({"error": "Selected folder not found."}), 404

    files = request.files.getlist("photos")
    if not files:
        single = request.files.get("photo")
        if single:
            files = [single]
    files = [f for f in files if f and f.filename]
    if not files:
        return jsonify({"error": "Please select at least one photo to upload."}), 400

    custom_names = request.form.getlist("custom_names")
    used_bytes = int(
        db.query(func.coalesce(func.sum(Photo.file_size), 0))
        .filter(Photo.user_id == user.user_id)
        .scalar()
        or 0
    )
    quota_bytes = int(user.storage_quota_bytes)

    storage = get_storage()
    allowed_ext = current_app.config["ALLOWED_EXTENSIONS"]
    max_file_size = current_app.config["MAX_FILE_SIZE_BYTES"]
    thumb_size = current_app.config["THUMBNAIL_MAX_SIZE"]

    uploaded: list[dict] = []
    errors: list[dict] = []

    for idx, file_storage in enumerate(files):
        orig_name = file_storage.filename or f"photo_{idx + 1}"
        try:
            raw_bytes = file_storage.read()
            if used_bytes + len(raw_bytes) > quota_bytes:
                raise ImageValidationError("Storage quota exceeded. Please free up space first.")

            validated = validate_and_process_image(
                raw_bytes=raw_bytes,
                filename=orig_name,
                allowed_extensions=allowed_ext,
                max_file_size=max_file_size,
                thumbnail_max_size=thumb_size,
            )

            uid = uuid.uuid4().hex
            photo_key = f"uploads/{user.user_id}/{uid}.{validated.extension}"
            thumb_key = f"thumbnails/{user.user_id}/{uid}.webp"

            storage.save_bytes(photo_key, validated.raw_bytes, validated.mime_type)
            storage.save_bytes(thumb_key, validated.thumbnail_bytes, "image/webp")

            base_name = (
                custom_names[idx].strip()
                if idx < len(custom_names) and custom_names[idx].strip()
                else orig_name.rsplit(".", 1)[0]
            )
            display_name = sanitize_display_name(base_name, max_len=200) or f"Photo {uid[:8]}"

            photo = Photo(
                folder_id=folder.folder_id,
                user_id=user.user_id,
                photo_name=display_name,
                original_filename=sanitize_display_name(orig_name, max_len=255) or f"{uid}.{validated.extension}",
                photo_path=photo_key,
                thumb_path=thumb_key,
                mime_type=validated.mime_type,
                width=validated.width,
                height=validated.height,
                file_size=len(validated.raw_bytes),
            )
            db.add(photo)
            db.flush()
            used_bytes += len(validated.raw_bytes)
            uploaded.append(photo.to_dict(folder_name=folder.folder_name))
        except ImageValidationError as exc:
            errors.append({"filename": orig_name, "error": str(exc)})
        except Exception:
            current_app.logger.exception("Unexpected error uploading photo %s", orig_name)
            errors.append({"filename": orig_name, "error": "Failed to save photo on server."})

    if uploaded:
        folder.last_accessed_at = utcnow()
        db.commit()
    else:
        db.rollback()

    if not uploaded and errors:
        return jsonify({"error": errors[0]["error"], "errors": errors, "uploaded": []}), 400

    status = 201 if not errors else 207
    return (
        jsonify(
            {
                "message": f"{len(uploaded)} photo(s) uploaded successfully."
                + (f" {len(errors)} failed." if errors else ""),
                "uploaded": uploaded,
                "errors": errors,
            }
        ),
        status,
    )


def _get_owned_photo(photo_id: int, user_id: int) -> Photo | None:
    db = get_session()
    return (
        db.query(Photo)
        .filter(Photo.photo_id == photo_id, Photo.user_id == user_id)
        .first()
    )


@photos_bp.get("/<int:photo_id>")
@login_required_api
def get_photo_metadata(photo_id: int):
    user = get_current_user()
    assert user is not None
    photo = _get_owned_photo(photo_id, user.user_id)
    if photo is None:
        return jsonify({"error": "Photo not found."}), 404
    return jsonify({"photo": photo.to_dict()})


@photos_bp.get("/<int:photo_id>/file")
@login_required_api
def serve_photo_file(photo_id: int):
    user = get_current_user()
    assert user is not None
    photo = _get_owned_photo(photo_id, user.user_id)
    if photo is None:
        return jsonify({"error": "Photo not found."}), 404

    storage = get_storage()
    local_path = storage.get_local_path(photo.photo_path)
    if local_path is not None:
        resp = send_file(local_path, mimetype=photo.mime_type, conditional=True)
    else:
        if not storage.exists(photo.photo_path):
            return jsonify({"error": "Stored photo file is missing."}), 404
        resp = Response(storage.read_bytes(photo.photo_path), mimetype=photo.mime_type)

    resp.headers["Cache-Control"] = "private, max-age=3600"
    resp.headers["X-Content-Type-Options"] = "nosniff"
    return resp


@photos_bp.get("/<int:photo_id>/thumb")
@login_required_api
def serve_photo_thumbnail(photo_id: int):
    user = get_current_user()
    assert user is not None
    photo = _get_owned_photo(photo_id, user.user_id)
    if photo is None:
        return jsonify({"error": "Photo not found."}), 404

    storage = get_storage()
    key = photo.thumb_path if (photo.thumb_path and storage.exists(photo.thumb_path)) else photo.photo_path
    mimetype = "image/webp" if key == photo.thumb_path else photo.mime_type

    local_path = storage.get_local_path(key)
    if local_path is not None:
        resp = send_file(local_path, mimetype=mimetype, conditional=True)
    else:
        if not storage.exists(key):
            return jsonify({"error": "Photo thumbnail not found."}), 404
        resp = Response(storage.read_bytes(key), mimetype=mimetype)

    resp.headers["Cache-Control"] = "private, max-age=86400"
    resp.headers["X-Content-Type-Options"] = "nosniff"
    return resp


@photos_bp.get("/<int:photo_id>/download")
@login_required_api
def download_photo(photo_id: int):
    user = get_current_user()
    assert user is not None
    photo = _get_owned_photo(photo_id, user.user_id)
    if photo is None:
        return jsonify({"error": "Photo not found."}), 404

    ext = MIME_TO_EXT.get(photo.mime_type, "jpg")
    download_name = sanitize_download_filename(photo.photo_name, ext)
    storage = get_storage()
    local_path = storage.get_local_path(photo.photo_path)
    if local_path is not None:
        resp = send_file(
            local_path,
            mimetype=photo.mime_type,
            as_attachment=True,
            download_name=download_name,
        )
    else:
        if not storage.exists(photo.photo_path):
            return jsonify({"error": "Stored photo file is missing."}), 404
        resp = Response(
            storage.read_bytes(photo.photo_path),
            mimetype=photo.mime_type,
            headers={"Content-Disposition": f'attachment; filename="{download_name}"'},
        )
    resp.headers["X-Content-Type-Options"] = "nosniff"
    return resp


@photos_bp.put("/<int:photo_id>")
@login_required_api
def update_photo(photo_id: int):
    """Rename photo and/or move photo to another folder."""
    user = get_current_user()
    assert user is not None
    db = get_session()
    photo = _get_owned_photo(photo_id, user.user_id)
    if photo is None:
        return jsonify({"error": "Photo not found."}), 404

    data = request.get_json(silent=True) or {}
    changed = False

    if "photo_name" in data:
        new_name = sanitize_display_name(str(data.get("photo_name", "")), max_len=200)
        if not new_name:
            return jsonify({"error": "Photo name cannot be empty."}), 400
        photo.photo_name = new_name
        changed = True

    if "folder_id" in data and data["folder_id"] is not None:
        try:
            target_fid = int(data["folder_id"])
        except (TypeError, ValueError):
            return jsonify({"error": "Invalid destination folder."}), 400
        target = (
            db.query(Folder)
            .filter(Folder.folder_id == target_fid, Folder.user_id == user.user_id)
            .first()
        )
        if target is None:
            return jsonify({"error": "Destination folder not found."}), 404
        photo.folder_id = target.folder_id
        target.last_accessed_at = utcnow()
        changed = True

    if changed:
        db.commit()
        db.refresh(photo)

    return jsonify({"message": "Photo updated successfully.", "photo": photo.to_dict()})


@photos_bp.delete("/<int:photo_id>")
@login_required_api
def delete_photo(photo_id: int):
    user = get_current_user()
    assert user is not None
    db = get_session()
    photo = _get_owned_photo(photo_id, user.user_id)
    if photo is None:
        return jsonify({"error": "Photo not found."}), 404

    keys = [k for k in (photo.photo_path, photo.thumb_path) if k]
    db.delete(photo)
    db.commit()

    storage = get_storage()
    for key in keys:
        storage.delete(key)

    return jsonify({"message": "Photo deleted permanently."})


@photos_bp.post("/bulk-move")
@login_required_api
def bulk_move():
    user = get_current_user()
    assert user is not None
    data = request.get_json(silent=True) or {}
    photo_ids = data.get("photo_ids", [])
    target_fid_raw = data.get("folder_id")

    if not isinstance(photo_ids, list) or not photo_ids:
        return jsonify({"error": "Please select at least one photo to move."}), 400
    try:
        ids = [int(i) for i in photo_ids]
        target_fid = int(target_fid_raw)
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid photo or folder selection."}), 400

    db = get_session()
    target = (
        db.query(Folder)
        .filter(Folder.folder_id == target_fid, Folder.user_id == user.user_id)
        .first()
    )
    if target is None:
        return jsonify({"error": "Destination folder not found."}), 404

    updated = (
        db.query(Photo)
        .filter(Photo.user_id == user.user_id, Photo.photo_id.in_(ids))
        .update({"folder_id": target.folder_id}, synchronize_session=False)
    )
    target.last_accessed_at = utcnow()
    db.commit()

    return jsonify(
        {
            "message": f'{updated} photo(s) moved to "{target.folder_name}".',
            "moved_count": updated,
        }
    )


@photos_bp.post("/bulk-delete")
@login_required_api
def bulk_delete():
    user = get_current_user()
    assert user is not None
    data = request.get_json(silent=True) or {}
    photo_ids = data.get("photo_ids", [])
    if not isinstance(photo_ids, list) or not photo_ids:
        return jsonify({"error": "Please select at least one photo to delete."}), 400
    try:
        ids = [int(i) for i in photo_ids]
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid photo selection."}), 400

    db = get_session()
    rows = (
        db.query(Photo)
        .filter(Photo.user_id == user.user_id, Photo.photo_id.in_(ids))
        .all()
    )
    if not rows:
        return jsonify({"error": "No matching photos found."}), 404

    keys: list[str] = []
    for photo in rows:
        if photo.photo_path:
            keys.append(photo.photo_path)
        if photo.thumb_path:
            keys.append(photo.thumb_path)
        db.delete(photo)
    db.commit()

    storage = get_storage()
    for key in keys:
        storage.delete(key)

    return jsonify(
        {
            "message": f"{len(rows)} photo(s) deleted permanently.",
            "deleted_count": len(rows),
        }
    )


@photos_bp.post("/bulk-download")
@login_required_api
def bulk_download():
    """Stream selected photos (or entire folder) as a single ZIP archive."""
    user = get_current_user()
    assert user is not None
    data = request.get_json(silent=True) or {}
    photo_ids = data.get("photo_ids", [])
    folder_id_raw = data.get("folder_id")

    db = get_session()
    query = db.query(Photo).filter(Photo.user_id == user.user_id)
    archive_name = "luminavault_photos.zip"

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
        query = query.filter(Photo.folder_id == fid)
        archive_name = sanitize_download_filename(folder.folder_name, "zip")
    elif isinstance(photo_ids, list) and photo_ids:
        try:
            ids = [int(i) for i in photo_ids]
        except (TypeError, ValueError):
            return jsonify({"error": "Invalid photo IDs."}), 400
        query = query.filter(Photo.photo_id.in_(ids))
    else:
        return jsonify({"error": "Please select photos or a folder to download."}), 400

    photos = query.order_by(Photo.photo_id).all()
    if not photos:
        return jsonify({"error": "No photos available to download."}), 404

    storage = get_storage()
    spooled = tempfile.SpooledTemporaryFile(max_size=32 * 1024 * 1024)
    used_names: dict[str, int] = {}

    with zipfile.ZipFile(spooled, mode="w", compression=zipfile.ZIP_STORED) as zf:
        for photo in photos:
            if not storage.exists(photo.photo_path):
                continue
            ext = MIME_TO_EXT.get(photo.mime_type, "jpg")
            fname = sanitize_download_filename(photo.photo_name, ext)
            count = used_names.get(fname.lower(), 0)
            if count > 0:
                stem, suffix = fname.rsplit(".", 1)
                final_name = f"{stem} ({count + 1}).{suffix}"
            else:
                final_name = fname
            used_names[fname.lower()] = count + 1
            zf.writestr(final_name, storage.read_bytes(photo.photo_path))

    spooled.seek(0)
    resp = send_file(
        spooled,
        mimetype="application/zip",
        as_attachment=True,
        download_name=archive_name,
    )
    resp.headers["X-Content-Type-Options"] = "nosniff"
    return resp
