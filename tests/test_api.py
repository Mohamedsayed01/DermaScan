"""Prediction API and image validation tests. Run with: pytest -q"""
import pytest

from tests.helpers import make_jpeg, make_png, post_image, token_for


# ---------- Pages ----------

@pytest.mark.parametrize("path", ["/", "/about", "/how-it-works", "/login", "/signup"])
def test_public_pages_render(client, path):
    response = client.get(path)
    assert response.status_code == 200
    assert b"DermaScan" in response.data
    assert "frame-ancestors 'none'" in response.headers["Content-Security-Policy"]
    assert response.headers["X-Content-Type-Options"] == "nosniff"


# ---------- Health ----------

def test_health_reports_model_not_ready(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.get_json() == {"status": "ok", "model_ready": False}


# ---------- Sign-in requirement for prediction ----------

def test_predict_requires_sign_in(client):
    response = post_image(client, make_jpeg())
    assert response.status_code == 401
    assert response.get_json()["error"]["code"] == "auth_required"


def test_predict_returns_503_when_model_not_connected(signed_in):
    response = post_image(signed_in, make_jpeg())
    assert response.status_code == 503
    assert response.get_json()["error"]["code"] == "model_not_ready"


# ---------- Validation (signed in) ----------

def test_missing_image_field_returns_400(signed_in):
    response = signed_in.post("/predict", data={}, content_type="multipart/form-data",
                              headers={"X-CSRF-Token": token_for(signed_in)})
    assert response.status_code == 400
    assert response.get_json()["error"]["code"] == "missing_file"


def test_empty_file_returns_400(signed_in):
    response = post_image(signed_in, b"")
    assert response.status_code == 400
    assert response.get_json()["error"]["code"] == "empty_file"


def test_executable_renamed_to_jpg_is_rejected(signed_in):
    fake = b"MZ\x90\x00" + b"\x00" * 200
    response = post_image(signed_in, fake, filename="photo.jpg")
    assert response.status_code == 415
    assert response.get_json()["error"]["code"] == "unsupported_type"


def test_jpeg_signature_with_corrupt_body_returns_422(signed_in):
    corrupt = b"\xff\xd8\xff" + b"not really an image" * 20
    response = post_image(signed_in, corrupt)
    assert response.status_code == 422
    assert response.get_json()["error"]["code"] == "invalid_image"


def test_png_bytes_under_jpg_name_are_judged_by_content(signed_in):
    response = post_image(signed_in, make_png(), filename="photo.jpg")
    assert response.status_code == 503  # passes validation by content, then model is not connected


def test_oversized_file_returns_413(signed_in):
    oversized = b"\xff\xd8\xff" + b"\x00" * (5 * 1024 * 1024 + 1)
    response = post_image(signed_in, oversized)
    assert response.status_code == 413
    assert response.get_json()["error"]["code"] == "file_too_large"


def test_user_filename_is_not_echoed(signed_in):
    response = post_image(signed_in, make_jpeg(), filename="../../etc/passwd.jpg")
    assert response.status_code == 503
    assert b"passwd" not in response.data


# ---------- Contract with a ready model (test double only) ----------

def test_high_confidence_result_contract(signed_in, ready_model):
    ready_model("Acne", 0.93)
    response = post_image(signed_in, make_jpeg())
    assert response.status_code == 200
    body = response.get_json()
    assert body["success"] is True
    assert body["prediction"] == "Acne"
    assert body["confidence"] == 0.93
    assert body["low_confidence"] is False
    assert len(body["recommendations"]) >= 3
    assert body["description"]
    assert body["disclaimer"]


def test_low_confidence_result_hides_prediction(signed_in, ready_model):
    ready_model("Eczema", 0.41)
    response = post_image(signed_in, make_jpeg())
    assert response.status_code == 200
    body = response.get_json()
    assert body["low_confidence"] is True
    assert body["prediction"] is None
    assert body["recommendations"] == []
    assert "not confident" in body["message"]


def test_inference_exception_returns_500_without_details(signed_in, monkeypatch):
    from backend.services.model_service import ModelService

    monkeypatch.setattr(ModelService, "is_ready", property(lambda self: True))

    def boom(self, image):
        raise RuntimeError("internal detail that must not leak")

    monkeypatch.setattr(ModelService, "predict", boom)
    response = post_image(signed_in, make_jpeg())
    assert response.status_code == 500
    assert response.get_json()["error"]["code"] == "inference_failed"
    assert b"internal detail" not in response.data
