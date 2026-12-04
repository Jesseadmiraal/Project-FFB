const views = {
  login: document.querySelector("#login-view"),
  setup: document.querySelector("#setup-view"),
  browser: document.querySelector("#browser-view"),
};

const allowedFavicons = ["start.png", "favicon1.png", "favicon2.png", "favicon3.png", "favicon4.png", "favicon5.png"];
const storageKey = "mybrowser.preferences";
const defaultBrowserTitle = "Project FFB";
let preferences = null;
let selectedSetupIcon = "start.png";
let selectedCustomizeIcon = "start.png";

function showView(name) {
  for (const [viewName, element] of Object.entries(views)) {
    element.hidden = viewName !== name;
  }
}

function showError(element, message) {
  element.textContent = message;
  element.hidden = false;
}

function clearError(element) {
  element.textContent = "";
  element.hidden = true;
}

function readPreferences() {
  const saved = localStorage.getItem(storageKey);
  if (!saved) return null;

  try {
    const parsed = JSON.parse(saved);
    if (typeof parsed.title !== "string" || !parsed.title.trim() || !allowedFavicons.includes(parsed.icon)) return null;
    return { title: parsed.title.slice(0, 32), icon: parsed.icon };
  } catch (error) {
    console.error("Could not read browser preferences:", error);
    localStorage.removeItem(storageKey);
    return null;
  }
}

function applyPreferences(nextPreferences) {
  preferences = nextPreferences;
  document.title = preferences.title;
  document.querySelector("#preview-title").textContent = preferences.title;
  document.querySelector("#preview-favicon").src = `./${preferences.icon}`;

  const favicon = document.querySelector('link[rel="icon"]');
  favicon.href = `./${preferences.icon}`;
}

function selectFavicon(container, icon) {
  for (const button of container.querySelectorAll(".favicon-option")) {
    const selected = button.dataset.icon === icon;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  }
}

function openBrowser() {
  applyPreferences(preferences);
  showView("browser");
}

function parseBrowserAddress(value) {
  const input = value.trim();
  if (!input) return null;

  let url;
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(input) ? input : `https://${input}`);
  } catch (error) {
    if (error instanceof TypeError) return null;
    throw error;
  }

  const hostname = url.hostname.toLowerCase();
  const isBlooket = hostname === "blooket.com" || hostname.endsWith(".blooket.com");
  if (url.protocol !== "https:" || url.username || url.password || (hostname !== "addons.mozilla.org" && !isBlooket)) {
    return null;
  }
  return url;
}

function openBrowserAddress(value) {
  const url = parseBrowserAddress(value);
  const status = document.querySelector("#browser-status");
  if (!url) {
    status.textContent = "Enter an HTTPS address for addons.mozilla.org or blooket.com.";
    return;
  }

  if (url.hostname === "blooket.com" || url.hostname.endsWith(".blooket.com")) {
    window.open(url.href, "_blank", "noopener,noreferrer");
    document.querySelector("#browser-address").value = url.href;
    document.querySelector("#browser-open-tab").href = url.href;
    document.querySelector("#browser-frame").src = "about:blank";
    document.querySelector("#browser-empty").hidden = false;
    status.textContent = "Blooket opened in a new tab because it blocks embedding.";
    return;
  }

  const frame = document.querySelector("#browser-frame");
  frame.src = url.href;
  document.querySelector("#browser-address").value = url.href;
  document.querySelector("#browser-open-tab").href = url.href;
  document.querySelector("#browser-empty").hidden = true;
  status.textContent = "Loading Mozilla Add-ons…";
}

document.querySelector("#browser-address-form").addEventListener("submit", (event) => {
  event.preventDefault();
  openBrowserAddress(document.querySelector("#browser-address").value);
});

document.querySelectorAll("[data-browser-url]").forEach((button) => {
  button.addEventListener("click", () => openBrowserAddress(button.dataset.browserUrl));
});

document.querySelector("#browser-back").addEventListener("click", () => {
  document.querySelector("#browser-frame").contentWindow.history.back();
});

document.querySelector("#browser-forward").addEventListener("click", () => {
  document.querySelector("#browser-frame").contentWindow.history.forward();
});

document.querySelector("#browser-reload").addEventListener("click", () => {
  const frame = document.querySelector("#browser-frame");
  if (frame.src !== "about:blank") frame.src = frame.src;
});

document.querySelector("#browser-frame").addEventListener("load", () => {
  const frame = document.querySelector("#browser-frame");
  if (frame.src === "about:blank") return;
  document.querySelector("#browser-back").disabled = false;
  document.querySelector("#browser-forward").disabled = false;
  document.querySelector("#browser-status").textContent =
    "If the page is blank, the website may block embedding. Use Open in new tab instead.";
});

