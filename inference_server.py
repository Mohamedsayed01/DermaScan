"""DermaCheck model server. Runs the model on a machine where torch works.

The DermaScan site sends each photo to POST /predict with a shared token and gets back
the same JSON as DermaPredictor.predict(). Images are processed in memory and never saved.

Run (on the machine that has torch and the model file):
    set INFERENCE_TOKEN=a-long-random-secret
    set MODEL_PATH=model/dermacheck_bundle.pkl
    python inference_server.py
"""
import hmac
import logging
import os
from io import BytesIO

from flask import Flask, jsonify, request
from PIL import Image

log = logging.getLogger("dermacheck.server")

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 6 * 1024 * 1024  # same order as the site's 5 MB limit

_predictor = None


def get_predictor():
    """Load the model once. Imported here so the module can be imported without torch."""
    global _predictor
    if _predictor is None:
        from inference import DermaPredictor

        _predictor = DermaPredictor(os.environ.get("MODEL_PATH", "model/dermacheck_bundle.pkl"))
        log.info("Model loaded")
    return _predictor


@app.post("/predict")
def predict():
    token = os.environ.get("INFERENCE_TOKEN", "")
    given = request.headers.get("X-Inference-Token", "")
    if not token or not hmac.compare_digest(given, token):
        return jsonify({"error": "unauthorized"}), 401

    upload = request.files.get("image")
    if upload is None:
        return jsonify({"error": "missing image"}), 400
    try:
        image = Image.open(BytesIO(upload.read())).convert("RGB")
    except Exception:
        return jsonify({"error": "invalid image"}), 422

    return jsonify(get_predictor().predict(image)), 200


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", "7860")))
