"""Adapter between the Flask app and the trained model.

Three ways to run the model, in this order:
1. Remote: INFERENCE_URL is set. Photos go to the DermaCheck Space on Hugging Face (Gradio API),
   which runs the model where torch works.
2. Local bundle: a dermacheck_* (.pkl or .pt) file, read by inference.py with torch.
3. Local pickle (.pkl) with the adapter methods below. These stay TODO until they match
   the real training code. ADAPTER_CONFIGURED stays False until then.

If none of these is available, the API answers 503. No fake predictions are ever returned.
"""
import logging
import pickle
import tempfile
import threading
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image

log = logging.getLogger(__name__)

# Flip to True only after _preprocess, _run_model and _postprocess match the real pickle model.
ADAPTER_CONFIGURED = False


class ModelNotReady(RuntimeError):
    """The model file, the inference adapter or the model server is not available yet."""


class ModelRejected(RuntimeError):
    """The model refused to assess the photo (for example: not skin, too blurry, too dark)."""

    def __init__(self, reasons=None):
        super().__init__("; ".join(reasons or []) or "photo could not be assessed")
        self.reasons = list(reasons or [])


@dataclass(frozen=True)
class Prediction:
    probabilities: dict
    top_label: str
    confidence: float


class ModelService:
    def __init__(self, model_path: Path, class_labels: list, image_size: int,
                 remote_url: str = "", remote_token: str = ""):
        self.model_path = Path(model_path)
        self.class_labels = list(class_labels)
        self.image_size = image_size
        self.remote_url = (remote_url or "").rstrip("/")
        self.remote_token = remote_token or ""
        self._model = None        # pickle model
        self._predictor = None    # DermaCheck bundle (inference.DermaPredictor), local
        self._client = None       # gradio_client connection to the model Space, created on first use
        self._lock = threading.Lock()

    def load(self) -> bool:
        """Prepare the model. Returns True when a model is available."""
        if self.remote_url:
            log.info("Using the model server at %s", self.remote_url)
            return True

        if not self.model_path.is_file():
            log.warning("Model file not found at %s. /predict returns 503 until it is added.", self.model_path)
            return False

        if self.is_dermacheck_bundle:
            # Imported here so the app and tests still run without torch installed.
            # The bundle is saved by torch (even with a .pkl name), so it is read by inference.py, not pickle.
            from inference import DermaPredictor  # inference.py sits in the project root

            self._predictor = DermaPredictor(str(self.model_path))
            log.info("DermaCheck bundle loaded from %s", self.model_path)
            return True

        # SECURITY: pickle can execute code when loaded. Only load model files you created or trust.
        with self.model_path.open("rb") as fh:
            self._model = pickle.load(fh)
        log.info("Model loaded from %s", self.model_path)
        return True

    @property
    def is_dermacheck_bundle(self) -> bool:
        """DermaCheck bundles are named dermacheck_* (.pkl or .pt). Anything else is treated as a pickle model."""
        return self.model_path.suffix.lower() == ".pt" or self.model_path.stem.lower().startswith("dermacheck")

    @property
    def is_ready(self) -> bool:
        if self.remote_url or self._predictor is not None:
            return True
        return ADAPTER_CONFIGURED and self._model is not None

    def predict(self, image: Image.Image) -> Prediction:
        if self.remote_url:
            return self._prediction_from_bundle(self._predict_remote(image))
        if self._predictor is not None:
            with self._lock:
                result = self._predictor.predict(image)
            return self._prediction_from_bundle(result)
        if not self.is_ready:
            raise ModelNotReady("Model or inference adapter is not configured.")
        batch = self._preprocess(image)
        with self._lock:
            raw = self._run_model(batch)
        probabilities = self._postprocess(raw)
        top_label = max(probabilities, key=probabilities.get)
        return Prediction(
            probabilities=probabilities,
            top_label=top_label,
            confidence=float(probabilities[top_label]),
        )

    def _predict_remote(self, image: Image.Image) -> dict:
        """Send the photo to the DermaCheck Space (Gradio API) and return its raw JSON result."""
        try:
            from gradio_client import Client, handle_file

            if self._client is None:
                self._client = Client(self.remote_url, hf_token=self.remote_token or None, verbose=False)
            with tempfile.TemporaryDirectory() as folder:
                path = Path(folder) / "photo.png"
                image.save(path, "PNG")  # lossless, so the model sees the same pixels
                *_, result = self._client.predict(handle_file(str(path)), api_name="/predict")
        except Exception as exc:
            log.error("Model service call failed: %s: %s", type(exc).__name__, str(exc)[:300])
            raise ModelNotReady("The model service is unreachable.") from exc

        if not isinstance(result, dict):
            raise ModelNotReady("The model service returned an unexpected response.")
        return result

    def _prediction_from_bundle(self, result: dict) -> Prediction:
        """Turn a DermaPredictor result (local or remote) into a Prediction."""
        if result.get("status") == "unknown":
            raise ModelRejected(result.get("reasons") or [])

        # The bundle reports labels in lowercase ("acne"); the site uses "Acne"
        raw = result.get("probabilities") or {}
        probabilities = {}
        for label in self.class_labels:
            value = raw.get(label.lower(), raw.get(label, 0.0))
            probabilities[label] = float(value)
        top_label = max(probabilities, key=probabilities.get)
        return Prediction(
            probabilities=probabilities,
            top_label=top_label,
            confidence=float(probabilities[top_label]),
        )

    # ---- TODO for the pickle model: complete these from the real training and inference code ----

    def _preprocess(self, image: Image.Image) -> np.ndarray:
        """Must match the exact preprocessing used in training: size, channel order, scaling."""
        resized = image.resize((self.image_size, self.image_size), Image.BILINEAR)
        array = np.asarray(resized, dtype=np.float32) / 255.0
        return array[np.newaxis, ...]

    def _run_model(self, batch: np.ndarray):
        """Call the loaded pickle model here and return its raw output."""
        raise ModelNotReady("Inference call is not implemented yet.")

    def _postprocess(self, raw) -> dict:
        """Map raw output to {label: probability}, in the order of self.class_labels."""
        values = np.asarray(raw, dtype=np.float64).reshape(-1)
        if values.shape[0] != len(self.class_labels):
            raise ValueError(f"Expected {len(self.class_labels)} class scores, got {values.shape[0]}.")
        return {label: float(value) for label, value in zip(self.class_labels, values)}
