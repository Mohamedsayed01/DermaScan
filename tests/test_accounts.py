"""Accounts, sessions, profile, history and access control tests."""
from backend.db import connect
from backend.services import history
from tests.helpers import DEFAULT_USER, login, make_jpeg, post_image, post_json, signup, token_for


def _db(app):
    return connect(app.config["DATABASE_PATH"])


def _user_id(app, email=DEFAULT_USER["email"]):
    db = _db(app)
    try:
        return db.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()["id"]
    finally:
        db.close()


# ---------- Sign up ----------

def test_signup_creates_account_and_signs_in(client):
    response = signup(client)
    assert response.status_code == 201
    body = response.get_json()
    assert body["user"]["email"] == DEFAULT_USER["email"]
    assert "password" not in str(body).lower()
    assert "password_hash" not in body["user"]
    assert body["csrf_token"]
    assert client.get("/api/me").status_code == 200


def test_signup_email_is_case_insensitive_and_unique(client):
    assert signup(client).status_code == 201
    post_json(client, "/api/auth/logout")  # session cleared on next request
    response = post_json(client, "/api/auth/signup", {**DEFAULT_USER, "email": "ANA@Example.com"})
    assert response.status_code == 409
    assert response.get_json()["error"]["code"] == "email_taken"


def test_signup_rejects_invalid_email(client):
    response = signup(client, email="not-an-email")
    assert response.status_code == 400
    assert response.get_json()["error"]["code"] == "validation_error"


def test_signup_rejects_weak_passwords(client):
    assert signup(client, password="short1").status_code == 400  # under 8 characters
    assert signup(client, password="lettersonly").status_code == 400  # no digit
    assert signup(client, password="12345678").status_code == 400  # no letter


def test_signup_requires_screening_consent(client):
    response = signup(client, consent=False)
    assert response.status_code == 400
    assert response.get_json()["error"]["code"] == "consent_required"


def test_signup_rejects_non_json_body(client):
    response = client.post("/api/auth/signup", data="plain", headers={"X-CSRF-Token": token_for(client)})
    assert response.status_code == 400


# ---------- Log in and log out ----------

def test_login_with_correct_password(client):
    signup(client)
    post_json(client, "/api/auth/logout")
    assert login(client).status_code == 200
    assert client.get("/api/me").status_code == 200


def test_wrong_password_and_unknown_email_give_same_message(client):
    signup(client)
    post_json(client, "/api/auth/logout")
    wrong = login(client, password="Wrong12345")
    unknown = login(client, email="nobody@example.com")
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.get_json()["error"]["message"] == unknown.get_json()["error"]["message"]


def test_login_is_rate_limited(client):
    signup(client)
    post_json(client, "/api/auth/logout")
    for _ in range(3):  # LOGIN_MAX_ATTEMPTS in tests
        assert login(client, password="Wrong12345").status_code == 401
    blocked = login(client)  # correct password is still blocked during the window
    assert blocked.status_code == 429
    assert blocked.get_json()["error"]["code"] == "too_many_attempts"


def test_logout_ends_session(signed_in):
    assert signed_in.get("/api/me").status_code == 200
    post_json(signed_in, "/api/auth/logout")
    assert signed_in.get("/api/me").status_code == 401


# ---------- Access control ----------

def test_analyze_page_redirects_guests_to_login(client):
    response = client.get("/analyze")
    assert response.status_code == 302
    assert "/login" in response.headers["Location"]
    assert "next=/analyze" in response.headers["Location"]


def test_profile_page_redirects_guests_to_login(client):
    response = client.get("/profile")
    assert response.status_code == 302
    assert "/login" in response.headers["Location"]


def test_analyze_page_is_available_when_signed_in(signed_in):
    assert signed_in.get("/analyze").status_code == 200
    assert signed_in.get("/profile").status_code == 200


def test_login_page_redirects_signed_in_users_to_profile(signed_in):
    response = signed_in.get("/login")
    assert response.status_code == 302
    assert response.headers["Location"].endswith("/profile")


def test_api_rejects_guests(client):
    assert client.get("/api/me").status_code == 401
    assert client.get("/api/history").status_code == 401


def test_state_changing_requests_need_csrf_token(client):
    response = client.post("/api/auth/login", json={"email": "a@b.co", "password": "x"})
    assert response.status_code == 403
    assert response.get_json()["error"]["code"] == "csrf_failed"


def test_wrong_csrf_token_is_rejected(client):
    token_for(client)
    response = client.post("/api/auth/login", json={"email": "a@b.co", "password": "x"},
                           headers={"X-CSRF-Token": "not-the-token"})
    assert response.status_code == 403


def test_account_responses_are_not_cached(signed_in):
    assert signed_in.get("/api/me").headers["Cache-Control"] == "no-store"


# ---------- Profile ----------

def test_profile_returns_account_and_summary(signed_in):
    body = signed_in.get("/api/me").get_json()
    assert body["user"]["full_name"] == DEFAULT_USER["full_name"]
    assert body["user"]["email"] == DEFAULT_USER["email"]
    assert body["summary"]["total"] == 0


def test_update_name(signed_in):
    response = post_json(signed_in, "/api/me", {"full_name": "  Ana   Maria  "}, method="PATCH")
    assert response.status_code == 200
    assert response.get_json()["user"]["full_name"] == "Ana Maria"


def test_change_password_requires_current_password(signed_in):
    response = post_json(signed_in, "/api/me/password",
                         {"current_password": "Wrong12345", "new_password": "NewSecret99"})
    assert response.status_code == 400
    assert response.get_json()["error"]["code"] == "wrong_password"


