/* Log in and sign up forms. Server errors are translated by the shared i18n layer. */
(() => {
  "use strict";

  const form = document.getElementById("login-form") || document.getElementById("signup-form");
  if (!form || !window.DermaScan) return;

  const { t, serverText } = window.DermaScan;
  const mode = form.id === "login-form" ? "login" : "signup";
  const errorBox = document.getElementById("form-error");
  const submit = document.getElementById("submit-btn");
  // Keys, not text: the button label is translated after this script runs
  const idleKey = mode === "login" ? "Log in" : "Create account";
  const busyKey = mode === "login" ? "Logging in…" : "Creating account…";

  // Only same-site relative paths are allowed as redirect targets
  const safeNext = (value) =>
    value && value.startsWith("/") && !value.startsWith("//") && !value.includes("\\") ? value : null;

  const showError = (message) => {
    errorBox.textContent = message;
    errorBox.classList.remove("hidden");
  };

  const clearError = () => {
    errorBox.textContent = "";
    errorBox.classList.add("hidden");
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearError();

    const values = Object.fromEntries(new FormData(form).entries());
    const confirm = values.confirm_password;
    delete values.confirm_password;

    if (mode === "signup") {
      if (values.password !== confirm) {
        showError(t("The passwords do not match."));
        return;
      }
      values.consent = form.querySelector("#signup-consent").checked;
      if (!values.consent) {
        showError(t("Please confirm the screening notice to continue."));
        return;
      }
    }

    submit.disabled = true;
    submit.textContent = t(busyKey);

    const response = await window.DermaScan.api(`/api/auth/${mode}`, { method: "POST", json: values });
    if (response.ok) {
      window.location.href = safeNext(form.dataset.next) || "/profile";
      return;
    }

    showError(serverText(response.data, "Something went wrong. Please try again."));
    submit.disabled = false;
    submit.textContent = t(idleKey);
  });
})();
