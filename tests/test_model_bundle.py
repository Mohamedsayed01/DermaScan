"""Tests for the DermaCheck bundle adapter. A fake predictor stands in for inference.py."""
import pytest
from PIL import Image

from backend.services.model_service import ModelRejected, ModelService
from backend.routes.prediction import rejected_response

LABELS = ["Acne", "Eczema", "Psoriasis"]


class FakePredictor:
    def __init__(self, result):
        self.result = result

    def predict(self, image):
        return self.result


def make_service(result):
    service = ModelService(model_path="unused.pt", class_labels=LABELS, image_size=224)
    service._predictor = FakePredictor(result)
    return service


def test_bundle_result_maps_lowercase_labels_to_site_labels():
    service = make_service({
        "status": "ok",
        "label": "eczema",
        "confidence": 0.8,
        "probabilities": {"acne": 0.1, "eczema": 0.8, "psoriasis": 0.1},
        "reasons": [],
        "disclaimer": "x",
    })
    assert service.is_ready is True
    prediction = service.predict(Image.new("RGB", (8, 8)))
    assert prediction.top_label == "Eczema"
    assert prediction.confidence == pytest.approx(0.8)
    assert set(prediction.probabilities) == set(LABELS)


def test_unknown_status_raises_model_rejected_with_reasons():
    service = make_service({
        "status": "unknown",
        "label": None,
        "confidence": 0.0,
        "probabilities": None,
        "reasons": ["image is too blurry"],
        "disclaimer": "x",
    })
    with pytest.raises(ModelRejected) as info:
        service.predict(Image.new("RGB", (8, 8)))
    assert info.value.reasons == ["image is too blurry"]


def test_rejected_response_has_low_confidence_shape():
    body = rejected_response(["image is too blurry"], threshold=0.6)
    assert body["low_confidence"] is True
    assert body["prediction"] is None
    assert body["recommendations"] == []
    assert "image is too blurry" in body["message"]
