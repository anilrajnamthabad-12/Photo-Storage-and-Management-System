"""Folder management routes: list (search/sort), create (1 per action), open, rename, delete."""

from __future__ import annotations

from flask import Blueprint, jsonify, request
from sqlalchemy import asc, desc, func

from backend.models import Folder, Photo, get_session, utcnow
from backend.security import get_current_user, login_required_api, sanitize_display_name
from backend.storage import get_storage

folders_bp = Blueprint("folders", __name__, url_prefix="/api/folders")


def _cover_map(db, folder_ids: list[int]) -> dict[int, int]:
    if not folder_ids:
        return {}
    rows = (
        db.query(
            Photo.folder_id,
            func.max(Photo.photo_id).label("max_photo_id"),
        )
        .filter(Photo.folder_id.in_(folder_ids))
        .group_by(Photo.folder_id)
        .all()
    )
    return {r.folder_id: r.max_photo_id for r in rows}


@folders_bp.get("")
@login_required_api
def list_folders():
    user = get_current_user()
    assert user is not None
    db = get_session()

    search = str(request.args.get("search", "")).strip()
    sort_by = str(request.args.get("sort", "newest")).lower()

    photo_count_expr = func.count(Photo.photo_id)
    total_size_expr = func.coalesce(func.sum(Photo.file_size), 0)

    query = (
        db.query(
            Folder,
            photo_count_expr.label("photo_count"),
            total_size_expr.label("total_size"),
        )
        .outerjoin(Photo, Folder.folder_id == Photo.folder_id)
        .filter(Folder.user_id == user.user_id)
    )

    if search:
        like_term = f"%{search.lower()}%"
        query = query.filter(func.lower(Folder.folder_name).like(like_term))

    query = query.group_by(Folder.folder_id)

    order_map = {
        "name_asc": asc(func.lower(Folder.folder_name)),
        "name_desc": desc(func.lower(Folder.folder_name)),
        "oldest": asc(Folder.created_at),
        "newest": desc(Folder.created_at),
        "photos_desc": desc(photo_count_expr),
        "size_desc": desc(total_size_expr),
        "recent": desc(func.coalesce(Folder.last_accessed_at, Folder.created_at)),
    }
    query = query.order_by(order_map.get(sort_by, desc(Folder.created_at)), desc(Folder.folder_id))

    rows = query.all()
    covers = _cover_map(db, [f.folder_id for f, _, _ in rows])
    items = [
        folder.to_dict(
            photo_count=count,
            total_size=size,
            cover_photo_id=covers.get(folder.folder_id),
        )
        for folder, count, size in rows
    ]

    return jsonify({"folders": items, "total": len(items)})


@folders_bp.post("")
@login_required_api
def create_folder():
    """Create strictly ONE folder per request."""
    user = get_current_user()
    assert user is not None
    data = request.get_json(silent=True) or {}

    raw_name = data.get("folder_name")
    if isinstance(raw_name, list) or "folder_names" in data or "folders" in data:
        return jsonify({"error": "Only one folder can be created per action."}), 400
    if not isinstance(raw_name, str):
        return jsonify({"error": "Please enter a folder name."}), 400

    folder_name = sanitize_display_name(raw_name, max_len=120)
    if not folder_name:
        return jsonify({"error": "Folder name cannot be empty."}), 400

    db = get_session()
    duplicate = (
        db.query(Folder.folder_id)
        .filter(
            Folder.user_id == user.user_id,
            func.lower(Folder.folder_name) == folder_name.lower(),
        )
        .first()
    )
    if duplicate:
        return jsonify({"error": f'A folder named "{folder_name}" already exists.'}), 409

    folder = Folder(
        user_id=user.user_id,
        folder_name=folder_name,
        last_accessed_at=utcnow(),
    )
    db.add(folder)
    db.commit()
    db.refresh(folder)

    return (
        jsonify(
            {
                "message": f'Folder "{folder.folder_name}" created successfully.',
                "folder": folder.to_dict(photo_count=0, total_size=0),
            }
        ),
        201,
    )


@folders_bp.get("/<int:folder_id>")
@login_required_api
def get_folder(folder_id: int):
    user = get_current_user()
    assert user is not None
    db = get_session()

    folder = (
        db.query(Folder)
        .filter(Folder.folder_id == folder_id, Folder.user_id == user.user_id)
        .first()
    )
    if folder is None:
        return jsonify({"error": "Folder not found."}), 404

    # Track recent access for Dashboard
    folder.last_accessed_at = utcnow()
    db.commit()

    count, total_size, cover_id = (
        db.query(
            func.count(Photo.photo_id),
            func.coalesce(func.sum(Photo.file_size), 0),
            func.max(Photo.photo_id),
        )
        .filter(Photo.folder_id == folder.folder_id, Photo.user_id == user.user_id)
        .one()
    )

    return jsonify(
        {
            "folder": folder.to_dict(
                photo_count=count, total_size=total_size, cover_photo_id=cover_id
            )
        }
    )


