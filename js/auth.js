import { loginUser, signupUser } from "./api.js";
import {
  STORAGE_KEYS,
  serializeForm,
  setButtonLoading,
  showMessage,
} from "./utils.js";

export function getStoredUser() {
  const rawUser = localStorage.getItem(STORAGE_KEYS.user);

  if (!rawUser) {
    return null;
  }

  try {
    return JSON.parse(rawUser);
  } catch (error) {
    localStorage.removeItem(STORAGE_KEYS.user);
    return null;
  }
}

export function saveSession(payload) {
  localStorage.setItem(STORAGE_KEYS.token, payload.token);
  localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(payload.user));
}

export function clearSession() {
  localStorage.removeItem(STORAGE_KEYS.token);
  localStorage.removeItem(STORAGE_KEYS.user);
}

export function requireAuth() {
  const token = localStorage.getItem(STORAGE_KEYS.token);
  const user = getStoredUser();

  if (!token || !user) {
    clearSession();
    window.location.replace("/pages/login.html");
    return null;
  }

  return user;
}

export function redirectIfAuthenticated() {
  const token = localStorage.getItem(STORAGE_KEYS.token);

  if (token) {
    window.location.replace("/pages/dashboard.html");
  }
}

export function logout() {
  clearSession();
  window.location.replace("/pages/login.html");
}

export function bindLogoutButton(buttonSelector = "#logout-button") {
  const button = document.querySelector(buttonSelector);

  if (!button) {
    return;
  }

  button.addEventListener("click", logout);
}

async function handleLoginSubmit(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const messageBox = document.querySelector("#auth-message");
  const submitButton = form.querySelector('button[type="submit"]');

  showMessage(messageBox, "");
  setButtonLoading(submitButton, true, "Signing in...");

  try {
    const payload = serializeForm(form);
    const response = await loginUser(payload);

    saveSession(response);
    window.location.replace("/pages/dashboard.html");
  } catch (error) {
    showMessage(messageBox, error.message, "error");
  } finally {
    setButtonLoading(submitButton, false);
  }
}

async function handleSignupSubmit(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const messageBox = document.querySelector("#auth-message");
  const submitButton = form.querySelector('button[type="submit"]');
  const payload = serializeForm(form);

  if (payload.role !== "Admin") {
    delete payload.adminSecret;
  }

  showMessage(messageBox, "");
  setButtonLoading(submitButton, true, "Creating...");

  try {
    const response = await signupUser(payload);

    saveSession(response);
    window.location.replace("/pages/dashboard.html");
  } catch (error) {
    showMessage(messageBox, error.message, "error");
  } finally {
    setButtonLoading(submitButton, false);
  }
}

function bindSignupRoleToggle() {
  const roleSelect = document.querySelector("#role-select");
  const secretField = document.querySelector("#admin-secret-field");
  const secretInput = document.querySelector("#admin-secret-input");

  if (!roleSelect || !secretField || !secretInput) {
    return;
  }

  const toggleSecretField = () => {
    const showSecret = roleSelect.value === "Admin";
    secretField.classList.toggle("hidden", !showSecret);
    secretInput.required = showSecret;

    if (!showSecret) {
      secretInput.value = "";
    }
  };

  roleSelect.addEventListener("change", toggleSecretField);
  toggleSecretField();
}

function initLoginPage() {
  redirectIfAuthenticated();
  document.querySelector("#login-form")?.addEventListener("submit", handleLoginSubmit);
}

function initSignupPage() {
  redirectIfAuthenticated();
  bindSignupRoleToggle();
  document.querySelector("#signup-form")?.addEventListener("submit", handleSignupSubmit);
}

const page = document.body.dataset.page;

if (page === "login") {
  initLoginPage();
}

if (page === "signup") {
  initSignupPage();
}
