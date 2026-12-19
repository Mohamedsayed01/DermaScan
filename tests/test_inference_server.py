"""Model server auth and remote-client tests. No torch needed: the model is never loaded here."""
import io

import pytest
from PIL import Image

from backend.services.model_service import ModelNotReady, ModelService
from inference_server import app as model_server


@pytest.fixture
def server(monkeypatch):
    monkeypatch.setenv("INFERENCE_TOKEN", "test-token")
    model_server.testing = True
    return model_server.test_client()


def _png_bytes():
    buf = io.BytesIO()
    Image.new("RGB", (16, 16), (200, 150, 130)).save(buf, "PNG")
    return buf.getvalue()


def test_server_rejects_missing_token(server):
    response = server.post("/predict", data={"image": (io.BytesIO(_png_bytes()), "p.png")},
                           content_type="multipart/form-data")
    assert response.status_code == 401


def test_server_rejects_wrong_token(server):
    response = server.post("/predict", data={"image": (io.BytesIO(_png_bytes()), "p.png")},
                           content_type="multipart/form-data",
                           headers={"X-Inference-Token": "wrong"})
    assert response.status_code == 401


def test_server_refuses_when_no_token_is_configured(monkeypatch):
    monkeypatch.delenv("INFERENCE_TOKEN", raising=False)
    client = model_server.test_client()
    response = client.post("/predict", headers={"X-Inference-Token": ""})
    assert response.status_code == 401


def test_server_rejects_invalid_image_before_loading_model(server):
    response = server.post("/predict", data={"image": (io.BytesIO(b"not an image"), "p.png")},
                           content_type="multipart/form-data",
                           headers={"X-Inference-Token": "test-token"})
    assert response.status_code == 422


def test_remote_service_is_ready_and_unreachable_maps_to_not_ready():
    # Port 9 on localhost is closed, so the request fails fast
    service = ModelService(model_path="model/missing.pkl", class_labels=["Acne", "Eczema", "Psoriasis"],
                           image_size=224, remote_url="http://127.0.0.1:9", remote_token="x")
    assert service.load() is True
    assert service.is_ready is True
    with pytest.raises(ModelNotReady):
        service.predict(Image.new("RGB", (16, 16)))