async function hashPassword(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

document.querySelector("#login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const errorElement = document.querySelector("#login-error");
  const submitButton = event.currentTarget.querySelector('button[type="submit"]');
  clearError(errorElement);
  submitButton.disabled = true;
  submitButton.querySelector("span").textContent = "Checking…";

  try {
    if (!window.MYBROWSER_PASSWORD_SHA256) {
      showError(errorElement, "The site owner needs to configure the demo password hash.");
      return;
    }
    const enteredHash = await hashPassword(document.querySelector("#password").value);
    if (enteredHash !== window.MYBROWSER_PASSWORD_SHA256.toLowerCase()) {
      showError(errorElement, "That password doesn't match. Try again.");
      return;
    }
    preferences = readPreferences();
    if (preferences) openBrowser();
    else showView("setup");
  } catch (error) {
    console.error("Could not check the demo password:", error);
    showError(errorElement, "Password check failed. Please try again.");
  } finally {
    submitButton.disabled = false;
    submitButton.querySelector("span").textContent = "Unlock browser";
  }
});

document.querySelector("#toggle-password").addEventListener("click", (event) => {
  const input = document.querySelector("#password");
  const showing = input.type === "text";
  input.type = showing ? "password" : "text";
  event.currentTarget.textContent = showing ? "Show" : "Hide";
  event.currentTarget.setAttribute("aria-label", showing ? "Show password" : "Hide password");
});

document.querySelector("#browser-title").addEventListener("input", (event) => {
  document.querySelector("#preview-title").textContent = event.currentTarget.value || defaultBrowserTitle;
});

document.querySelector("#favicon-options").addEventListener("click", (event) => {
  const button = event.target.closest("[data-icon]");
  if (!button) return;
  selectedSetupIcon = button.dataset.icon;
  selectFavicon(event.currentTarget, selectedSetupIcon);
  document.querySelector("#preview-favicon").src = `./${selectedSetupIcon}`;
});

document.querySelector("#setup-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const title = document.querySelector("#browser-title").value.trim();
  const errorElement = document.querySelector("#setup-error");
  if (!title) {
    showError(errorElement, "Give your browser a title first.");
    return;
  }
  clearError(errorElement);
  preferences = { title, icon: selectedSetupIcon };
  try {
    localStorage.setItem(storageKey, JSON.stringify(preferences));
  } catch (error) {
    showError(errorElement, "Your browser couldn't save these settings. Check your browser's storage settings and try again.");
    console.error("Could not save browser preferences:", error);
    return;
  }
  openBrowser();
});

document.querySelector("#customize-button").addEventListener("click", () => {
  selectedCustomizeIcon = preferences.icon;
  document.querySelector("#customize-title").value = preferences.title;
  selectFavicon(document.querySelector("#customize-favicon-options"), selectedCustomizeIcon);
  clearError(document.querySelector("#customize-error"));
  document.querySelector("#customize-panel").hidden = false;
  document.querySelector("#customize-title").focus();
});

document.querySelector("#customize-close").addEventListener("click", () => {
  document.querySelector("#customize-panel").hidden = true;
});

document.querySelector("#customize-panel").addEventListener("click", (event) => {
  if (event.target === event.currentTarget) event.currentTarget.hidden = true;
});

document.querySelector("#customize-favicon-options").addEventListener("click", (event) => {
  const button = event.target.closest("[data-icon]");
  if (!button) return;
  selectedCustomizeIcon = button.dataset.icon;
  selectFavicon(event.currentTarget, selectedCustomizeIcon);
});

document.querySelector("#customize-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const title = document.querySelector("#customize-title").value.trim();
  const errorElement = document.querySelector("#customize-error");
  if (!title) {
    showError(errorElement, "Enter a title for your page.");
    return;
  }
  const nextPreferences = { title, icon: selectedCustomizeIcon };
  try {
    localStorage.setItem(storageKey, JSON.stringify(nextPreferences));
  } catch (error) {
    console.error("Could not save page customization:", error);
    showError(errorElement, "Your browser couldn't save these settings. Check your browser's storage settings and try again.");
    return;
  }
  clearError(errorElement);
  applyPreferences(nextPreferences);
  document.querySelector("#customize-panel").hidden = true;
});

document.querySelector("#customize-title").addEventListener("input", () => {
  clearError(document.querySelector("#customize-error"));
});

document.querySelector("#lock-button").addEventListener("click", () => {
  document.querySelector("#password").value = "";
  showView("login");
});

function initialize() {
  preferences = readPreferences();
  showView("login");
}

initialize();
