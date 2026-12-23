"""LuminaVault Flask application entry point."""

from __future__ import annotations

import logging
from pathlib import Path

from flask import Blueprint, Flask, Response, jsonify, redirect, request, send_from_directory, url_for
from werkzeug.exceptions import HTTPException, RequestEntityTooLarge

from backend.config import Config, FRONTEND_DIR
from backend.models import User, get_session, init_db, remove_session
from backend.routes.auth import auth_bp
from backend.routes.dashboard import dashboard_bp
from backend.routes.folders import folders_bp
from backend.routes.photos import photos_bp
from backend.routes.profile import profile_bp
from backend.routes.shares import shares_bp
from backend.security import get_current_user, hash_password, login_required_page
from backend.storage import LocalStorageBackend, S3StorageBackend

PAGES_DIR = FRONTEND_DIR / "pages"
ASSETS_DIR = FRONTEND_DIR / "assets"

pages_bp = Blueprint("pages", __name__)


@pages_bp.get("/")
def index():
    if get_current_user() is not None:
        return redirect(url_for("pages.dashboard_page"))
    return send_from_directory(PAGES_DIR, "index.html")


@pages_bp.get("/robots.txt")
def robots_txt():
    return Response("User-agent: *\nAllow: /\nDisallow: /api/\n", mimetype="text/plain")


@pages_bp.get("/favicon.ico")
def favicon_ico():
    return Response(status=204)


@pages_bp.get("/login")
def login_page():
    if get_current_user() is not None:
        return redirect(url_for("pages.dashboard_page"))
    return send_from_directory(PAGES_DIR, "login.html")


@pages_bp.get("/register")
def register_page():
    if get_current_user() is not None:
        return redirect(url_for("pages.dashboard_page"))
    return send_from_directory(PAGES_DIR, "register.html")


@pages_bp.get("/dashboard")
@login_required_page
def dashboard_page():
    return send_from_directory(PAGES_DIR, "dashboard.html")


@pages_bp.get("/folders")
@login_required_page
def folders_page():
    return send_from_directory(PAGES_DIR, "folders.html")


@pages_bp.get("/gallery")
@login_required_page
def gallery_page():
    return send_from_directory(PAGES_DIR, "gallery.html")


@pages_bp.get("/upload")
@login_required_page
def upload_page():
    return send_from_directory(PAGES_DIR, "upload.html")


@pages_bp.get("/profile")
@login_required_page
def profile_page():
    return send_from_directory(PAGES_DIR, "profile.html")


@pages_bp.get("/settings")
@login_required_page
def settings_page():
    return send_from_directory(PAGES_DIR, "settings.html")


@pages_bp.get("/shares")
@login_required_page
def shares_page():
    return send_from_directory(PAGES_DIR, "shares.html")


@pages_bp.get("/share/<string:token>")
def public_share_page(token: str):
    """Public read-only view for recipients of a valid share link."""
    return send_from_directory(PAGES_DIR, "share.html")


@pages_bp.get("/assets/<path:filename>")
def serve_asset(filename: str):
    """Serve frontend CSS/JS assets only. User photos are NEVER stored here."""
    return send_from_directory(ASSETS_DIR, filename)


def _seed_env_admin(app: Flask) -> None:
    """Optionally create a single initial empty account if configured in .env."""
    username = app.config.get("DEFAULT_ADMIN_USERNAME", "")
    password = app.config.get("DEFAULT_ADMIN_PASSWORD", "")
    if not username or not password:
        return
    with app.app_context():
        db = get_session()
        try:
            exists = db.query(User.user_id).filter(User.username == username).first()
            if exists is None:
                user = User(
                    full_name=app.config.get("DEFAULT_ADMIN_FULL_NAME", "Workspace Admin"),
                    username=username,
                    password_hash=hash_password(password, rounds=app.config["BCRYPT_ROUNDS"]),
                    email=app.config.get("DEFAULT_ADMIN_EMAIL", "admin@luminavault.local"),
                    phone_number="",
                    address="",
                    storage_quota_bytes=app.config["DEFAULT_STORAGE_QUOTA_BYTES"],
                )
                db.add(user)
                db.commit()
                app.logger.info("Initialized starter admin account: %s", username)
        finally:
            remove_session()


def create_app(config_class: type[Config] = Config) -> Flask:
    app = Flask(__name__, static_folder=None)
    app.config.from_object(config_class)

    # Logging
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )

    # Database initialization
    init_db(app.config["SQLALCHEMY_DATABASE_URI"])

    # Storage backend initialization
    if app.config["STORAGE_BACKEND"] == "s3":
        storage = S3StorageBackend(
            bucket=app.config["AWS_S3_BUCKET"],
            region=app.config["AWS_REGION"],
            access_key=app.config["AWS_ACCESS_KEY_ID"],
            secret_key=app.config["AWS_SECRET_ACCESS_KEY"],
        )
    else:
        storage = LocalStorageBackend(Path(app.config["STORAGE_ROOT"]))
    app.extensions["storage"] = storage

    # Blueprints
    app.register_blueprint(pages_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(profile_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(folders_bp)
    app.register_blueprint(photos_bp)
    app.register_blueprint(shares_bp)

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok", "app": app.config["APP_NAME"]})

    # Clean up request-scoped SQLAlchemy session
    @app.teardown_appcontext
    def _shutdown_session(_exception=None):
        remove_session()

    # Security headers
    @app.after_request
    def _add_security_headers(response):
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault(
            "Permissions-Policy", "geolocation=(), microphone=(), camera=()"
        )
        response.headers.setdefault(
            "Content-Security-Policy",
            "default-src 'self'; "
            "img-src 'self' data: blob:; "
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
            "font-src 'self' https://fonts.gstatic.com data:; "
            "script-src 'self'; "
            "connect-src 'self'; "
            "frame-ancestors 'none';",
        )
        return response

    # Error handlers
    @app.errorhandler(RequestEntityTooLarge)
    def _handle_too_large(_err):
        max_mb = app.config["MAX_CONTENT_LENGTH"] // (1024 * 1024)
        return jsonify({"error": f"Upload request exceeds maximum batch size of {max_mb} MB."}), 413

    @app.errorhandler(HTTPException)
    def _handle_http_exception(err: HTTPException):
        if request.path.startswith("/api/"):
            return jsonify({"error": err.description or err.name}), err.code
        if err.code == 404:
            if get_current_user() is not None:
                return redirect(url_for("pages.dashboard_page"))
            return redirect(url_for("pages.login_page"))
        return err

    @app.errorhandler(Exception)
    def _handle_unexpected(err: Exception):
        app.logger.exception("Unhandled exception: %s", err)
        if request.path.startswith("/api/"):
            return jsonify({"error": "An unexpected server error occurred."}), 500
        return "An unexpected server error occurred.", 500

    _seed_env_admin(app)
    return app


app = create_app()


if __name__ == "__main__":
    import os

    host = os.getenv("HOST", "127.0.0.1")
    port = int(os.getenv("PORT", "5000"))
    print(f"\n  LuminaVault running at http://{host}:{port}\n")
    app.run(host=host, port=port, debug=Config.DEBUG)
