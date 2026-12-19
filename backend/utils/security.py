"""Authentication helpers: sessions, CSRF protection, login rate limiting, and input checks."""
import re
import secrets
import threading
import time
from collections import defaultdict, deque
from functools import wraps

from flask import g, jsonify, redirect, request, session, url_for

from backend.db import get_db
from backend.services import users

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}
MAX_PASSWORD_CHARS = 128


class FieldError(Exception):
    """A user-facing validation problem with one field."""

    def __init__(self, message: str):
        super().__init__(message)
        self.message = message


def error_response(code: str, message: str, status: int):
    return jsonify({"success": False, "error": {"code": code, "message": message}}), status


def json_body():
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else None


# ---------- Input validation ----------

def validate_name(value) -> str:
    name = " ".join((value or "").split())
    if not 2 <= len(name) <= 80:
        raise FieldError("Full name must be between 2 and 80 characters.")
    return name


def validate_email(value) -> str:
    email = (value or "").strip().lower()
    if len(email) > 254 or not EMAIL_RE.match(email):
        raise FieldError("Enter a valid email address.")
    return email


def validate_password(value, min_length: int) -> str:
    password = value or ""
    if len(password) < min_length:
        raise FieldError(f"Password must be at least {min_length} characters.")
    if len(password) > MAX_PASSWORD_CHARS:
        raise FieldError(f"Password must be at most {MAX_PASSWORD_CHARS} characters.")
    if not re.search(r"[A-Za-z]", password) or not re.search(r"\d", password):
        raise FieldError("Password must include at least one letter and one number.")
    return password


def safe_next(target):
    """Allow only same-site relative paths after login, to prevent open redirects."""
    if target and target.startswith("/") and not target.startswith("//") and "\\" not in target:
        return target
    return None


# ---------- CSRF ----------

def csrf_token() -> str:
    token = session.get("csrf_token")
    if not token:
        token = secrets.token_urlsafe(32)
        session["csrf_token"] = token
    return token


def rotate_csrf_token() -> str:
    session["csrf_token"] = secrets.token_urlsafe(32)
    return session["csrf_token"]


def check_csrf():
    """before_request hook: state-changing requests must send the session's CSRF token."""
    path = request.path
    if request.method not in UNSAFE_METHODS or not (path == "/predict" or path.startswith("/api/")):
        return None
    expected = session.get("csrf_token", "")
    sent = request.headers.get("X-CSRF-Token", "")
    if expected and sent and secrets.compare_digest(sent.encode(), expected.encode()):
        return None
    return error_response("csrf_failed", "Your session has expired. Please refresh the page and try again.", 403)


# ---------- Sessions ----------

def current_user():
    if "current_user" not in g:
        user_id = session.get("user_id")
        g.current_user = users.find_by_id(get_db(), user_id) if user_id else None
    return g.current_user


def login_user(user_id: int) -> str:
    """Start a fresh session (prevents session fixation). Returns the new CSRF token."""
    session.clear()
    session.permanent = True
    session["user_id"] = user_id
    return rotate_csrf_token()


def logout_user() -> None:
    session.clear()


def api_login_required(view):
    @wraps(view)
    def wrapper(*args, **kwargs):
        if current_user() is None:
            return error_response("auth_required", "Please sign in to continue.", 401)
        return view(*args, **kwargs)

    return wrapper


def page_login_required(view):
    @wraps(view)
    def wrapper(*args, **kwargs):
        if current_user() is None:
            return redirect(url_for("auth.login_page", next=request.path))
        return view(*args, **kwargs)

    return wrapper


# ---------- Login rate limiting (per process; use a shared store if you run several workers) ----------

class LoginLimiter:
    def __init__(self, max_attempts: int, window_seconds: int):
        self.max_attempts = max_attempts
        self.window_seconds = window_seconds
        self._failures = defaultdict(deque)
        self._lock = threading.Lock()

    def _prune(self, failures: deque, now: float) -> None:
        while failures and now - failures[0] > self.window_seconds:
            failures.popleft()

    def is_blocked(self, key: str) -> bool:
        now = time.monotonic()
        with self._lock:
            failures = self._failures.get(key)
            if not failures:
                return False
            self._prune(failures, now)
            return len(failures) >= self.max_attempts

    def record_failure(self, key: str) -> None:
        with self._lock:
            self._failures[key].append(time.monotonic())

    def reset(self, key: str) -> None:
        with self._lock:
            self._failures.pop(key, None)
