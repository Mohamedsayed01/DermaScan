"""Assistant API: POST /api/chat. Signed-in users only, rate-limited, and CSRF-protected."""
from flask import Blueprint, current_app, jsonify, request

from backend.services import chatbot
from backend.utils.security import api_login_required, error_response, json_body

chat_bp = Blueprint("chat", __name__)


@chat_bp.post("/api/chat")
@api_login_required
def chat():
    config = current_app.config
    if not config["GEMINI_API_KEY"]:
        return error_response("chat_not_configured", "The assistant is not configured yet.", 503)

    data = json_body()
    if data is None:
        return error_response("invalid_request", "Send the message as JSON.", 400)

    message = data.get("message")
    if not isinstance(message, str) or not message.strip():
        return error_response("empty_message", "Please type a question.", 400)
    message = message.strip()
    if len(message) > config["CHAT_MAX_CHARS"]:
        return error_response(
            "message_too_long",
            f"Please keep your message under {config['CHAT_MAX_CHARS']} characters.",
            400,
        )

    limiter = current_app.extensions["chat_limiter"]
    if not limiter.allow(request.remote_addr or "unknown"):
        return error_response(
            "rate_limited",
            "You are sending messages too quickly. Please wait a few minutes and try again.",
            429,
        )

    history = chatbot.clean_history(data.get("history"))
    try:
        reply = chatbot.ask(config["GEMINI_API_KEY"], config["GEMINI_MODEL"], message, history)
    except chatbot.ChatError as exc:
        return error_response("chat_failed", exc.message, exc.status)
    return jsonify({"success": True, "reply": reply}), 200
