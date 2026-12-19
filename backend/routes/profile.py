"""Profile page and API: account details, password, history, and account deletion."""
from flask import Blueprint, current_app, jsonify, render_template, request

from backend.db import get_db
from backend.services import history, users
from backend.utils.security import (
    FieldError,
    api_login_required,
    current_user,
    error_response,
    json_body,
    logout_user,
    page_login_required,
    validate_name,
    validate_password,
)

profile_bp = Blueprint("profile", __name__)


@profile_bp.get("/profile")
@page_login_required
def profile_page():
    return render_template(
        "profile.html",
        active="profile",
        site=current_app.config["SITE_DATA"],
        next="",
    )


@profile_bp.get("/api/me")
@api_login_required
def get_me():
    user = current_user()
    return jsonify({
        "success": True,
        "user": users.public_user(user),
        "summary": history.summary(get_db(), user["id"]),
    }), 200


@profile_bp.patch("/api/me")
@api_login_required
def update_me():
    data = json_body()
    if data is None:
        return error_response("invalid_request", "Send the form data as JSON.", 400)
    try:
        name = validate_name(data.get("full_name"))
    except FieldError as exc:
        return error_response("validation_error", exc.message, 400)

    db = get_db()
    user_id = current_user()["id"]
    users.update_name(db, user_id, name)
    return jsonify({"success": True, "user": users.public_user(users.find_by_id(db, user_id))}), 200


@profile_bp.post("/api/me/password")
@api_login_required
def change_password():
    data = json_body()
    if data is None:
        return error_response("invalid_request", "Send the form data as JSON.", 400)

    current = data.get("current_password") or ""
    new = data.get("new_password") or ""
    try:
        validate_password(new, current_app.config["PASSWORD_MIN_LENGTH"])
    except FieldError as exc:
        return error_response("validation_error", exc.message, 400)
    if current == new:
        return error_response("validation_error", "The new password must be different from the current one.", 400)

    try:
        users.change_password(get_db(), current_user()["id"], current, new)
    except users.UserError as exc:
        return error_response(exc.code, exc.message, exc.status)
    return jsonify({"success": True}), 200


@profile_bp.delete("/api/me")
@api_login_required
def delete_me():
    data = json_body()
    if data is None:
        return error_response("invalid_request", "Send the form data as JSON.", 400)
    try:
        users.delete_account(get_db(), current_user()["id"], data.get("password") or "")
    except users.UserError as exc:
        return error_response(exc.code, exc.message, exc.status)
    logout_user()
    return jsonify({"success": True}), 200


@profile_bp.get("/api/history")
@api_login_required
def list_history():
    page = request.args.get("page", default=1, type=int)
    per_page = min(max(request.args.get("per_page", default=10, type=int), 1), 50)
    result = history.list_page(get_db(), current_user()["id"], page, per_page)
    return jsonify({"success": True, **result}), 200


@profile_bp.delete("/api/history/<int:item_id>")
@api_login_required
def delete_history_item(item_id: int):
    if not history.delete_one(get_db(), current_user()["id"], item_id):
        return error_response("not_found", "This record was not found.", 404)
    return jsonify({"success": True}), 200


@profile_bp.delete("/api/history")
@api_login_required
def clear_history():
    deleted = history.clear(get_db(), current_user()["id"])
    return jsonify({"success": True, "deleted": deleted}), 200
