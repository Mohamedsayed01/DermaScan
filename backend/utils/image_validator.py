"""Upload validation: size, real file signature, and a full image decode.

The file extension and the browser-sent MIME type are never trusted.
Images are decoded in memory and never written to disk.
"""
from io import BytesIO

from PIL import Image, UnidentifiedImageError

JPEG_SIGNATURE = b"\xff\xd8\xff"
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"


class ImageValidationError(Exception):
    def __init__(self, code: str, message: str, status: int):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status


def detect_format(data: bytes):
    """Return 'JPEG' or 'PNG' based on the file signature, else None."""
    if data.startswith(JPEG_SIGNATURE):
        return "JPEG"
    if data.startswith(PNG_SIGNATURE):
        return "PNG"
    return None


def validate_upload(upload, max_bytes: int):
    """Validate an uploaded FileStorage. Returns (decoded RGB image, size in bytes)."""
    if upload is None or upload.filename == "":
        raise ImageValidationError("missing_file", "Please choose an image to analyze.", 400)

    # Read one byte past the limit so oversize files are detected without loading more
    data = upload.read(max_bytes + 1)
    if not data:
        raise ImageValidationError("empty_file", "The selected file is empty.", 400)
    if len(data) > max_bytes:
        raise ImageValidationError(
            "file_too_large",
            f"File is larger than {max_bytes // (1024 * 1024)} MB.",
            413,
        )

    declared = detect_format(data)
    if declared is None:
        raise ImageValidationError("unsupported_type", "Only JPEG and PNG images are accepted.", 415)

    try:
        with Image.open(BytesIO(data)) as probe:
            probe.verify()
        with Image.open(BytesIO(data)) as img:
            if img.format != declared:
                raise ImageValidationError("unsupported_type", "Only JPEG and PNG images are accepted.", 415)
            img.load()
            # Converting to RGB from decoded pixels also drops EXIF/GPS metadata
            return img.convert("RGB"), len(data)
    except ImageValidationError:
        raise
    except Image.DecompressionBombError as exc:
        raise ImageValidationError("image_too_large", "The image dimensions are too large to process.", 422) from exc
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError) as exc:
        raise ImageValidationError(
            "invalid_image", "We could not read this image. Please upload a valid JPEG or PNG.", 422
        ) from exc
