/* Shared API helper: sends the CSRF token, parses JSON, and handles log out.
 * Loaded on every page before the page-specific scripts.
 */
(() => {
  "use strict";

  const meta = () => document.querySelector('meta[name="csrf-token"]');

  const csrfToken = () => (meta() ? meta().content : "");

  const setCsrfToken = (token) => {
    if (token && meta()) meta().content = token;
  };

  /**
   * Call the API. Options: method, json (object), body (FormData), signal.
   * Resolves to { ok, status, data }. Never throws for HTTP errors.
   */
  async function api(url, options = {}) {
    const method = (options.method || "GET").toUpperCase();
    const headers = { Accept: "application/json" };
    let body = options.body;

    if (options.json !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(options.json);
    }
    if (method !== "GET" && method !== "HEAD") {
      headers["X-CSRF-Token"] = csrfToken();
    }

    const response = await fetch(url, {
      method,
      headers,
      body,
      signal: options.signal,
      credentials: "same-origin",
    });

    let data = null;
    try {
      data = await response.json();
    } catch (_) {
      data = null;
    }
    if (data && data.csrf_token) setCsrfToken(data.csrf_token);
    return { ok: response.ok, status: response.status, data };
  }

  window.DermaScan = Object.assign(window.DermaScan || {}, { api, csrfToken, setCsrfToken });

  // Log out buttons in the navigation
  document.querySelectorAll("[data-logout]").forEach((button) => {
    button.addEventListener("click", async () => {
      button.disabled = true;
      await api("/api/auth/logout", { method: "POST" });
      window.location.href = "/";
    });
  });
})();