def test_change_password_then_login_with_new_one(client):
    signup(client)
    response = post_json(client, "/api/me/password",
                         {"current_password": DEFAULT_USER["password"], "new_password": "NewSecret99"})
    assert response.status_code == 200
    post_json(client, "/api/auth/logout")
    assert login(client, password=DEFAULT_USER["password"]).status_code == 401
    assert login(client, password="NewSecret99").status_code == 200


def test_new_password_must_differ(signed_in):
    response = post_json(signed_in, "/api/me/password",
                         {"current_password": DEFAULT_USER["password"], "new_password": DEFAULT_USER["password"]})
    assert response.status_code == 400


# ---------- History ----------

def test_successful_analysis_is_saved_to_history(signed_in, ready_model):
    ready_model("Psoriasis", 0.88)
    assert post_image(signed_in, make_jpeg(size=(120, 90))).status_code == 200

    page = signed_in.get("/api/history").get_json()
    assert page["total"] == 1
    item = page["items"][0]
    assert item["prediction"] == "Psoriasis"
    assert item["confidence"] == 0.88
    assert item["low_confidence"] is False
    assert item["image"]["width"] == 120 and item["image"]["height"] == 90
    assert "data" not in item and "image_bytes" not in item  # no image content is stored


def test_uncertain_analysis_is_saved_as_uncertain(signed_in, ready_model):
    ready_model("Acne", 0.35)
    post_image(signed_in, make_jpeg())
    item = signed_in.get("/api/history").get_json()["items"][0]
    assert item["low_confidence"] is True
    assert item["prediction"] is None


def test_history_is_private_to_each_user(app, client, ready_model):
    signup(client)
    ready_model("Eczema", 0.9)
    post_image(client, make_jpeg())
    owner_item = client.get("/api/history").get_json()["items"][0]["id"]
    post_json(client, "/api/auth/logout")

    signup(client, email="bo@example.com", full_name="Bo Other")
    assert client.get("/api/history").get_json()["total"] == 0
    assert post_json(client, f"/api/history/{owner_item}", method="DELETE").status_code == 404


def test_history_pagination(app, signed_in):
    user_id = _user_id(app)
    db = _db(app)
    body = {"prediction": "Acne", "confidence": 0.9, "low_confidence": False}
    for _ in range(12):
        history.record(db, user_id, body, threshold=0.6, width=10, height=10, file_size=100)
    db.close()

    first = signed_in.get("/api/history?page=1&per_page=10").get_json()
    second = signed_in.get("/api/history?page=2&per_page=10").get_json()
    assert first["total"] == 12 and first["pages"] == 2
    assert len(first["items"]) == 10 and len(second["items"]) == 2


def test_delete_one_history_item(app, signed_in):
    user_id = _user_id(app)
    db = _db(app)
    history.record(db, user_id, {"prediction": "Acne", "confidence": 0.9, "low_confidence": False},
                   threshold=0.6, width=1, height=1, file_size=1)
    db.close()
    item_id = signed_in.get("/api/history").get_json()["items"][0]["id"]
    assert post_json(signed_in, f"/api/history/{item_id}", method="DELETE").status_code == 200
    assert signed_in.get("/api/history").get_json()["total"] == 0


def test_clear_history(app, signed_in):
    user_id = _user_id(app)
    db = _db(app)
    for _ in range(3):
        history.record(db, user_id, {"prediction": "Acne", "confidence": 0.9, "low_confidence": False},
                       threshold=0.6, width=1, height=1, file_size=1)
    db.close()
    response = post_json(signed_in, "/api/history", method="DELETE")
    assert response.get_json()["deleted"] == 3
    assert signed_in.get("/api/history").get_json()["total"] == 0


def test_summary_counts(app, signed_in):
    user_id = _user_id(app)
    db = _db(app)
    history.record(db, user_id, {"prediction": "Acne", "confidence": 0.9, "low_confidence": False},
                   threshold=0.6, width=1, height=1, file_size=1)
    history.record(db, user_id, {"prediction": "Acne", "confidence": 0.7, "low_confidence": False},
                   threshold=0.6, width=1, height=1, file_size=1)
    history.record(db, user_id, {"prediction": None, "confidence": 0.3, "low_confidence": True},
                   threshold=0.6, width=1, height=1, file_size=1)
    db.close()
    summary = signed_in.get("/api/me").get_json()["summary"]
    assert summary["total"] == 3
    assert summary["confident"] == 2
    assert summary["low_confidence"] == 1
    assert summary["top_condition"] == "Acne"
    assert summary["average_confidence"] == 0.8


# ---------- Account deletion ----------

def test_delete_account_requires_password(signed_in):
    response = post_json(signed_in, "/api/me", {"password": "Wrong12345"}, method="DELETE")
    assert response.status_code == 400
    assert signed_in.get("/api/me").status_code == 200


def test_delete_account_removes_user_and_history(app, signed_in):
    user_id = _user_id(app)
    db = _db(app)
    history.record(db, user_id, {"prediction": "Acne", "confidence": 0.9, "low_confidence": False},
                   threshold=0.6, width=1, height=1, file_size=1)
    db.close()

    response = post_json(signed_in, "/api/me", {"password": DEFAULT_USER["password"]}, method="DELETE")
    assert response.status_code == 200
    assert signed_in.get("/api/me").status_code == 401

    db = _db(app)
    remaining = db.execute("SELECT COUNT(*) FROM predictions WHERE user_id = ?", (user_id,)).fetchone()[0]
    db.close()
    assert remaining == 0
