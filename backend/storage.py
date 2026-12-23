"""Pluggable file storage abstraction (Local server storage + AWS S3 production adapter)."""

from __future__ import annotations

import io
from abc import ABC, abstractmethod
from pathlib import Path
from typing import BinaryIO

from flask import current_app


class StorageError(RuntimeError):
    """Raised when a storage operation fails or is unsafe."""


class StorageBackend(ABC):
    """Abstract interface for storing user photos, thumbnails, and avatars."""

    @abstractmethod
    def save_bytes(self, key: str, data: bytes, content_type: str) -> None:
        """Persist raw bytes at the given logical storage key."""

    @abstractmethod
    def read_bytes(self, key: str) -> bytes:
        """Read bytes for the given logical key."""

    @abstractmethod
    def open_stream(self, key: str) -> BinaryIO:
        """Open a binary stream for reading the given logical key."""

    @abstractmethod
    def exists(self, key: str) -> bool:
        """Return True if the key exists in storage."""

    @abstractmethod
    def delete(self, key: str) -> None:
        """Remove a stored object if it exists."""

    @abstractmethod
    def get_local_path(self, key: str) -> Path | None:
        """Return absolute filesystem path when using local storage, else None."""


class LocalStorageBackend(StorageBackend):
    """Private filesystem storage kept outside any public static folder."""

    def __init__(self, root_dir: Path) -> None:
        self.root_dir = Path(root_dir).resolve()
        for sub in ("uploads", "thumbnails", "avatars"):
            (self.root_dir / sub).mkdir(parents=True, exist_ok=True)

    def _safe_path(self, key: str) -> Path:
        if not key or key.startswith("/") or ".." in Path(key).parts:
            raise StorageError("Invalid storage key.")
        target = (self.root_dir / key).resolve()
        try:
            target.relative_to(self.root_dir)
        except ValueError as exc:
            raise StorageError("Storage path traversal blocked.") from exc
        return target

    def save_bytes(self, key: str, data: bytes, content_type: str) -> None:
        target = self._safe_path(key)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)

    def read_bytes(self, key: str) -> bytes:
        target = self._safe_path(key)
        if not target.is_file():
            raise FileNotFoundError(f"Stored file not found: {key}")
        return target.read_bytes()

    def open_stream(self, key: str) -> BinaryIO:
        target = self._safe_path(key)
        if not target.is_file():
            raise FileNotFoundError(f"Stored file not found: {key}")
        return open(target, "rb")

    def exists(self, key: str) -> bool:
        try:
            return self._safe_path(key).is_file()
        except StorageError:
            return False

    def delete(self, key: str) -> None:
        if not key:
            return
        try:
            target = self._safe_path(key)
            if target.is_file():
                target.unlink()
        except (StorageError, OSError):
            pass

    def get_local_path(self, key: str) -> Path | None:
        target = self._safe_path(key)
        return target if target.is_file() else None


class S3StorageBackend(StorageBackend):
    """Production AWS S3 adapter (requires boto3 installed and AWS_* env vars)."""

    def __init__(self, bucket: str, region: str, access_key: str, secret_key: str) -> None:
        if not bucket:
            raise StorageError("AWS_S3_BUCKET must be configured for S3 storage backend.")
        try:
            import boto3  # type: ignore
        except ImportError as exc:
            raise StorageError("boto3 is required when STORAGE_BACKEND=s3.") from exc
        self.bucket = bucket
        client_kwargs = {"region_name": region}
        if access_key and secret_key:
            client_kwargs["aws_access_key_id"] = access_key
            client_kwargs["aws_secret_access_key"] = secret_key
        self._client = boto3.client("s3", **client_kwargs)

    def save_bytes(self, key: str, data: bytes, content_type: str) -> None:
        self._client.put_object(
            Bucket=self.bucket,
            Key=key,
            Body=data,
            ContentType=content_type,
            ServerSideEncryption="AES256",
        )

    def read_bytes(self, key: str) -> bytes:
        resp = self._client.get_object(Bucket=self.bucket, Key=key)
        return resp["Body"].read()

    def open_stream(self, key: str) -> BinaryIO:
        return io.BytesIO(self.read_bytes(key))

    def exists(self, key: str) -> bool:
        try:
            self._client.head_object(Bucket=self.bucket, Key=key)
            return True
        except Exception:
            return False

    def delete(self, key: str) -> None:
        if not key:
            return
        try:
            self._client.delete_object(Bucket=self.bucket, Key=key)
        except Exception:
            pass

    def get_local_path(self, key: str) -> Path | None:
        return None


def get_storage() -> StorageBackend:
    """Return configured StorageBackend instance from Flask app extensions."""
    return current_app.extensions["storage"]
