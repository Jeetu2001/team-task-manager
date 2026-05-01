import { escapeHtml, formatDate, isAdmin } from "./utils.js";

const STATUS_LABELS = {
  todo: "To do",
  "in-progress": "In progress",
  done: "Done",
};

function getStatusBadge(task, mode, currentUser) {
  const assigneeId = task.assignedTo?._id || "";
  const canSelfUpdate =
    mode === "project" && !isAdmin(currentUser) && assigneeId === currentUser._id;

  if (canSelfUpdate) {
    return `
      <select class="inline-status-select task-status-select" data-task-id="${task._id}">
        <option value="todo" ${task.status === "todo" ? "selected" : ""}>To do</option>
        <option value="in-progress" ${task.status === "in-progress" ? "selected" : ""}>In progress</option>
        <option value="done" ${task.status === "done" ? "selected" : ""}>Done</option>
      </select>
    `;
  }

  return `<span class="status-badge status-${task.status}">${STATUS_LABELS[task.status]}</span>`;
}

function getTaskActions(task, mode, currentUser) {
  if (mode === "dashboard") {
    const projectId = task.projectId?._id || "";
    return `<a class="button button-secondary button-small" href="/pages/project.html?projectId=${projectId}">Open</a>`;
  }

  if (!isAdmin(currentUser)) {
    return "<span class=\"project-meta\">Assigned member view</span>";
  }

  return `
    <div class="actions">
      <button type="button" class="button button-secondary button-small task-edit-button" data-task-id="${task._id}">
        Edit
      </button>
      <button type="button" class="button button-danger button-small task-delete-button" data-task-id="${task._id}">
        Delete
      </button>
    </div>
  `;
}

export function renderTaskTable(container, tasks, { currentUser, mode = "dashboard" } = {}) {
  if (!container) {
    return;
  }

  if (!tasks.length) {
    container.innerHTML = '<div class="empty-state">No tasks match the current filters.</div>';
    return;
  }

  const showProjectColumn = mode === "dashboard";

  const rows = tasks
    .map((task) => {
      const projectCell = showProjectColumn
        ? `<td>${escapeHtml(task.projectId?.name || "Unknown project")}</td>`
        : "";

      return `
        <tr>
          <td>
            <div class="task-title">
              <strong>${escapeHtml(task.title)}</strong>
              <small>${escapeHtml(task.description || "No description")}</small>
            </div>
          </td>
          ${projectCell}
          <td>${escapeHtml(task.assignedTo?.name || "Unassigned")}</td>
          <td>${getStatusBadge(task, mode, currentUser)}</td>
          <td>${formatDate(task.dueDate)}</td>
          <td>${getTaskActions(task, mode, currentUser)}</td>
        </tr>
      `;
    })
    .join("");

  container.innerHTML = `
    <div class="table-wrapper">
      <table class="task-table">
        <thead>
          <tr>
            <th>Task</th>
            ${showProjectColumn ? "<th>Project</th>" : ""}
            <th>Assignee</th>
            <th>Status</th>
            <th>Due date</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

export function readTaskFilters(form) {
  const formData = new FormData(form);

  return {
    status: formData.get("status") || "",
    assignedTo: formData.get("assignedTo") || "",
    projectId: formData.get("projectId") || "",
    overdue: formData.get("overdue") ? "true" : "",
  };
}
