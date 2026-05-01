import {
  createTask,
  deleteTask,
  getProjects,
  getTasks,
  getUsers,
  updateProjectMember,
  updateTask,
} from "./api.js";
import { bindLogoutButton, requireAuth } from "./auth.js";
import { readTaskFilters, renderTaskTable } from "./tasks.js";
import {
  computeTaskStats,
  escapeHtml,
  getQueryParam,
  isAdmin,
  populateSelect,
  renderSidebar,
  serializeForm,
  setButtonLoading,
  showMessage,
  toDateInputValue,
} from "./utils.js";

const state = {
  user: null,
  projectId: "",
  projects: [],
  users: [],
  currentProject: null,
  allTasks: [],
  filteredTasks: [],
};

function getProjectMembers() {
  return state.currentProject?.members || [];
}

function renderTopbar() {
  document.querySelector("#user-name").textContent = state.user.name;
  document.querySelector("#user-role").textContent = state.user.role;
  document.querySelector("#member-panel").classList.toggle("hidden", !isAdmin(state.user));
  document.querySelector("#task-editor-panel").classList.toggle("hidden", !isAdmin(state.user));
}

function renderProjectHeader() {
  document.querySelector("#project-title").textContent = state.currentProject.name;
  document.querySelector(
    "#project-meta"
  ).textContent = `Created by ${state.currentProject.createdBy?.name || "Unknown"} • ${
    state.currentProject.members.length
  } members`;
}

function renderSidebarList() {
  document.querySelector("#sidebar-projects").innerHTML = renderSidebar(
    state.projects,
    state.projectId
  );
}

function renderSummary() {
  const container = document.querySelector("#project-summary");
  const stats = computeTaskStats(state.allTasks);

  container.innerHTML = `
    <div class="summary-line"><strong>Members</strong><span>${state.currentProject.members.length}</span></div>
    <div class="summary-line"><strong>Total tasks</strong><span>${stats.total}</span></div>
    <div class="summary-line"><strong>Completed</strong><span>${stats.completed}</span></div>
    <div class="summary-line"><strong>Pending</strong><span>${stats.pending}</span></div>
    <div class="summary-line"><strong>Overdue</strong><span>${stats.overdue}</span></div>
  `;
}

function renderMembers() {
  const members = getProjectMembers();
  const container = document.querySelector("#member-list");

  if (!members.length) {
    container.innerHTML = '<div class="empty-state">No members are assigned to this project.</div>';
    return;
  }

  container.innerHTML = members
    .map((member) => {
      const isCreator = member._id === state.currentProject.createdBy?._id;

      return `
        <div class="member-row">
          <div class="member-details">
            <strong>${escapeHtml(member.name)}</strong>
            <span>${escapeHtml(member.email)} • ${escapeHtml(member.projectRole)}</span>
          </div>
          ${
            isAdmin(state.user)
              ? `
                <button
                  type="button"
                  class="button button-secondary button-small member-remove-button"
                  data-user-id="${member._id}"
                  ${isCreator ? "disabled" : ""}
                >
                  ${isCreator ? "Creator" : "Remove"}
                </button>
              `
              : ""
          }
        </div>
      `;
    })
    .join("");
}

function renderFiltersAndSelectors() {
  const members = getProjectMembers();
  const availableUsers = state.users.filter(
    (user) => !members.some((member) => member._id === user._id)
  );

  populateSelect(document.querySelector("#member-user-select"), availableUsers, {
    placeholder: availableUsers.length ? "Select a user" : "No users left to add",
    labelBuilder: (user) => `${user.name} (${user.role})`,
  });

  populateSelect(document.querySelector("#task-assigned-to"), members, {
    placeholder: "Select a user",
    labelBuilder: (member) => `${member.name} (${member.projectRole})`,
  });

  populateSelect(document.querySelector("#project-user-filter"), members, {
    placeholder: "All users",
    labelBuilder: (member) => `${member.name} (${member.projectRole})`,
  });
}

function renderTasks() {
  renderTaskTable(document.querySelector("#project-task-table"), state.filteredTasks, {
    currentUser: state.user,
    mode: "project",
  });
}

function renderPage() {
  renderTopbar();
  renderProjectHeader();
  renderSidebarList();
  renderSummary();
  renderMembers();
  renderFiltersAndSelectors();
  renderTasks();
}

function resetTaskForm() {
  const form = document.querySelector("#task-form");

  form.reset();
  document.querySelector("#task-id").value = "";
  document.querySelector("#task-form-title").textContent = "Create task";
  document.querySelector("#task-submit-button").textContent = "Save task";
  document.querySelector("#task-cancel-button").classList.add("hidden");
}

