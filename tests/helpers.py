"""Shared test helpers. The model is never real here; tests use stubs only."""
import io
from pathlib import Path

from PIL import Image

from config import Config

DEFAULT_USER = {
    "full_name": "Ana Sample",
    "email": "ana@example.com",
    "password": "Secret123",
    "consent": True,
}


def make_config(tmp_path):
    class TestConfig(Config):
        TESTING = True
        MODEL_PATH = Path("/nonexistent/dermascan_model.pkl")  # model deliberately absent
        INFERENCE_URL = ""  # no remote model server in tests
        DATABASE_PATH = tmp_path / "test.db"
        SECRET_KEY = "test-secret-key"
        LOGIN_MAX_ATTEMPTS = 3
        SESSION_COOKIE_SECURE = False

    return TestConfig


def make_jpeg(size=(64, 64)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, (200, 150, 130)).save(buf, "JPEG")
    return buf.getvalue()


def make_png(size=(64, 64)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGBA", size, (200, 150, 130, 255)).save(buf, "PNG")
    return buf.getvalue()


def token_for(client) -> str:
    """Visit a page so the session has a CSRF token, then read it back."""
    client.get("/")
    with client.session_transaction() as session:
        return session["csrf_token"]


def post_json(client, url, payload=None, method="POST"):
    return client.open(
        url,
        method=method,
        json=payload if payload is not None else {},
        headers={"X-CSRF-Token": token_for(client)},
    )


def signup(client, **overrides):
    return post_json(client, "/api/auth/signup", {**DEFAULT_USER, **overrides})


def login(client, email=DEFAULT_USER["email"], password=DEFAULT_USER["password"]):
    return post_json(client, "/api/auth/login", {"email": email, "password": password})


def post_image(client, data: bytes, filename: str = "skin.jpg"):
    return client.post(
        "/predict",
        data={"image": (io.BytesIO(data), filename)},
        content_type="multipart/form-data",
        headers={"X-CSRF-Token": token_for(client)},
    )
