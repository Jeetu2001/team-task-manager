import { STORAGE_KEYS } from "./utils.js";

const API_BASE = "/api";

async function apiRequest(endpoint, options = {}) {
  const {
    method = "GET",
    body,
    requiresAuth = true,
    headers = {},
  } = options;

  const requestHeaders = {
    ...headers,
  };

  if (requiresAuth) {
    const token = localStorage.getItem(STORAGE_KEYS.token);

    if (token) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }
  }

  const config = {
    method,
    headers: requestHeaders,
  };

  if (body !== undefined) {
    requestHeaders["Content-Type"] = "application/json";
    config.body = JSON.stringify(body);
  }

  const response = await fetch(`${API_BASE}${endpoint}`, config);
  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json")
    ? await response.json()
    : { message: await response.text() };

  if (!response.ok) {
    if (response.status === 401) {
      localStorage.removeItem(STORAGE_KEYS.token);
      localStorage.removeItem(STORAGE_KEYS.user);

      if (!window.location.pathname.includes("/pages/login.html")) {
        window.location.replace("/pages/login.html");
      }
    }

    throw new Error(payload.message || "Request failed.");
  }

  return payload;
}

function buildQueryString(params = {}) {
  const query = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      query.set(key, value);
    }
  });

  return query.toString() ? `?${query.toString()}` : "";
}

export function signupUser(payload) {
  return apiRequest("/auth/signup", {
    method: "POST",
    body: payload,
    requiresAuth: false,
  });
}

export function loginUser(payload) {
  return apiRequest("/auth/login", {
    method: "POST",
    body: payload,
    requiresAuth: false,
  });
}

export function getProjects() {
  return apiRequest("/projects");
}

export function createProject(payload) {
  return apiRequest("/projects", {
    method: "POST",
    body: payload,
  });
}

export function deleteProject(projectId) {
  return apiRequest(`/projects/${projectId}`, {
    method: "DELETE",
  });
}

export function updateProjectMember(projectId, payload) {
  return apiRequest(`/projects/${projectId}/add-member`, {
    method: "POST",
    body: payload,
  });
}

export function getTasks(params = {}) {
  return apiRequest(`/tasks${buildQueryString(params)}`);
}

export function createTask(payload) {
  return apiRequest("/tasks", {
    method: "POST",
    body: payload,
  });
}

export function updateTask(taskId, payload) {
  return apiRequest(`/tasks/${taskId}`, {
    method: "PUT",
    body: payload,
  });
}

export function deleteTask(taskId) {
  return apiRequest(`/tasks/${taskId}`, {
    method: "DELETE",
  });
}

export function getUsers() {
  return apiRequest("/users");
}
