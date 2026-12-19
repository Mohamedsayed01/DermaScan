"""Prediction API: POST /predict (sign-in required) and GET /health."""
from flask import Blueprint, current_app, jsonify, request

from backend.db import get_db
from backend.services import history
from backend.services.model_service import ModelNotReady, ModelRejected
from backend.utils.image_validator import ImageValidationError, validate_upload
from backend.utils.security import api_login_required, current_user, error_response

prediction_bp = Blueprint("prediction", __name__)

DISCLAIMER = (
    "DermaScan is an AI screening assistant. It is not a medical diagnostic tool and does not replace "
    "a qualified dermatologist. Consult a doctor about any skin concern."
)
LOW_CONFIDENCE_MESSAGE = (
    "The model is not confident enough to give a reliable result for this image. "
    "The photo may be unclear, or it may not show one of the supported conditions. "
    "Try another photo, and consult a qualified dermatologist if the skin change concerns you."
)


@prediction_bp.get("/health")
def health():
    service = current_app.extensions["model_service"]
    return jsonify({"status": "ok", "model_ready": service.is_ready}), 200


@prediction_bp.post("/predict")
@api_login_required
def predict():
    try:
        image, file_size = validate_upload(request.files.get("image"), current_app.config["MAX_UPLOAD_BYTES"])
    except ImageValidationError as exc:
        return error_response(exc.code, exc.message, exc.status)

    service = current_app.extensions["model_service"]
    threshold = current_app.config["CONFIDENCE_THRESHOLD"]
    try:
        prediction = service.predict(image)
        body = build_response(
            prediction,
            threshold=threshold,
            conditions_by_label=current_app.config["CONDITIONS_BY_LABEL"],
        )
    except ModelRejected as exc:
        body = rejected_response(exc.reasons, threshold)
    except ModelNotReady:
        return error_response("model_not_ready", "The analysis model is not connected yet. Please try again later.", 503)
    except Exception:
        current_app.logger.exception("Inference failed")
        return error_response("inference_failed", "Analysis failed. Please try again.", 500)

    # Save the result (never the image) to the user's history
    history.record(
        get_db(),
        current_user()["id"],
        body,
        threshold=body["threshold"],
        width=image.width,
        height=image.height,
        file_size=file_size,
    )
    return jsonify(body), 200


def rejected_response(reasons: list, threshold: float) -> dict:
    """The model could not assess the photo. Same shape as a low-confidence result."""
    detail = "; ".join(reasons) if reasons else "the photo could not be assessed"
    return {
        "success": True,
        "confidence": 0.0,
        "low_confidence": True,
        "threshold": threshold,
        "disclaimer": DISCLAIMER,
        "prediction": None,
        "description": None,
        "recommendations": [],
        "message": f"We can't assess this photo: {detail}. Try a clear, well-lit photo of the skin area.",
    }


def build_response(prediction, threshold: float, conditions_by_label: dict) -> dict:
    """Turn a Prediction into the public JSON contract."""
    is_low = prediction.confidence < threshold
    body = {
        "success": True,
        "confidence": round(prediction.confidence, 4),
        "low_confidence": is_low,
        "threshold": threshold,
        "disclaimer": DISCLAIMER,
    }
    if is_low:
        return {
            **body,
            "prediction": None,
            "description": None,
            "recommendations": [],
            "message": LOW_CONFIDENCE_MESSAGE,
        }
    condition = conditions_by_label[prediction.top_label]
    return {
        **body,
        "prediction": prediction.top_label,
        "description": condition["description"],
        "recommendations": condition["recommendations"],
        "description_ar": condition.get("description_ar", condition["description"]),
        "recommendations_ar": condition.get("recommendations_ar", condition["recommendations"]),
    }
