# DermaScan

An AI-assisted skin screening web app. Users sign in, upload a photo of a skin area, and receive a preliminary classification (acne, eczema or psoriasis) with a confidence score, general lifestyle guidance and a clear reminder to see a dermatologist. An AI assistant answers general skin-health questions for signed-in users.

> **DermaScan is a screening tool, not a medical diagnostic system.** It does not diagnose, prescribe or replace a qualified doctor.

## Features

- **Skin analysis**: JPEG or PNG upload (drag and drop, browse, or camera capture), 5 MB limit, validated by file signature and decoding.
- **Honest results**: low-confidence and out-of-scope images are flagged as uncertain instead of being presented as a diagnosis.
- **Privacy by design**: images are processed in memory and never stored. Only the result and basic image metadata are kept in history.
- **Accounts**: sign-up with consent, scrypt-hashed passwords, profile editing, password change, account deletion, and a personal prediction history.
- **AI assistant**: a Google Gemini-powered chat restricted to skin-health topics, available to signed-in users, with rate limiting.
- **Bilingual UI**: English and Arabic, with right-to-left layout.
- **Security**: CSRF protection, login rate limiting, strict security headers and a Content Security Policy, server-side validation, and no secrets in the repository.

## Architecture

```
Browser ──► Flask app (this repo)  ──► Hugging Face Space (Gradio)  ──► DermaCheck model
             │  pages, accounts,        receives the photo,
             │  history, chat           runs the model, returns JSON
             ├──► SQLite (instance/)
             └──► Google Gemini API (chat)
```

The web app does not load the model itself. It forwards each photo to a Gradio endpoint (`INFERENCE_URL`), which runs the model. This keeps the web server light and lets the model run on GPU hardware.

## Tech stack

Python 3.10–3.13 · Flask · SQLite · Pillow · NumPy · gradio_client · Gunicorn (production) · pytest · vanilla JavaScript (no frontend build step)

## Quick start

Requires **Python 3.12** (recommended; 3.10–3.13 are supported by the pinned dependencies). Pre-release Python versions are not supported.

```bash
git clone https://github.com/<your-username>/DermaScan.git
cd DermaScan

python -m venv .venv
source .venv/bin/activate          # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt

cp .env.example .env               # then set your own values (see Configuration)
python app.py                      # http://127.0.0.1:5000
```

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.

### Run with Docker

```bash
docker build -t dermascan .
docker run --env-file .env -p 8000:8000 dermascan     # http://127.0.0.1:8000
```

The container runs Gunicorn as a non-root user. Set `HSTS_ENABLED=1` and `SECRET_KEY` in `.env` when serving over HTTPS.

## Configuration

All settings come from environment variables. A local `.env` file in the project root is loaded automatically. Real environment variables take precedence over it. **Never commit `.env`.**

| Variable | Purpose | Default |
|---|---|---|
| `GEMINI_API_KEY` | Google Gemini key for the assistant. Without it, the chat returns "not configured". | empty |
| `GEMINI_MODEL` | Gemini model name | `gemini-3.1-flash-lite` |
| `INFERENCE_URL` | Gradio endpoint of the model service. Required for analysis; without it `/predict` returns "model not connected". | empty |
| `INFERENCE_TOKEN` | Hugging Face token, needed if the model Space is private | empty |
| `SECRET_KEY` | Session signing key. Set it in production so sessions survive restarts. | random per start |
| `CONFIDENCE_THRESHOLD` | Minimum confidence for a definitive result | `0.60` |
| `MAX_UPLOAD_MB` | Maximum upload size | `5` |
| `HSTS_ENABLED` | Set to `1` behind HTTPS to enable HSTS and secure cookies | `0` |
| `DATABASE_PATH` | SQLite file location | `instance/dermascan.db` |

Generate a strong `SECRET_KEY` with:

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

## Model service

The model runs in a separate Gradio app (see `hf_space_gradio/`). To deploy your own:

1. Create a Gradio Space on Hugging Face and upload the contents of `hf_space_gradio/`, plus your trained `dermacheck_bundle.pkl` at the root of the Space.
2. Set `INFERENCE_URL` in `.env` to the Space URL (for example `https://<user>-<space>.hf.space`).
3. If the Space is private, set `INFERENCE_TOKEN` to a read token.

Model files (`*.pkl`, `*.pt`) are not stored in this repository.

## Running the tests

```bash
pytest -q
```

The tests use an isolated database and do not call the model service or Gemini.

## Project structure

```
DermaScan/
├── app.py                      # App factory, page routes, security headers
├── config.py                   # Settings from environment variables and .env
├── inference.py                # DermaCheck model wrapper (used by the model Space)
├── inference_server.py         # Optional self-hosted model server
├── requirements.txt
├── Dockerfile                  # Container image (Gunicorn)
├── .env.example                # Template for local secrets (copy to .env)
├── backend/
│   ├── routes/                 # auth, profile, prediction, chat blueprints
│   ├── services/               # users, history, model client, chatbot
│   ├── utils/                  # security, CSRF, rate limiting, image validation
│   ├── db.py                   # SQLite schema and connection handling
│   └── data/conditions.json    # Condition descriptions and recommendations (EN/AR)
├── frontend/
│   ├── templates/              # Jinja2 pages
│   └── static/                 # CSS, JavaScript (i18n, analysis, chat, profile)
├── hf_space_gradio/            # Source for the Hugging Face model Space
├── model/                      # Place a local model here (not committed)
└── tests/                      # pytest suite
```

## Security notes

- Passwords are hashed with scrypt. Sessions use HTTP-only, SameSite cookies.
- All state-changing requests require a CSRF token.
- Login and chat endpoints are rate-limited.
- Uploaded images are validated by their content, not their file extension, and are never written to disk.
- Responses carry a strict Content Security Policy, `X-Frame-Options: DENY`, `nosniff`, and a restrictive `Permissions-Policy`.
- Dependencies are pinned in `requirements.txt`.

To report a vulnerability, please open a private security advisory on GitHub rather than a public issue.

## Limitations

- The model is a screening aid trained on a limited set of conditions. Accuracy depends on image quality and lighting.
- The app supports three conditions only. Other conditions are reported as uncertain or unsupported.
- The development server (`python app.py`) is not for production. Use Gunicorn behind HTTPS for public deployment.

## License

Released under the [MIT License](LICENSE).

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, testing and pull request guidelines.

## Disclaimer

DermaScan provides general, preliminary information only. It is not a medical device and is not a substitute for professional medical advice, diagnosis or treatment. Consult a qualified healthcare professional about any skin concern.
