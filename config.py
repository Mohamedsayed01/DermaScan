"""Central configuration. Values can be overridden with environment variables."""
import os
import secrets
from datetime import timedelta
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent


def _load_dotenv(path: Path) -> None:
    """Read KEY=VALUE lines from a local .env file. Real environment variables win. Never committed."""
    if not path.is_file():
        return
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key, value = key.strip(), value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


_load_dotenv(BASE_DIR / ".env")


class Config:
    # Sessions and CSRF. Set SECRET_KEY in production; a random key resets sessions on restart.
    SECRET_KEY_IS_RANDOM = "SECRET_KEY" not in os.environ
    SECRET_KEY = os.environ.get("SECRET_KEY") or secrets.token_hex(32)
    SESSION_COOKIE_NAME = "dermascan_session"
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = "Lax"
    SESSION_COOKIE_SECURE = os.environ.get("HSTS_ENABLED", "0") == "1"  # cookies over HTTPS only in production
    PERMANENT_SESSION_LIFETIME = timedelta(hours=12)

    # Accounts and history (SQLite, stored in a local file)
    DATABASE_PATH = Path(os.environ.get("DATABASE_PATH", BASE_DIR / "instance" / "dermascan.db"))
    PASSWORD_MIN_LENGTH = 8
    LOGIN_MAX_ATTEMPTS = 5
    LOGIN_WINDOW_SECONDS = 15 * 60

    # Upload limits (backend is the authority; the browser check is only for UX)
    MAX_UPLOAD_MB = int(os.environ.get("MAX_UPLOAD_MB", "5"))
    MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024
    # Small allowance for multipart overhead; the exact 5 MB check happens in the validator
    MAX_CONTENT_LENGTH = MAX_UPLOAD_BYTES + 64 * 1024

    # Model integration
    # DermaCheck bundle (dermacheck_bundle.pkl or .pt, saved by torch). See model_service.py
    MODEL_PATH = Path(os.environ.get("MODEL_PATH", BASE_DIR / "model" / "dermacheck_bundle.pkl"))
    # Optional: run the model on another machine (inference_server.py). Leave empty to run it locally.
    INFERENCE_URL = os.environ.get("INFERENCE_URL", "")  # set to the model Space URL; empty means analysis is unavailable
    INFERENCE_TOKEN = os.environ.get("INFERENCE_TOKEN", "")
    # Must match the output order of the trained model
    CLASS_LABELS = ["Acne", "Eczema", "Psoriasis"]
    IMAGE_SIZE = 224

    # Predictions below this top-class confidence are shown as "uncertain"
    CONFIDENCE_THRESHOLD = float(os.environ.get("CONFIDENCE_THRESHOLD", "0.60"))

    # Static content: descriptions, recommendations, disclaimer
    CONDITIONS_PATH = BASE_DIR / "backend" / "data" / "conditions.json"

    # Production only: enable HSTS when the site is served over HTTPS
    HSTS_ENABLED = os.environ.get("HSTS_ENABLED", "0") == "1"

    # AI assistant (Google Gemini). The key stays on the server and is never sent to the browser.
    GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
    GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.1-flash-lite")
    CHAT_MAX_CHARS = 1000
    CHAT_MAX_MESSAGES = 20          # per client address...
    CHAT_WINDOW_SECONDS = 10 * 60   # ...in this window
