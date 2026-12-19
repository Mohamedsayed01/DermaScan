/* Profile page: account details, summary, prediction history, password, and account deletion.
 * All server data is written with textContent, never innerHTML.
 */
(() => {
  "use strict";

  const root = document.getElementById("profile-root");
  if (!root || !window.DermaScan) return;

  const api = window.DermaScan.api;
  const { t, serverText, locale, isArabic } = window.DermaScan;
  const $ = (id) => document.getElementById(id);
  const PER_PAGE = 10;
  const state = { page: 1, pages: 1, lastHistory: null, lastUser: null, lastSummary: null };

  // ---------- Helpers ----------
  const formatDate = (iso) => {
    if (!iso) return t("Never");
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? iso : date.toLocaleString(locale(), { dateStyle: "medium", timeStyle: "short" });
  };

  const percent = (value) => (value === null || value === undefined ? "–" : `${Math.round(value * 100)}%`);

  const initials = (name) =>
    (name || "")
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || "•";

  // Arabic needs different forms for 1, 2, 3–10 and 11+; English only needs singular and plural
  const countText = (n) => {
    if (!isArabic()) return n === 1 ? t("1 analysis") : t("{n} analyses", { n });
    if (n === 0) return t("0 analyses");
    if (n === 1) return t("1 analysis");
    if (n === 2) return t("2 analyses");
    if (n >= 3 && n <= 10) return t("{n} analyses (3–10)", { n });
    return t("{n} analyses", { n });
  };

  function setFeedback(node, message, kind = "error") {
    node.textContent = message || "";
    node.className = `alert ${kind === "ok" ? "alert-ok" : "alert-error"}`;
    node.classList.toggle("hidden", !message);
  }

  // If the session has expired, send the user back to log in
  function handleAuth(response) {
    if (response.status === 401) {
      window.location.href = "/login?next=/profile";
      return true;
    }
    return false;
  }

  // ---------- Rendering ----------
  function renderUser(user) {
    state.lastUser = user;
    $("profile-name").textContent = user.full_name;
    $("profile-email").textContent = user.email;
    $("profile-initials").textContent = initials(user.full_name);
    $("profile-created").textContent = formatDate(user.created_at);
    $("profile-last-login").textContent = formatDate(user.last_login_at);
    $("name-input").value = user.full_name;
    $("email-display").value = user.email;
  }

  function renderSummary(summary) {
    state.lastSummary = summary;
    $("stat-total").textContent = summary.total;
    $("stat-confident").textContent = summary.confident;
    $("stat-low").textContent = summary.low_confidence;
    $("stat-top").textContent = summary.top_condition ? t(summary.top_condition) : "–";
    $("stat-avg").textContent = percent(summary.average_confidence);
  }

  function badge(text, kind) {
    const span = document.createElement("span");
    span.className = `status-badge ${kind}`;
    span.textContent = text;
    return span;
  }

  function historyRow(item) {
    const tr = document.createElement("tr");

    const date = document.createElement("td");
    date.textContent = formatDate(item.created_at);

    const result = document.createElement("td");
    if (item.low_confidence) {
      result.append(badge(t("Uncertain"), "warn"));
    } else {
      const label = document.createElement("strong");
      label.textContent = t(item.prediction);
      result.append(label);
    }

    const confidence = document.createElement("td");
    confidence.textContent = percent(item.confidence);

    const image = document.createElement("td");
    const { width, height } = item.image;
    image.textContent = width && height ? `${width} × ${height} px` : "–";

    const actions = document.createElement("td");
    actions.className = "cell-actions";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "btn btn-text btn-sm";
    remove.setAttribute("aria-label", t("Delete this record from {date}", { date: formatDate(item.created_at) }));
    remove.innerHTML = '<i class="fa-solid fa-trash-can" aria-hidden="true"></i>';
    remove.addEventListener("click", () => deleteItem(item.id));
    actions.append(remove);

    tr.append(date, result, confidence, image, actions);
    return tr;
  }

  function renderHistory(data) {
    state.lastHistory = data;
    const body = $("history-body");
    body.replaceChildren(...data.items.map(historyRow));
    $("history-empty").classList.toggle("hidden", data.total > 0);
    $("history-count").textContent = countText(data.total);
    $("history-page").textContent = t("Page {page} of {pages}", { page: data.page, pages: data.pages });
    $("history-prev").disabled = data.page <= 1;
    $("history-next").disabled = data.page >= data.pages;
    state.page = data.page;
    state.pages = data.pages;
  }

  // ---------- Data loading ----------
  async function loadMe() {
    const response = await api("/api/me");
    if (handleAuth(response)) return;
    if (!response.ok) {
      $("profile-name").textContent = t("Could not load your profile");
      return;
    }
    renderUser(response.data.user);
    renderSummary(response.data.summary);
  }

  async function loadHistory(page = state.page) {
    const response = await api(`/api/history?page=${page}&per_page=${PER_PAGE}`);
    if (handleAuth(response)) return;
    if (!response.ok) {
      setFeedback($("history-feedback"), serverText(response.data, "Could not load your history."));
      return;
    }
    setFeedback($("history-feedback"), "");
    renderHistory(response.data);
  }

  async function refreshAll(page = state.page) {
    await Promise.all([loadHistory(page), loadMe()]);
  }

  // ---------- Actions ----------
  async function deleteItem(id) {
    if (!window.confirm(t("Delete this record from your history?"))) return;
    const response = await api(`/api/history/${id}`, { method: "DELETE" });
    if (handleAuth(response)) return;
    if (!response.ok) {
      setFeedback($("history-feedback"), serverText(response.data, "Could not delete this record."));
      return;
    }
    // Stay on the same page, or step back if it was the last item on it
    await refreshAll(state.page);
  }

  $("clear-history-btn").addEventListener("click", async () => {
    if (!window.confirm(t("Delete your entire prediction history? This cannot be undone."))) return;
    const response = await api("/api/history", { method: "DELETE" });
    if (handleAuth(response)) return;
    if (!response.ok) {
      setFeedback($("history-feedback"), serverText(response.data, "Could not clear your history."));
      return;
    }
    await refreshAll(1);
  });

  $("history-prev").addEventListener("click", () => loadHistory(state.page - 1));
  $("history-next").addEventListener("click", () => loadHistory(state.page + 1));

  $("name-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const feedback = $("name-feedback");
    const button = $("name-submit");
    button.disabled = true;
    const response = await api("/api/me", { method: "PATCH", json: { full_name: $("name-input").value } });
    button.disabled = false;
    if (handleAuth(response)) return;
    if (!response.ok) {
      setFeedback(feedback, serverText(response.data, "Could not save your name."));
      return;
    }
    renderUser(response.data.user);
    setFeedback(feedback, t("Your name has been updated."), "ok");
  });

  $("password-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const feedback = $("password-feedback");
    const newPassword = $("new-password").value;
    if (newPassword !== $("confirm-password").value) {
      setFeedback(feedback, t("The new passwords do not match."));
      return;
    }
    const button = $("password-submit");
    button.disabled = true;
    const response = await api("/api/me/password", {
      method: "POST",
      json: { current_password: $("current-password").value, new_password: newPassword },
    });
    button.disabled = false;
    if (handleAuth(response)) return;
    if (!response.ok) {
      setFeedback(feedback, serverText(response.data, "Could not update your password."));
      return;
    }
    event.target.reset();
    setFeedback(feedback, t("Your password has been updated."), "ok");
  });

  $("delete-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!window.confirm(t("Permanently delete your account and all of your history?"))) return;
    const feedback = $("delete-feedback");
    const button = $("delete-submit");
    button.disabled = true;
    const response = await api("/api/me", { method: "DELETE", json: { password: $("delete-password").value } });
    if (handleAuth(response)) return;
    if (!response.ok) {
      button.disabled = false;
      setFeedback(feedback, serverText(response.data, "Could not delete your account."));
      return;
    }
    window.location.href = "/";
  });

  // Dates, labels and counts are built in JavaScript, so they are rebuilt when the language changes
  document.addEventListener("dermascan:languagechange", () => {
    if (state.lastUser) renderUser(state.lastUser);
    if (state.lastSummary) renderSummary(state.lastSummary);
    if (state.lastHistory) renderHistory(state.lastHistory);
  });

  refreshAll(1);
})();
