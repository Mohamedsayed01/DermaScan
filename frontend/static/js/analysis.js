/* Skin analysis page: upload, validation, preview, API call, result states, and camera capture.
 * Client-side checks improve the experience only. The backend re-validates everything.
 * All server text is inserted with textContent, never innerHTML.
 */
(() => {
  "use strict";

  const root = document.getElementById("analyze-app");
  if (!root || !window.DermaScan) return;

  const { t, serverText, isArabic } = window.DermaScan;
  const MAX_BYTES = Number(root.dataset.maxBytes) || 5 * 1024 * 1024;
  const MAX_MB = Math.round(MAX_BYTES / (1024 * 1024));
  const ALLOWED_TYPES = ["image/jpeg", "image/png"];
  const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png"];
  const REQUEST_TIMEOUT_MS = 30000;
  const STATES = ["idle", "loading", "result", "low", "error"];

  const $ = (id) => document.getElementById(id);
  const el = {
    dropzone: $("dropzone"),
    dzEmpty: $("dz-empty"),
    previewWrap: $("preview-wrap"),
    preview: $("preview-img"),
    input: $("file-input"),
    browse: $("browse-btn"),
    fileInfo: $("file-info"),
    fileName: $("file-name"),
    fileSize: $("file-size"),
    fileType: $("file-type"),
    fileDims: $("file-dims"),
    replace: $("replace-btn"),
    remove: $("remove-btn"),
    analyze: $("analyze-btn"),
    uploadError: $("upload-error"),
    resultLabel: $("result-label"),
    resultConfidence: $("result-confidence"),
    resultBar: $("result-bar"),
    resultBarWrap: document.querySelector("#result-state .bar"),
    resultDesc: $("result-desc"),
    resultRecs: $("result-recs"),
    resultDisclaimer: $("result-disclaimer"),
    resultState: $("result-state"),
    lowConfidence: $("low-confidence"),
    errorMessage: $("error-message"),
    retry: $("retry-btn"),
    errorLogin: $("error-login"),
  };

  let selectedFile = null;
  let previewUrl = null;
  let busy = false;
  let controller = null;
  let lastResult = null;

  class ApiError extends Error {
    constructor(message, status) {
      super(message);
      this.status = status;
    }
  }

  // ---------- State machine ----------
  function showState(name) {
    const map = { idle: "idle-state", loading: "loading-state", result: "result-state", low: "low-state", error: "error-state" };
    STATES.forEach((state) => {
      const node = $(map[state]);
      if (node) node.classList.toggle("hidden", state !== name);
    });
    el.analyze.disabled = !selectedFile || name === "loading";
  }

  // ---------- Upload helpers ----------
  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function validateFile(file) {
    const dot = file.name.lastIndexOf(".");
    const extension = dot >= 0 ? file.name.slice(dot).toLowerCase() : "";
    if (!ALLOWED_TYPES.includes(file.type) || !ALLOWED_EXTENSIONS.includes(extension)) {
      return t("Only JPEG and PNG images are supported.");
    }
    if (file.size === 0) return t("This file is empty. Please choose another image.");
    if (file.size > MAX_BYTES) return t("This file is larger than {max} MB. Please choose a smaller image.", { max: MAX_MB });
    return null;
  }

  function setUploadError(message) {
    el.uploadError.textContent = message;
    el.uploadError.classList.remove("hidden");
  }

  function clearUploadError() {
    el.uploadError.textContent = "";
    el.uploadError.classList.add("hidden");
  }

  function revokePreview() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      previewUrl = null;
    }
  }

  function setFile(file) {
    const problem = validateFile(file);
    if (problem) {
      setUploadError(problem);
      return;
    }
    clearUploadError();
    revokePreview();

    selectedFile = file;
    previewUrl = URL.createObjectURL(file);
    el.preview.alt = t("Preview of {name}", { name: file.name });
    el.preview.src = previewUrl;
    el.preview.onload = () => {
      el.fileDims.textContent = `${el.preview.naturalWidth} × ${el.preview.naturalHeight} px`;
    };

    el.fileName.textContent = file.name;
    el.fileSize.textContent = formatBytes(file.size);
    el.fileType.textContent = file.type === "image/png" ? "PNG" : "JPEG";
    el.fileDims.textContent = t("Reading…");

    el.dzEmpty.classList.add("hidden");
    el.previewWrap.classList.remove("hidden");
    el.dropzone.classList.add("has-file");
    el.dropzone.removeAttribute("role");
    el.dropzone.removeAttribute("tabindex");
    el.fileInfo.classList.remove("hidden");

    showState("idle");
  }

  function removeFile() {
    selectedFile = null;
    revokePreview();
    el.input.value = "";
    el.preview.removeAttribute("src");
    el.previewWrap.classList.add("hidden");
    el.dzEmpty.classList.remove("hidden");
    el.dropzone.classList.remove("has-file");
    el.dropzone.setAttribute("role", "button");
    el.dropzone.setAttribute("tabindex", "0");
    el.fileInfo.classList.add("hidden");
    clearUploadError();
    showState("idle");
  }

  function openPicker() {
    el.input.click();
  }

  // ---------- Result rendering (text only, never innerHTML) ----------
  function slugify(label) {
    return String(label || "").toLowerCase().replace(/[^a-z]/g, "");
  }

  // The API sends English and Arabic text for each condition; pick the one for the current language
  function localized(data, field) {
    const arabic = data[`${field}_ar`];
    return isArabic() && arabic ? arabic : data[field];
  }

  function renderResult(data) {
    if (data.low_confidence) {
      el.lowConfidence.textContent = `${Math.round(data.confidence * 100)}%`;
      showState("low");
      return;
    }

    el.resultState.dataset.condition = slugify(data.prediction);
    el.resultLabel.textContent = t(data.prediction);
    el.resultDesc.textContent = localized(data, "description") || "";
    el.resultDisclaimer.textContent = t(data.disclaimer || "");

    el.resultRecs.replaceChildren(
      ...(localized(data, "recommendations") || []).map((text) => {
        const li = document.createElement("li");
        li.textContent = text;
        return li;
      })
    );

    const pct = Math.round(data.confidence * 100);
    el.resultConfidence.textContent = `${pct}%`;
    el.resultBarWrap.setAttribute("aria-valuenow", String(pct));
    el.resultBar.style.width = "0%";
    showState("result");
    // Animate the bar once the result is visible
    requestAnimationFrame(() => requestAnimationFrame(() => {
      el.resultBar.style.width = `${pct}%`;
    }));
  }

  function showError(message, { needsLogin = false } = {}) {
    el.errorMessage.textContent = message;
    el.errorLogin.classList.toggle("hidden", !needsLogin);
    showState("error");
  }

  function fallbackKey(status) {
    if (status === 503) return "The analysis service is not available right now. Please try again later.";
    if (status === 413) return "This file is larger than {max} MB.";
    if (status === 415) return "Only JPEG and PNG images are supported.";
    if (status === 422) return "We could not read this image. Please try another file.";
    return "Something went wrong. Please try again.";
  }

  function networkMessage(err) {
    if (err && err.name === "AbortError") return t("The analysis took too long. Please try again.");
    return t("We could not reach the server. Check your connection and try again.");
  }

  // ---------- Analysis request ----------
  async function analyze() {
    if (!selectedFile || busy) return;
    busy = true;
    showState("loading");

    const form = new FormData();
    form.append("image", selectedFile, selectedFile.name);

    controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await window.DermaScan.api("/predict", {
        method: "POST",
        body: form,
        signal: controller.signal,
      });
      const payload = response.data;

      if (!response.ok || !payload || payload.success !== true) {
        const message = serverText(payload, fallbackKey(response.status)).replace("{max}", String(MAX_MB));
        throw new ApiError(message, response.status);
      }
      lastResult = payload;
      renderResult(payload);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        showError(t("Please sign in to analyze an image."), { needsLogin: true });
      } else {
        showError(err instanceof ApiError ? err.message : networkMessage(err));
      }
    } finally {
      clearTimeout(timer);
      controller = null;
      busy = false;
      el.analyze.disabled = !selectedFile;
    }
  }

  function resetAll() {
    if (controller) controller.abort();
    lastResult = null;
    removeFile();
  }

  // ---------- Events ----------
  el.browse.addEventListener("click", (event) => {
    event.stopPropagation();
    openPicker();
  });

  el.replace.addEventListener("click", openPicker);
  el.remove.addEventListener("click", resetAll);

  el.dropzone.addEventListener("click", () => {
    if (!selectedFile) openPicker();
  });

  el.dropzone.addEventListener("keydown", (event) => {
    // Only the dropzone itself, not the buttons inside it
    if (event.target !== el.dropzone) return;
    if (!selectedFile && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      openPicker();
    }
  });

  el.input.addEventListener("change", () => {
    const file = el.input.files && el.input.files[0];
    if (file) setFile(file);
  });

  ["dragenter", "dragover"].forEach((type) => {
    el.dropzone.addEventListener(type, (event) => {
      event.preventDefault();
      if (!selectedFile) el.dropzone.classList.add("is-dragover");
    });
  });

  ["dragleave", "dragend"].forEach((type) => {
    el.dropzone.addEventListener(type, () => el.dropzone.classList.remove("is-dragover"));
  });

  el.dropzone.addEventListener("drop", (event) => {
    event.preventDefault();
    el.dropzone.classList.remove("is-dragover");
    if (selectedFile) return;
    const files = event.dataTransfer && event.dataTransfer.files;
    if (!files || files.length === 0) return;
    if (files.length > 1) {
      setUploadError(t("Please upload one image at a time."));
      return;
    }
    setFile(files[0]);
  });

  // Prevent the browser from opening a dropped file outside the dropzone
  ["dragover", "drop"].forEach((type) => {
    window.addEventListener(type, (event) => {
      if (!el.dropzone.contains(event.target)) event.preventDefault();
    });
  });

  el.analyze.addEventListener("click", analyze);
  el.retry.addEventListener("click", () => {
    showState("idle");
  });

  document.querySelectorAll("[data-new-analysis]").forEach((button) => {
    button.addEventListener("click", resetAll);
  });

  // Re-render a visible result in the new language
  document.addEventListener("dermascan:languagechange", () => {
    if (lastResult && !el.resultState.classList.contains("hidden")) renderResult(lastResult);
  });

  // ---------- Camera capture ----------
  const cam = {
    btn: $("camera-btn"),
    modal: $("camera-modal"),
    video: $("camera-video"),
    capture: $("camera-capture"),
    cancel: $("camera-cancel"),
    close: $("camera-close"),
    msg: $("camera-msg"),
  };
  let stream = null;
  let lastFocus = null;

  function cameraSupported() {
    return Boolean(window.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  function cameraErrorMessage(err) {
    const name = err && err.name;
    if (name === "NotAllowedError" || name === "SecurityError") {
      return t("Camera access was blocked. Allow camera access in your browser settings, then try again.");
    }
    if (name === "NotFoundError" || name === "OverconstrainedError") {
      return t("No camera was found on this device. You can upload a photo instead.");
    }
    if (name === "NotReadableError") {
      return t("The camera is being used by another app. Close it and try again.");
    }
    return t("We could not start the camera. You can upload a photo instead.");
  }

  function stopCamera() {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      stream = null;
    }
    cam.video.srcObject = null;
  }

  function closeCamera() {
    if (cam.modal.hidden) return;
    stopCamera();
    cam.modal.hidden = true;
    document.body.classList.remove("modal-open");
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
  }

  async function openCamera(event) {
    if (event) event.stopPropagation();
    clearUploadError();
    if (!cameraSupported()) {
      setUploadError(t("The camera needs a secure connection (https) and a supported browser. You can upload a photo instead."));
      return;
    }
    lastFocus = document.activeElement;
    cam.modal.hidden = false;
    document.body.classList.add("modal-open");
    cam.capture.disabled = true;
    cam.msg.textContent = t("Starting camera…");

    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 1280 } },
        audio: false,
      });
      cam.video.srcObject = stream;
      await cam.video.play();
      cam.capture.disabled = false;
      cam.msg.textContent = t("Hold the camera steady, close to the skin, in good light.");
      cam.capture.focus();
    } catch (err) {
      stopCamera();
      cam.msg.textContent = cameraErrorMessage(err);
    }
  }

  function capturePhoto() {
    const width = cam.video.videoWidth;
    const height = cam.video.videoHeight;
    if (!width || !height) {
      cam.msg.textContent = t("The camera is not ready yet. Please wait a moment.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").drawImage(cam.video, 0, 0, width, height);
    canvas.toBlob((blob) => {
      if (!blob) {
        cam.msg.textContent = t("We could not take the photo. Please try again.");
        return;
      }
      const file = new File([blob], `camera-${Date.now()}.jpg`, { type: "image/jpeg" });
      closeCamera();
      setFile(file);
    }, "image/jpeg", 0.92);
  }

  cam.btn.addEventListener("click", openCamera);
  cam.capture.addEventListener("click", capturePhoto);
  cam.cancel.addEventListener("click", closeCamera);
  cam.close.addEventListener("click", closeCamera);
  cam.modal.addEventListener("click", (event) => {
    if (event.target === cam.modal) closeCamera();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeCamera();
  });
  window.addEventListener("pagehide", stopCamera);

  showState("idle");
  el.analyze.disabled = true;
})();
