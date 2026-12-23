"""Image validation, EXIF orientation correction, and thumbnail generation via Pillow."""

from __future__ import annotations

import io
from dataclasses import dataclass

from PIL import Image, ImageOps, UnidentifiedImageError

ALLOWED_PILLOW_FORMATS: dict[str, tuple[str, str]] = {
    "JPEG": ("jpg", "image/jpeg"),
    "PNG": ("png", "image/png"),
    "WEBP": ("webp", "image/webp"),
}


class ImageValidationError(ValueError):
    """Raised when an uploaded file is not a valid allowed image."""


@dataclass(frozen=True)
class ValidatedImage:
    extension: str
    mime_type: str
    width: int
    height: int
    raw_bytes: bytes
    thumbnail_bytes: bytes


def validate_and_process_image(
    raw_bytes: bytes,
    filename: str,
    allowed_extensions: frozenset[str],
    max_file_size: int,
    thumbnail_max_size: tuple[int, int] = (480, 480),
) -> ValidatedImage:
    """Strictly validate image extension + real binary content and generate WEBP thumbnail."""
    if not raw_bytes:
        raise ImageValidationError("Uploaded file is empty.")
    if len(raw_bytes) > max_file_size:
        max_mb = max_file_size / (1024 * 1024)
        raise ImageValidationError(f"File exceeds the maximum allowed size of {max_mb:.0f} MB.")

    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in allowed_extensions:
        raise ImageValidationError("Unsupported file type. Allowed formats: JPG, JPEG, PNG, WEBP.")

    # Verify image signature & integrity
    try:
        with Image.open(io.BytesIO(raw_bytes)) as probe:
            probe.verify()
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError) as exc:
        raise ImageValidationError("File is corrupted or not a valid image.") from exc

    # Re-open to inspect format, dimensions, and build thumbnail
    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            fmt = (img.format or "").upper()
            if fmt not in ALLOWED_PILLOW_FORMATS:
                raise ImageValidationError(
                    "Invalid image format detected. Allowed formats: JPG, JPEG, PNG, WEBP."
                )
            canonical_ext, mime_type = ALLOWED_PILLOW_FORMATS[fmt]
            img = ImageOps.exif_transpose(img)
            width, height = img.size
            if width <= 0 or height <= 0:
                raise ImageValidationError("Image has invalid dimensions.")

            # Guard against extreme decompression bombs while supporting high-res photos
            if width * height > 100_000_000:
                raise ImageValidationError("Image resolution is too large (max 100 megapixels).")

            thumb = img.copy()
            if thumb.mode not in ("RGB", "RGBA"):
                thumb = thumb.convert("RGBA" if "A" in thumb.getbands() else "RGB")
            thumb.thumbnail(thumbnail_max_size, Image.Resampling.LANCZOS)

            thumb_buf = io.BytesIO()
            thumb.save(thumb_buf, format="WEBP", quality=82, method=4)
            thumbnail_bytes = thumb_buf.getvalue()
    except ImageValidationError:
        raise
    except Exception as exc:
        raise ImageValidationError("Unable to process uploaded image.") from exc

    return ValidatedImage(
        extension=canonical_ext,
        mime_type=mime_type,
        width=width,
        height=height,
        raw_bytes=raw_bytes,
        thumbnail_bytes=thumbnail_bytes,
    )


def process_avatar_image(
    raw_bytes: bytes,
    filename: str,
    max_file_size: int = 5 * 1024 * 1024,
    avatar_size: tuple[int, int] = (320, 320),
) -> tuple[bytes, str]:
    """Validate and center-crop a profile picture into a clean square WEBP."""
    if not raw_bytes:
        raise ImageValidationError("Uploaded avatar file is empty.")
    if len(raw_bytes) > max_file_size:
        raise ImageValidationError("Profile picture must be smaller than 5 MB.")

    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in {"jpg", "jpeg", "png", "webp"}:
        raise ImageValidationError("Avatar must be JPG, JPEG, PNG, or WEBP.")

    try:
        with Image.open(io.BytesIO(raw_bytes)) as probe:
            probe.verify()
        with Image.open(io.BytesIO(raw_bytes)) as img:
            if (img.format or "").upper() not in ALLOWED_PILLOW_FORMATS:
                raise ImageValidationError("Invalid image format for profile picture.")
            img = ImageOps.exif_transpose(img).convert("RGB")
            cropped = ImageOps.fit(img, avatar_size, method=Image.Resampling.LANCZOS)
            buf = io.BytesIO()
            cropped.save(buf, format="WEBP", quality=86)
            return buf.getvalue(), "image/webp"
    except ImageValidationError:
        raise
    except Exception as exc:
        raise ImageValidationError("Unable to process profile picture.") from exc
