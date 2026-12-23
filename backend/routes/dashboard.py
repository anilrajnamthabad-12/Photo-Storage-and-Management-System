"""Dashboard metrics, storage analytics, and metadata export routes."""

from __future__ import annotations

from flask import Blueprint, current_app, jsonify
from sqlalchemy import desc, func

from backend.models import Folder, Photo, get_session
from backend.security import get_current_user, login_required_api

dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api/dashboard")


def _folder_cover_map(db, folder_ids: list[int]) -> dict[int, int]:
    """Return latest photo_id for each folder_id as its cover thumbnail."""
    if not folder_ids:
        return {}
    sub = (
        db.query(
            Photo.folder_id.label("folder_id"),
            func.max(Photo.photo_id).label("max_photo_id"),
        )
        .filter(Photo.folder_id.in_(folder_ids))
        .group_by(Photo.folder_id)
        .all()
    )
    return {row.folder_id: row.max_photo_id for row in sub}


@dashboard_bp.get("/summary")
@login_required_api
def get_summary():
    user = get_current_user()
    assert user is not None
    db = get_session()

    total_photos, total_storage = db.query(
        func.count(Photo.photo_id),
        func.coalesce(func.sum(Photo.file_size), 0),
    ).filter(Photo.user_id == user.user_id).one()

    total_folders = (
        db.query(func.count(Folder.folder_id)).filter(Folder.user_id == user.user_id).scalar() or 0
    )

    quota_bytes = int(user.storage_quota_bytes)
    used_bytes = int(total_storage or 0)
    used_percent = round((used_bytes / quota_bytes) * 100, 2) if quota_bytes > 0 else 0.0

    recent_photos_rows = (
        db.query(Photo, Folder.folder_name)
        .join(Folder, Photo.folder_id == Folder.folder_id)
        .filter(Photo.user_id == user.user_id)
        .order_by(desc(Photo.uploaded_at), desc(Photo.photo_id))
        .limit(8)
        .all()
    )
    recent_photos = [photo.to_dict(folder_name=fname) for photo, fname in recent_photos_rows]

    # Recently accessed folders (fallback to newest created)
    recent_folder_rows = (
        db.query(
            Folder,
            func.count(Photo.photo_id).label("photo_count"),
            func.coalesce(func.sum(Photo.file_size), 0).label("total_size"),
        )
        .outerjoin(Photo, Folder.folder_id == Photo.folder_id)
        .filter(Folder.user_id == user.user_id)
        .group_by(Folder.folder_id)
        .order_by(
            desc(func.coalesce(Folder.last_accessed_at, Folder.created_at)),
            desc(Folder.folder_id),
        )
        .limit(6)
        .all()
    )
    covers = _folder_cover_map(db, [f.folder_id for f, _, _ in recent_folder_rows])
    recent_folders = [
        folder.to_dict(
            photo_count=count,
            total_size=size,
            cover_photo_id=covers.get(folder.folder_id),
        )
        for folder, count, size in recent_folder_rows
    ]

    return jsonify(
        {
            "user": user.to_dict(),
            "stats": {
                "total_photos": int(total_photos or 0),
                "total_folders": int(total_folders),
                "storage_used_bytes": used_bytes,
                "storage_quota_bytes": quota_bytes,
                "storage_remaining_bytes": max(0, quota_bytes - used_bytes),
                "storage_used_percent": min(100.0, used_percent),
            },
            "recent_photos": recent_photos,
            "recent_folders": recent_folders,
        }
    )


@dashboard_bp.get("/storage-analytics")
@login_required_api
def storage_analytics():
    user = get_current_user()
    assert user is not None
    db = get_session()

    total_photos, total_storage = db.query(
        func.count(Photo.photo_id),
        func.coalesce(func.sum(Photo.file_size), 0),
    ).filter(Photo.user_id == user.user_id).one()

    by_folder_rows = (
        db.query(
            Folder.folder_id,
            Folder.folder_name,
            func.count(Photo.photo_id).label("photo_count"),
            func.coalesce(func.sum(Photo.file_size), 0).label("total_size"),
        )
        .outerjoin(Photo, Folder.folder_id == Photo.folder_id)
        .filter(Folder.user_id == user.user_id)
        .group_by(Folder.folder_id, Folder.folder_name)
        .order_by(desc("total_size"))
        .all()
    )
    by_folder = [
        {
            "folder_id": r.folder_id,
            "folder_name": r.folder_name,
            "photo_count": int(r.photo_count or 0),
            "total_size": int(r.total_size or 0),
        }
        for r in by_folder_rows
    ]

    by_type_rows = (
        db.query(
            Photo.mime_type,
            func.count(Photo.photo_id).label("photo_count"),
            func.coalesce(func.sum(Photo.file_size), 0).label("total_size"),
        )
        .filter(Photo.user_id == user.user_id)
        .group_by(Photo.mime_type)
        .order_by(desc("total_size"))
        .all()
    )
    by_type = [
        {
            "mime_type": r.mime_type,
            "label": r.mime_type.replace("image/", "").upper(),
            "photo_count": int(r.photo_count or 0),
            "total_size": int(r.total_size or 0),
        }
        for r in by_type_rows
    ]

    used_bytes = int(total_storage or 0)
    quota_bytes = int(user.storage_quota_bytes)
    db_uri = current_app.config["SQLALCHEMY_DATABASE_URI"]
    db_engine = "SQLite" if db_uri.startswith("sqlite") else (
        "MySQL" if "mysql" in db_uri else (
            "PostgreSQL" if "postgres" in db_uri else "Relational DB"
        )
    )

    return jsonify(
        {
            "total_photos": int(total_photos or 0),
            "storage_used_bytes": used_bytes,
            "storage_quota_bytes": quota_bytes,
            "storage_remaining_bytes": max(0, quota_bytes - used_bytes),
            "storage_used_percent": min(
                100.0, round((used_bytes / quota_bytes) * 100, 2) if quota_bytes > 0 else 0.0
            ),
            "by_folder": by_folder,
            "by_type": by_type,
            "system": {
                "storage_backend": current_app.config["STORAGE_BACKEND"].upper(),
                "database_engine": db_engine,
                "max_file_size_bytes": current_app.config["MAX_FILE_SIZE_BYTES"],
                "allowed_formats": sorted(current_app.config["ALLOWED_EXTENSIONS"]),
            },
        }
    )


@dashboard_bp.get("/export-metadata")
@login_required_api
def export_metadata():
    """Export user's folder and photo metadata as JSON (no raw image binaries)."""
    user = get_current_user()
    assert user is not None
    db = get_session()

    folders = db.query(Folder).filter(Folder.user_id == user.user_id).order_by(Folder.folder_id).all()
    photos = db.query(Photo).filter(Photo.user_id == user.user_id).order_by(Photo.photo_id).all()
    folder_names = {f.folder_id: f.folder_name for f in folders}

    return jsonify(
        {
            "account": user.to_dict(),
            "folders": [f.to_dict() for f in folders],
            "photos": [p.to_dict(folder_name=folder_names.get(p.folder_id, "")) for p in photos],
        }
    )
