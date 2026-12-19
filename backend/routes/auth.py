"""Account pages and API: sign up, log in, log out."""
from flask import Blueprint, current_app, jsonify, redirect, render_template, request, url_for

from backend.db import get_db
from backend.services import users
from backend.utils.security import (
    FieldError,
    current_user,
    error_response,
    json_body,
    login_user,
    logout_user,
    safe_next,
    validate_email,
    validate_name,
    validate_password,
    MAX_PASSWORD_CHARS,
)

auth_bp = Blueprint("auth", __name__)


def _page(template: str, active: str, **extra):
    return render_template(
        template,
        active=active,
        site=current_app.config["SITE_DATA"],
        next=extra.pop("next", ""),
        **extra,
    )


# ---------- Pages ----------

@auth_bp.get("/signup")
def signup_page():
    if current_user() is not None:
        return redirect(url_for("profile.profile_page"))
    return _page("signup.html", "signup", next=safe_next(request.args.get("next")) or "")


@auth_bp.get("/login")
def login_page():
    if current_user() is not None:
        return redirect(url_for("profile.profile_page"))
    return _page("login.html", "login", next=safe_next(request.args.get("next")) or "")


# ---------- API ----------

@auth_bp.post("/api/auth/signup")
def signup_api():
    data = json_body()
    if data is None:
        return error_response("invalid_request", "Send the form data as JSON.", 400)

    try:
        full_name = validate_name(data.get("full_name"))
        email = validate_email(data.get("email"))
        password = validate_password(data.get("password"), current_app.config["PASSWORD_MIN_LENGTH"])
    except FieldError as exc:
        return error_response("validation_error", exc.message, 400)

    if data.get("consent") is not True:
        return error_response(
            "consent_required",
            "Please confirm that you understand DermaScan is a screening tool, not a diagnosis.",
            400,
        )

    db = get_db()
    try:
        user_id = users.create_user(db, full_name, email, password)
    except users.UserError as exc:
        return error_response(exc.code, exc.message, exc.status)

    users.mark_login(db, user_id)
    token = login_user(user_id)
    user = users.find_by_id(db, user_id)
    return jsonify({"success": True, "user": users.public_user(user), "csrf_token": token}), 201


@auth_bp.post("/api/auth/login")
def login_api():
    data = json_body()
    if data is None:
        return error_response("invalid_request", "Send the form data as JSON.", 400)

    email = (data.get("email") or "").strip().lower()[:254]
    password = data.get("password") or ""
    limiter = current_app.extensions["login_limiter"]
    key = f"{request.remote_addr}|{email}"

    if limiter.is_blocked(key):
        minutes = current_app.config["LOGIN_WINDOW_SECONDS"] // 60
        return error_response(
            "too_many_attempts",
            f"Too many failed attempts. Please wait {minutes} minutes and try again.",
            429,
        )

    if len(password) > MAX_PASSWORD_CHARS:
        limiter.record_failure(key)
        return error_response("invalid_credentials", "Incorrect email or password.", 401)

    db = get_db()
    user = users.authenticate(db, email, password)
    if user is None:
        limiter.record_failure(key)
        return error_response("invalid_credentials", "Incorrect email or password.", 401)

    limiter.reset(key)
    users.mark_login(db, user["id"])
    token = login_user(user["id"])
    return jsonify({"success": True, "user": users.public_user(user), "csrf_token": token}), 200


@auth_bp.post("/api/auth/logout")
def logout_api():
    logout_user()
    return jsonify({"success": True}), 200
