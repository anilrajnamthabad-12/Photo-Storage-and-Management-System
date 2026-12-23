"""SQLAlchemy ORM models and database session management."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import (
    BigInteger,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    create_engine,
    event,
)
from sqlalchemy.engine import Engine
from sqlalchemy.pool import NullPool
from sqlalchemy.orm import (
    DeclarativeBase,
    Mapped,
    Session,
    mapped_column,
    relationship,
    scoped_session,
    sessionmaker,
)


def utcnow() -> datetime:
    """Return current UTC timestamp (timezone-aware)."""
    return datetime.now(timezone.utc)


def format_iso(dt: Optional[datetime]) -> Optional[str]:
    """Serialize datetime to ISO-8601 UTC string."""
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat()


class Base(DeclarativeBase):
    """Base declarative class for ORM models."""


class User(Base):
    __tablename__ = "users"

    user_id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    username: Mapped[str] = mapped_column(String(60), nullable=False, unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    phone_number: Mapped[str] = mapped_column(String(30), nullable=False, default="")
    email: Mapped[str] = mapped_column(String(160), nullable=False, unique=True, index=True)
    address: Mapped[str] = mapped_column(Text, nullable=False, default="")
    profile_picture: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    storage_quota_bytes: Mapped[int] = mapped_column(
        BigInteger, nullable=False, default=5 * 1024 * 1024 * 1024
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )

    folders: Mapped[list["Folder"]] = relationship(
        "Folder", back_populates="owner", cascade="all, delete-orphan"
    )
    photos: Mapped[list["Photo"]] = relationship(
        "Photo", back_populates="owner", cascade="all, delete-orphan"
    )
    reset_tokens: Mapped[list["PasswordResetToken"]] = relationship(
        "PasswordResetToken", back_populates="user", cascade="all, delete-orphan"
    )
    shared_links: Mapped[list["SharedLink"]] = relationship(
        "SharedLink", back_populates="owner", cascade="all, delete-orphan"
    )

    def to_dict(self) -> dict:
        return {
            "user_id": self.user_id,
            "full_name": self.full_name,
            "username": self.username,
            "phone_number": self.phone_number or "",
            "email": self.email,
            "address": self.address or "",
            "has_profile_picture": bool(self.profile_picture),
            "avatar_url": "/api/profile/avatar" if self.profile_picture else None,
            "storage_quota_bytes": int(self.storage_quota_bytes),
            "created_at": format_iso(self.created_at),
        }


class Folder(Base):
    __tablename__ = "folders"
    __table_args__ = (
        UniqueConstraint("user_id", "folder_name", name="uq_folder_user_name"),
        Index("idx_folders_user_created", "user_id", "created_at"),
        Index("idx_folders_user_accessed", "user_id", "last_accessed_at"),
    )

    folder_id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False, index=True
    )
    folder_name: Mapped[str] = mapped_column(String(120), nullable=False)
    last_accessed_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )

    owner: Mapped["User"] = relationship("User", back_populates="folders")
    photos: Mapped[list["Photo"]] = relationship(
        "Photo", back_populates="folder", cascade="all, delete-orphan"
    )

    def to_dict(
        self,
        photo_count: int = 0,
        total_size: int = 0,
        cover_photo_id: Optional[int] = None,
    ) -> dict:
        return {
            "folder_id": self.folder_id,
            "user_id": self.user_id,
            "folder_name": self.folder_name,
            "photo_count": int(photo_count),
            "total_size": int(total_size),
            "cover_photo_id": cover_photo_id,
            "cover_thumb_url": f"/api/photos/{cover_photo_id}/thumb" if cover_photo_id else None,
            "last_accessed_at": format_iso(self.last_accessed_at),
            "created_at": format_iso(self.created_at),
        }


class Photo(Base):
    __tablename__ = "photos"
    __table_args__ = (
        Index("idx_photos_user_uploaded", "user_id", "uploaded_at"),
        Index("idx_photos_folder_uploaded", "folder_id", "uploaded_at"),
        Index("idx_photos_user_name", "user_id", "photo_name"),
    )

    photo_id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    folder_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("folders.folder_id", ondelete="CASCADE"), nullable=False, index=True
    )
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False, index=True
    )
    photo_name: Mapped[str] = mapped_column(String(200), nullable=False)
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    photo_path: Mapped[str] = mapped_column(String(500), nullable=False)
    thumb_path: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    mime_type: Mapped[str] = mapped_column(String(50), nullable=False)
    width: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    height: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    file_size: Mapped[int] = mapped_column(BigInteger, nullable=False)
    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )

    folder: Mapped["Folder"] = relationship("Folder", back_populates="photos")
    owner: Mapped["User"] = relationship("User", back_populates="photos")

    def to_dict(self, folder_name: Optional[str] = None) -> dict:
        return {
            "photo_id": self.photo_id,
            "folder_id": self.folder_id,
            "folder_name": folder_name if folder_name is not None else (
                self.folder.folder_name if self.folder else ""
            ),
            "user_id": self.user_id,
            "photo_name": self.photo_name,
            "original_filename": self.original_filename,
            "mime_type": self.mime_type,
            "width": self.width,
            "height": self.height,
            "file_size": int(self.file_size),
            "uploaded_at": format_iso(self.uploaded_at),
            "file_url": f"/api/photos/{self.photo_id}/file",
            "thumb_url": f"/api/photos/{self.photo_id}/thumb",
            "download_url": f"/api/photos/{self.photo_id}/download",
        }


class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"

    token_id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False, index=True
    )
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    used_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )

    user: Mapped["User"] = relationship("User", back_populates="reset_tokens")


class SharedLink(Base):
    __tablename__ = "shared_links"

    share_id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    owner_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False, index=True
    )
    folder_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("folders.folder_id", ondelete="CASCADE"), nullable=True, index=True
    )
    photo_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("photos.photo_id", ondelete="CASCADE"), nullable=True, index=True
    )
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False, default="")
    password_hash: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    allow_download: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    view_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_revoked: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )

    owner: Mapped["User"] = relationship("User", back_populates="shared_links")
    folder: Mapped[Optional["Folder"]] = relationship("Folder")
    photo: Mapped[Optional["Photo"]] = relationship("Photo")

    def to_dict(self) -> dict:
        now = utcnow()
        exp = self.expires_at
        if exp is not None and exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        is_expired = bool(exp is not None and exp < now)
        resource_type = "folder" if self.folder_id is not None else "photo"
        resource_name = (
            self.folder.folder_name
            if self.folder is not None
            else (self.photo.photo_name if self.photo is not None else "")
        )
        return {
            "share_id": self.share_id,
            "resource_type": resource_type,
            "folder_id": self.folder_id,
            "photo_id": self.photo_id,
            "resource_name": resource_name,
            "title": self.title or resource_name,
            "has_passcode": bool(self.password_hash),
            "allow_download": bool(self.allow_download),
            "expires_at": format_iso(self.expires_at),
            "is_expired": is_expired,
            "is_revoked": bool(self.is_revoked),
            "status": "revoked" if self.is_revoked else ("expired" if is_expired else "active"),
            "view_count": int(self.view_count),
            "created_at": format_iso(self.created_at),
        }


# Database engine & scoped session singletons
_engine: Optional[Engine] = None
db_session: Optional[scoped_session[Session]] = None


def init_db(database_uri: str) -> Engine:
    """Initialize SQLAlchemy engine, enable SQLite foreign keys, and create tables."""
    global _engine, db_session

    connect_args: dict = {}
    engine_kwargs: dict = {"pool_pre_ping": True, "future": True}

    if database_uri.startswith("sqlite"):
        connect_args["check_same_thread"] = False
        engine_kwargs["connect_args"] = connect_args
        engine_kwargs["poolclass"] = NullPool

    _engine = create_engine(database_uri, **engine_kwargs)

    if database_uri.startswith("sqlite"):
        @event.listens_for(_engine, "connect")
        def _set_sqlite_pragma(dbapi_connection, _connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.execute("PRAGMA journal_mode=WAL")
            cursor.close()

    session_factory = sessionmaker(bind=_engine, autoflush=False, autocommit=False, future=True)
    db_session = scoped_session(session_factory)
    Base.metadata.create_all(bind=_engine)
    return _engine


def get_session() -> Session:
    """Return active request-scoped SQLAlchemy session."""
    if db_session is None:
        raise RuntimeError("Database has not been initialized.")
    return db_session()


def remove_session() -> None:
    """Safely close and remove the current request-scoped SQLAlchemy session."""
    if db_session is not None:
        db_session.remove()
