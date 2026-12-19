# Model folder

Place the trained model file here as `dermascan_model.pkl`, or set the `MODEL_PATH` environment variable to its location.

The website runs without the model. Until it is connected, `/predict` returns HTTP 503 with the error code `model_not_ready`, and the Analyze page shows a clear message. No fake predictions are produced.

To connect the model, complete the three marked methods in `backend/services/model_service.py` (`_preprocess`, `_run_model`, `_postprocess`) so they match your training code, then set `ADAPTER_CONFIGURED = True` in the same file.

Security: `.pkl` files can run code when loaded. Only load files you created or fully trust.