@folders_bp.put("/<int:folder_id>")
@login_required_api
def rename_folder(folder_id: int):
    user = get_current_user()
    assert user is not None
    data = request.get_json(silent=True) or {}
    new_name = sanitize_display_name(str(data.get("folder_name", "")), max_len=120)
    if not new_name:
        return jsonify({"error": "Folder name cannot be empty."}), 400

    db = get_session()
    folder = (
        db.query(Folder)
        .filter(Folder.folder_id == folder_id, Folder.user_id == user.user_id)
        .first()
    )
    if folder is None:
        return jsonify({"error": "Folder not found."}), 404

    if new_name.lower() != folder.folder_name.lower():
        dup = (
            db.query(Folder.folder_id)
            .filter(
                Folder.user_id == user.user_id,
                func.lower(Folder.folder_name) == new_name.lower(),
                Folder.folder_id != folder.folder_id,
            )
            .first()
        )
        if dup:
            return jsonify({"error": f'A folder named "{new_name}" already exists.'}), 409

    folder.folder_name = new_name
    folder.last_accessed_at = utcnow()
    db.commit()
    db.refresh(folder)

    count, total_size, cover_id = (
        db.query(
            func.count(Photo.photo_id),
            func.coalesce(func.sum(Photo.file_size), 0),
            func.max(Photo.photo_id),
        )
        .filter(Photo.folder_id == folder.folder_id, Photo.user_id == user.user_id)
        .one()
    )

    return jsonify(
        {
            "message": f'Folder renamed to "{folder.folder_name}".',
            "folder": folder.to_dict(
                photo_count=count, total_size=total_size, cover_photo_id=cover_id
            ),
        }
    )


@folders_bp.delete("/<int:folder_id>")
@login_required_api
def delete_folder(folder_id: int):
    user = get_current_user()
    assert user is not None
    db = get_session()

    folder = (
        db.query(Folder)
        .filter(Folder.folder_id == folder_id, Folder.user_id == user.user_id)
        .first()
    )
    if folder is None:
        return jsonify({"error": "Folder not found."}), 404

    data = request.get_json(silent=True) or {}
    mode = str(request.args.get("mode") or data.get("mode") or "delete_photos").lower()
    target_folder_id = request.args.get("target_folder_id") or data.get("target_folder_id")

    folder_name = folder.folder_name
    keys_to_delete: list[str] = []

    if mode == "move_photos":
        if not target_folder_id:
            return jsonify({"error": "Please select a destination folder for the photos."}), 400
        try:
            target_id = int(target_folder_id)
        except (TypeError, ValueError):
            return jsonify({"error": "Invalid destination folder."}), 400
        if target_id == folder.folder_id:
            return jsonify({"error": "Destination folder must be different from the deleted folder."}), 400
        target = (
            db.query(Folder)
            .filter(Folder.folder_id == target_id, Folder.user_id == user.user_id)
            .first()
        )
        if target is None:
            return jsonify({"error": "Destination folder not found."}), 404
        db.query(Photo).filter(
            Photo.folder_id == folder.folder_id, Photo.user_id == user.user_id
        ).update({"folder_id": target.folder_id})
        moved_count = (
            db.query(func.count(Photo.photo_id))
            .filter(Photo.folder_id == target.folder_id)
            .scalar()
        )
        db.delete(folder)
        db.commit()
        return jsonify(
            {
                "message": f'Folder "{folder_name}" deleted. Photos moved to "{target.folder_name}".',
                "target_folder_id": target.folder_id,
                "target_photo_count": int(moved_count or 0),
            }
        )

    # Default: delete folder and permanently remove all stored photo binaries inside it
    photos = (
        db.query(Photo.photo_path, Photo.thumb_path)
        .filter(Photo.folder_id == folder.folder_id, Photo.user_id == user.user_id)
        .all()
    )
    for photo_path, thumb_path in photos:
        if photo_path:
            keys_to_delete.append(photo_path)
        if thumb_path:
            keys_to_delete.append(thumb_path)

    db.delete(folder)
    db.commit()

    storage = get_storage()
    for key in keys_to_delete:
        storage.delete(key)

    return jsonify(
        {
            "message": f'Folder "{folder_name}" and {len(photos)} photo(s) deleted permanently.',
            "deleted_photos": len(photos),
        }
    )
