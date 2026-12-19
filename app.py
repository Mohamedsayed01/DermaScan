"""DermaScan application factory, page routes, and security headers."""
import json
import logging

from flask import Flask, jsonify, render_template

from backend.db import close_db, init_db
from backend.routes.auth import auth_bp
from backend.routes.chat import chat_bp
from backend.routes.prediction import prediction_bp
from backend.routes.profile import profile_bp
from backend.services.chatbot import MessageLimiter
from backend.services.model_service import ModelService
from backend.utils.security import LoginLimiter, check_csrf, csrf_token, current_user, page_login_required
from config import Config

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("dermascan")

CONTENT_SECURITY_POLICY = (
    "default-src 'self'; "
    "script-src 'self'; "
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com; "
    "font-src 'self' https://fonts.gstatic.com https://cdnjs.cloudflare.com; "
    "img-src 'self' data: blob:; "
    "connect-src 'self'; "
    "object-src 'none'; "
    "base-uri 'self'; "
    "form-action 'self'; "
    "frame-ancestors 'none'"
)


def create_app(config_class=Config) -> Flask:
    app = Flask(
        __name__,
        template_folder="frontend/templates",
        static_folder="frontend/static",
    )
    app.config.from_object(config_class)

    if config_class.SECRET_KEY_IS_RANDOM:
        log.warning("SECRET_KEY is not set; using a random key. Sessions reset when the server restarts.")

    with open(config_class.CONDITIONS_PATH, encoding="utf-8") as fh:
        app.config["SITE_DATA"] = json.load(fh)
    app.config["CONDITIONS_BY_LABEL"] = {c["label"]: c for c in app.config["SITE_DATA"]["conditions"]}

    init_db(app.config["DATABASE_PATH"])
    app.teardown_appcontext(close_db)

    model_service = ModelService(
        model_path=config_class.MODEL_PATH,
        class_labels=config_class.CLASS_LABELS,
        image_size=config_class.IMAGE_SIZE,
        remote_url=config_class.INFERENCE_URL,
        remote_token=config_class.INFERENCE_TOKEN,
    )
    model_service.load()
    app.extensions["model_service"] = model_service
    app.extensions["login_limiter"] = LoginLimiter(
        app.config["LOGIN_MAX_ATTEMPTS"], app.config["LOGIN_WINDOW_SECONDS"]
    )

    app.before_request(check_csrf)
    app.context_processor(lambda: {"current_user": current_user(), "csrf_token": csrf_token})

    app.extensions["chat_limiter"] = MessageLimiter(
        app.config["CHAT_MAX_MESSAGES"], app.config["CHAT_WINDOW_SECONDS"]
    )

    app.register_blueprint(auth_bp)
    app.register_blueprint(profile_bp)
    app.register_blueprint(prediction_bp)
    app.register_blueprint(chat_bp)
    _register_pages(app)
    _register_security(app)
    return app


def _register_pages(app: Flask) -> None:
    def page(template: str, active: str):
        return render_template(
            template,
            active=active,
            site=app.config["SITE_DATA"],
            threshold=app.config["CONFIDENCE_THRESHOLD"],
            next="",
        )

    @app.get("/")
    def index():
        return page("index.html", "home")

    @app.get("/analyze")
    @page_login_required
    def analyze():
        return page("analyze.html", "analyze")

    @app.get("/how-it-works")
    def how_it_works():
        return page("how_it_works.html", "how")

    @app.get("/about")
    def about():
        return page("about.html", "about")


def _register_security(app: Flask) -> None:
    @app.after_request
    def add_security_headers(response):
        response.headers.setdefault("Content-Security-Policy", CONTENT_SECURITY_POLICY)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "no-referrer")
        response.headers.setdefault("Permissions-Policy", "camera=(self), microphone=(), geolocation=()")
        if response.mimetype == "application/json":
            response.headers.setdefault("Cache-Control", "no-store")  # account and history data must not be cached
        if app.config.get("HSTS_ENABLED"):
            response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        return response

    @app.errorhandler(413)
    def request_too_large(_error):
        limit = app.config["MAX_UPLOAD_MB"]
        return jsonify({
            "success": False,
            "error": {"code": "file_too_large", "message": f"File is larger than {limit} MB."},
        }), 413


app = create_app()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