function hydrateTaskForm(taskId) {
  const task = state.allTasks.find((currentTask) => currentTask._id === taskId);

  if (!task) {
    return;
  }

  document.querySelector("#task-id").value = task._id;
  document.querySelector("#task-title").value = task.title;
  document.querySelector("#task-description").value = task.description || "";
  document.querySelector("#task-assigned-to").value = task.assignedTo?._id || "";
  document.querySelector("#task-status").value = task.status;
  document.querySelector("#task-due-date").value = toDateInputValue(task.dueDate);
  document.querySelector("#task-form-title").textContent = "Edit task";
  document.querySelector("#task-submit-button").textContent = "Update task";
  document.querySelector("#task-cancel-button").classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function loadProjectData() {
  const [projects, users, tasks] = await Promise.all([getProjects(), getUsers(), getTasks({ projectId: state.projectId })]);

  state.projects = projects;
  state.users = users;
  state.currentProject = projects.find((project) => project._id === state.projectId) || null;

  if (!state.currentProject) {
    throw new Error("Project not found or you do not have access to it.");
  }

  state.allTasks = tasks;
  state.filteredTasks = tasks;
}

async function handleMemberAdd(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const submitButton = form.querySelector('button[type="submit"]');
  const payload = serializeForm(form);

  if (!payload.userId) {
    showMessage("#project-message", "Select a user to add.", "error");
    return;
  }

  setButtonLoading(submitButton, true, "Adding...");

  try {
    await updateProjectMember(state.projectId, {
      userId: payload.userId,
      action: "add",
    });
    form.reset();
    showMessage("#project-message", "Member added successfully.", "success");
    await loadProjectData();
    renderPage();
  } catch (error) {
    showMessage("#project-message", error.message, "error");
  } finally {
    setButtonLoading(submitButton, false);
  }
}

async function handleMemberRemove(userId) {
  if (!window.confirm("Remove this member from the project?")) {
    return;
  }

  try {
    await updateProjectMember(state.projectId, {
      userId,
      action: "remove",
    });
    showMessage("#project-message", "Member removed successfully.", "success");
    await loadProjectData();
    renderPage();
  } catch (error) {
    showMessage("#project-message", error.message, "error");
  }
}

async function handleTaskSubmit(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const submitButton = document.querySelector("#task-submit-button");
  const payload = serializeForm(form);
  const taskId = payload.taskId;

  delete payload.taskId;
  payload.projectId = state.projectId;

  setButtonLoading(submitButton, true, taskId ? "Updating..." : "Saving...");

  try {
    if (taskId) {
      await updateTask(taskId, payload);
      showMessage("#project-message", "Task updated successfully.", "success");
    } else {
      await createTask(payload);
      showMessage("#project-message", "Task created successfully.", "success");
    }

    await loadProjectData();
    renderPage();
    resetTaskForm();
  } catch (error) {
    showMessage("#project-message", error.message, "error");
  } finally {
    setButtonLoading(submitButton, false);
  }
}

async function handleTaskDelete(taskId) {
  if (!window.confirm("Delete this task?")) {
    return;
  }

  try {
    await deleteTask(taskId);
    showMessage("#project-message", "Task deleted successfully.", "success");
    await loadProjectData();
    renderPage();
    resetTaskForm();
  } catch (error) {
    showMessage("#project-message", error.message, "error");
  }
}

async function handleStatusChange(taskId, status) {
  try {
    await updateTask(taskId, { status });
    showMessage("#project-message", "Task status updated.", "success");
    await loadProjectData();
    renderPage();
  } catch (error) {
    showMessage("#project-message", error.message, "error");
  }
}

async function handleFilterSubmit(event) {
  event.preventDefault();

  try {
    const filters = readTaskFilters(event.currentTarget);
    state.filteredTasks = await getTasks({
      projectId: state.projectId,
      status: filters.status,
      assignedTo: filters.assignedTo,
      overdue: filters.overdue,
    });
    renderTasks();
  } catch (error) {
    showMessage("#project-message", error.message, "error");
  }
}

function handleFilterReset() {
  document.querySelector("#project-filter-form").reset();
  state.filteredTasks = state.allTasks;
  renderTasks();
}

function bindEvents() {
  bindLogoutButton("#logout-button");
  document.querySelector("#member-form")?.addEventListener("submit", handleMemberAdd);
  document.querySelector("#task-form")?.addEventListener("submit", handleTaskSubmit);
  document.querySelector("#task-cancel-button")?.addEventListener("click", resetTaskForm);
  document.querySelector("#project-filter-form")?.addEventListener("submit", handleFilterSubmit);
  document
    .querySelector("#project-reset-filters")
    ?.addEventListener("click", handleFilterReset);

  document.querySelector("#member-list")?.addEventListener("click", (event) => {
    const removeButton = event.target.closest(".member-remove-button");

    if (removeButton && !removeButton.disabled) {
      handleMemberRemove(removeButton.dataset.userId);
    }
  });

  document.querySelector("#project-task-table")?.addEventListener("click", (event) => {
    const editButton = event.target.closest(".task-edit-button");
    const deleteButton = event.target.closest(".task-delete-button");

    if (editButton) {
      hydrateTaskForm(editButton.dataset.taskId);
    }

    if (deleteButton) {
      handleTaskDelete(deleteButton.dataset.taskId);
    }
  });

  document.querySelector("#project-task-table")?.addEventListener("change", (event) => {
    const statusSelect = event.target.closest(".task-status-select");

    if (statusSelect) {
      handleStatusChange(statusSelect.dataset.taskId, statusSelect.value);
    }
  });
}

async function initProject() {
  state.user = requireAuth();

  if (!state.user) {
    return;
  }

  state.projectId = getQueryParam("projectId");

  if (!state.projectId) {
    window.location.replace("/pages/dashboard.html");
    return;
  }

  bindEvents();

  try {
    await loadProjectData();
    renderPage();
    resetTaskForm();
  } catch (error) {
    showMessage("#project-message", error.message, "error");
  }
}

initProject();
