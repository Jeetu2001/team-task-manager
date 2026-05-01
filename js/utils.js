export const STORAGE_KEYS = {
  token: "ttm_token",
  user: "ttm_user",
};

export function serializeForm(form) {
  return Object.fromEntries(new FormData(form).entries());
}

export function showMessage(target, message, type = "info") {
  const element = typeof target === "string" ? document.querySelector(target) : target;

  if (!element) {
    return;
  }

  if (!message) {
    element.textContent = "";
    element.className = "form-message hidden";
    return;
  }

  element.textContent = message;
  element.className = `form-message ${type}`;
}

export function setButtonLoading(button, loading, label = "Saving...") {
  if (!button) {
    return;
  }

  if (loading) {
    button.dataset.originalText = button.textContent;
    button.textContent = label;
  } else if (button.dataset.originalText) {
    button.textContent = button.dataset.originalText;
  }

  button.disabled = loading;
}

export function isAdmin(user) {
  return user?.role === "Admin";
}

export function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatDate(value) {
  if (!value) {
    return "No due date";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

export function toDateInputValue(value) {
  if (!value) {
    return "";
  }

  const date = new Date(value);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getQueryParam(key) {
  return new URLSearchParams(window.location.search).get(key);
}

export function renderSidebar(projects, currentProjectId = "") {
  if (!projects.length) {
    return '<div class="empty-state">No accessible projects yet.</div>';
  }

  return projects
    .map((project) => {
      const activeClass = project._id === currentProjectId ? "active" : "";
      return `
        <a class="sidebar-link ${activeClass}" href="/pages/project.html?projectId=${project._id}">
          <strong>${escapeHtml(project.name)}</strong>
          <span>${project.taskSummary.total} tasks • ${project.members.length} members</span>
        </a>
      `;
    })
    .join("");
}

export function populateSelect(
  select,
  items,
  {
    placeholder = "Select an option",
    selectedValue = "",
    valueKey = "_id",
    labelBuilder = (item) => item.name,
  } = {}
) {
  if (!select) {
    return;
  }

  const options = [`<option value="">${escapeHtml(placeholder)}</option>`];

  items.forEach((item) => {
    const optionValue = item[valueKey];
    const isSelected = optionValue === selectedValue ? "selected" : "";
    options.push(
      `<option value="${escapeHtml(optionValue)}" ${isSelected}>${escapeHtml(
        labelBuilder(item)
      )}</option>`
    );
  });

  select.innerHTML = options.join("");
}

export function computeTaskStats(tasks) {
  return tasks.reduce(
    (stats, task) => {
      stats.total += 1;

      if (task.status === "done") {
        stats.completed += 1;
      } else {
        stats.pending += 1;
      }

      if (task.status !== "done" && new Date(task.dueDate) < new Date()) {
        stats.overdue += 1;
      }

      return stats;
    },
    {
      total: 0,
      completed: 0,
      pending: 0,
      overdue: 0,
    }
  );
}
