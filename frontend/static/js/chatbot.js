/* DermaScan assistant widget: launcher, panel, and conversation with /api/chat.
 * Replies are rendered as DOM nodes only (never innerHTML), so model output cannot inject markup.
 */
(function () {
  "use strict";

  var launcher = document.getElementById("chat-launcher");
  var panel = document.getElementById("chat-panel");
  if (!launcher || !panel || !window.DermaScan) return;

  var t = window.DermaScan.t;
  var serverText = window.DermaScan.serverText;

  var closeBtn = document.getElementById("chat-close");
  var log = document.getElementById("chat-log");
  var form = document.getElementById("chat-form");
  var input = document.getElementById("chat-input");
  var sendBtn = document.getElementById("chat-send");

  var history = [];   // { role: "user" | "assistant", text }, sent to the server each turn
  var busy = false;
  var MAX_HISTORY = 10;
  var BULLET = /^([-*•]|\d+[.)])\s+/;

  function setOpen(open) {
    panel.hidden = !open;
    launcher.setAttribute("aria-expanded", String(open));
    panel.classList.toggle("is-open", open);
    launcher.classList.toggle("is-hidden", open);
    if (open) {
      if (input) input.focus();
      scrollToEnd();
    } else {
      launcher.focus();
    }
  }

  function scrollToEnd() {
    log.scrollTop = log.scrollHeight;
  }

  // Bold text (**like this**) becomes <strong>; everything else stays plain text
  function appendInline(parent, text) {
    text.split(/(\*\*[^*]+\*\*)/).forEach(function (part) {
      if (!part) return;
      if (/^\*\*[^*]+\*\*$/.test(part)) {
        var strong = document.createElement("strong");
        strong.textContent = part.slice(2, -2);
        parent.appendChild(strong);
      } else {
        parent.appendChild(document.createTextNode(part));
      }
    });
  }

  // Paragraphs separated by blank lines; lines starting with - * • or 1. become lists
  function renderRich(container, text) {
    text.split(/\n\s*\n/).forEach(function (block) {
      var lines = block.split("\n").map(function (l) { return l.trim(); }).filter(Boolean);
      if (!lines.length) return;

      if (lines.every(function (l) { return BULLET.test(l); })) {
        var ordered = /^\d+[.)]\s/.test(lines[0]);
        var list = document.createElement(ordered ? "ol" : "ul");
        lines.forEach(function (l) {
          var item = document.createElement("li");
          appendInline(item, l.replace(BULLET, ""));
          list.appendChild(item);
        });
        container.appendChild(list);
        return;
      }

      var p = document.createElement("p");
      lines.forEach(function (l, i) {
        if (i) p.appendChild(document.createElement("br"));
        appendInline(p, l);
      });
      container.appendChild(p);
    });
  }

  function makeAvatar() {
    var avatar = document.createElement("span");
    avatar.className = "chat-mini-avatar";
    avatar.setAttribute("aria-hidden", "true");
    var icon = document.createElement("i");
    icon.className = "fa-solid fa-robot";
    avatar.appendChild(icon);
    return avatar;
  }

  function addMessage(role, text, extraClass) {
    var row = document.createElement("div");
    row.className = "chat-row " + (role === "user" ? "user" : "bot");

    var bubble = document.createElement("div");
    bubble.className = "chat-msg " + (role === "user" ? "user" : "bot") + (extraClass ? " " + extraClass : "");

    if (role === "user") {
      bubble.textContent = text;
    } else {
      renderRich(bubble, text);
      row.appendChild(makeAvatar());
    }
    row.appendChild(bubble);
    log.appendChild(row);
    scrollToEnd();
    return row;
  }

  function showTyping() {
    var row = document.createElement("div");
    row.className = "chat-row bot";
    row.setAttribute("aria-label", t("Assistant is typing"));
    var dots = document.createElement("div");
    dots.className = "chat-msg bot chat-typing";
    for (var i = 0; i < 3; i++) dots.appendChild(document.createElement("span"));
    row.appendChild(makeAvatar());
    row.appendChild(dots);
    log.appendChild(row);
    scrollToEnd();
    return row;
  }

  function setBusy(value) {
    busy = value;
    sendBtn.disabled = value;
    input.disabled = value;
  }

  function errorText(data, status) {
    var fallback = "Something went wrong. Please try again.";
    if (status === 401) fallback = "Please sign in to chat with the assistant.";
    if (status === 429) fallback = "You are sending messages too quickly. Please wait a few minutes.";
    if (status === 503) fallback = "The assistant is not available right now.";
    return serverText(data, fallback);
  }

  function send(text) {
    var message = (text || "").trim();
    if (!message || busy) return;

    addMessage("user", message);
    input.value = "";
    autoGrow();

    var typing = showTyping();
    setBusy(true);

    var payload = { message: message, history: history.slice(-MAX_HISTORY) };

    window.DermaScan.api("/api/chat", { method: "POST", json: payload })
      .then(function (res) {
        typing.remove();
        if (res.ok && res.data && res.data.success) {
          addMessage("bot", res.data.reply);
          history.push({ role: "user", text: message });
          history.push({ role: "assistant", text: res.data.reply });
          history = history.slice(-MAX_HISTORY);
        } else {
          addMessage("bot", errorText(res.data, res.status), "is-error");
        }
      })
      .catch(function () {
        typing.remove();
        addMessage("bot", t("Network error. Please check your connection and try again."), "is-error");
      })
      .then(function () {
        setBusy(false);
        input.focus();
      });
  }

  function autoGrow() {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 120) + "px";
  }

  launcher.addEventListener("click", function () { setOpen(true); });
  closeBtn.addEventListener("click", function () { setOpen(false); });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !panel.hidden) setOpen(false);
  });

  // The form only exists for signed-in users; visitors see the sign-in card instead
  if (form && input) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      send(input.value);
    });

    input.addEventListener("keydown", function (event) {
      // Enter sends; Shift+Enter adds a new line
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        send(input.value);
      }
    });

    input.addEventListener("input", autoGrow);
  }
})();
