# Contributing to DermaScan

Thanks for your interest in improving DermaScan.

## Getting started

1. Fork the repository and clone your fork.
2. Create a virtual environment and install the dependencies:
   ```bash
   python -m venv .venv
   source .venv/bin/activate          # Windows: .venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```
3. Run the test suite before you change anything:
   ```bash
   pytest -q
   ```

## Making changes

- Create a branch for each change: `git checkout -b feature/short-description`.
- Keep pull requests focused on one change.
- Add or update tests for any behaviour you change. All tests must pass.
- Do not commit secrets, `.env` files, databases, or model files (`*.pkl`, `*.pt`).
- Follow the existing style: plain Flask and vanilla JavaScript, no new frameworks without discussion.

## Pull requests

Describe what changed and why, and how you tested it. Link any related issue.

## Medical content

DermaScan is a screening aid, not a diagnostic tool. Changes to condition descriptions or recommendations must stay general and must not give diagnoses, prescriptions or treatment plans.

## Reporting security issues

Please do not open a public issue for a vulnerability. Use GitHub's private security advisory feature instead.
