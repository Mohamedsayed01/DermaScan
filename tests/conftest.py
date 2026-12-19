"""Test fixtures. The database lives in a temporary folder, never in the project."""
import os
import tempfile

# Must be set before the app module is imported, because app.py builds a module-level app.
os.environ.setdefault("DATABASE_PATH", os.path.join(tempfile.mkdtemp(prefix="dermascan-tests-"), "module.db"))
os.environ.setdefault("SECRET_KEY", "test-only-secret")

import pytest  # noqa: E402

from app import create_app  # noqa: E402
from backend.services.model_service import ModelService, Prediction  # noqa: E402
from tests.helpers import make_config, signup  # noqa: E402


@pytest.fixture
def app(tmp_path):
    application = create_app(make_config(tmp_path))
    application.testing = True
    return application


@pytest.fixture
def client(app):
    return app.test_client()


@pytest.fixture
def signed_in(client):
    response = signup(client)
    assert response.status_code == 201
    return client


@pytest.fixture
def ready_model(monkeypatch):
    """Pretend the model is connected, returning a fixed prediction. Test-only."""

    def install(label, confidence):
        monkeypatch.setattr(ModelService, "is_ready", property(lambda self: True))
        probs = {"Acne": 0.0, "Eczema": 0.0, "Psoriasis": 0.0}
        probs[label] = confidence
        rest = (1.0 - confidence) / 2
        for other in probs:
            if other != label:
                probs[other] = rest
        monkeypatch.setattr(
            ModelService,
            "predict",
            lambda self, image: Prediction(probabilities=probs, top_label=label, confidence=confidence),
        )

    return install
