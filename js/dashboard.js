import {
  createProject,
  deleteProject,
  getProjects,
  getTasks,
  getUsers,
} from "./api.js";
import { bindLogoutButton, requireAuth } from "./auth.js";
import { readTaskFilters, renderTaskTable } from "./tasks.js";
import {
  computeTaskStats,
  escapeHtml,
  isAdmin,
  populateSelect,
  renderSidebar,
  serializeForm,
  setButtonLoading,
  showMessage,
} from "./utils.js";

const state = {
  user: null,
  projects: [],
  users: [],
  allTasks: [],
  filteredTasks: [],
};

function renderTopbar() {
  document.querySelector("#user-name").textContent = state.user.name;
  document.querySelector("#user-role").textContent = state.user.role;
  document.querySelector("#admin-project-panel").classList.toggle(
    "hidden",
    !isAdmin(state.user)
  );
}

function renderSidebarList() {
  document.querySelector("#sidebar-projects").innerHTML = renderSidebar(state.projects);
}

function renderStats() {
  const stats = computeTaskStats(state.allTasks);
  document.querySelector("#stat-total").textContent = stats.total;
  document.querySelector("#stat-completed").textContent = stats.completed;
  document.querySelector("#stat-pending").textContent = stats.pending;
  document.querySelector("#stat-overdue").textContent = stats.overdue;
}

function renderProjectCards() {
  const container = document.querySelector("#project-summary-grid");

  if (!state.projects.length) {
    container.innerHTML =
      '<div class="empty-state">No projects are available yet. Admins can create one above.</div>';
    return;
  }

  container.innerHTML = state.projects
    .map(
      (project) => `
        <article class="project-card">
          <div class="project-card-header">
            <div>
              <h4>${escapeHtml(project.name)}</h4>
              <p class="project-meta">${project.members.length} members</p>
            </div>
            <a class="button button-secondary button-small" href="/pages/project.html?projectId=${project._id}">
              Open
            </a>
          </div>
          <div class="project-stats">
            <span>Total tasks: ${project.taskSummary.total}</span>
            <span>Completed: ${project.taskSummary.completed}</span>
            <span>Pending: ${project.taskSummary.pending}</span>
            <span>Overdue: ${project.taskSummary.overdue}</span>
          </div>
          ${
            isAdmin(state.user)
              ? `
                <button
                  type="button"
                  class="button button-danger button-small project-delete-button"
                  data-project-id="${project._id}"
                >
                  Delete project
                </button>
              `
              : ""
          }
        </article>
      `
    )
    .join("");
}

function renderFilters() {
  populateSelect(document.querySelector("#dashboard-user-filter"), state.users, {
    placeholder: "All users",
    labelBuilder: (user) => `${user.name} (${user.role})`,
  });

  populateSelect(document.querySelector("#dashboard-project-filter"), state.projects, {
    placeholder: "All projects",
    labelBuilder: (project) => project.name,
  });
}

function renderTasks() {
  renderTaskTable(document.querySelector("#dashboard-task-table"), state.filteredTasks, {
    currentUser: state.user,
    mode: "dashboard",
  });
}

async function loadDashboardData() {
  showMessage("#dashboard-message", "");

  const [projects, users, tasks] = await Promise.all([getProjects(), getUsers(), getTasks()]);

  state.projects = projects;
  state.users = users;
  state.allTasks = tasks;
  state.filteredTasks = tasks;

  renderTopbar();
  renderSidebarList();
  renderStats();
  renderProjectCards();
  renderFilters();
  renderTasks();
}

async function handleProjectCreate(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const submitButton = form.querySelector('button[type="submit"]');

  setButtonLoading(submitButton, true, "Creating...");

  try {
    const payload = serializeForm(form);
    await createProject(payload);
    form.reset();
    showMessage("#dashboard-message", "Project created successfully.", "success");
    await loadDashboardData();
  } catch (error) {
    showMessage("#dashboard-message", error.message, "error");
  } finally {
    setButtonLoading(submitButton, false);
  }
}

async function handleProjectDelete(projectId) {
  if (!window.confirm("Delete this project and all of its tasks?")) {
    return;
  }

  try {
    await deleteProject(projectId);
    showMessage("#dashboard-message", "Project deleted successfully.", "success");
    await loadDashboardData();
  } catch (error) {
    showMessage("#dashboard-message", error.message, "error");
  }
}

async function handleFilterSubmit(event) {
  event.preventDefault();

  try {
    const filters = readTaskFilters(event.currentTarget);
    state.filteredTasks = await getTasks(filters);
    renderTasks();
  } catch (error) {
    showMessage("#dashboard-message", error.message, "error");
  }
}

function handleFilterReset() {
  document.querySelector("#dashboard-filter-form").reset();
  state.filteredTasks = state.allTasks;
  renderTasks();
}

function bindEvents() {
  bindLogoutButton("#logout-button");
  document.querySelector("#project-form")?.addEventListener("submit", handleProjectCreate);
  document
    .querySelector("#dashboard-filter-form")
    ?.addEventListener("submit", handleFilterSubmit);
  document
    .querySelector("#dashboard-reset-filters")
    ?.addEventListener("click", handleFilterReset);
  document.querySelector("#project-summary-grid")?.addEventListener("click", (event) => {
    const deleteButton = event.target.closest(".project-delete-button");

    if (deleteButton) {
      handleProjectDelete(deleteButton.dataset.projectId);
    }
  });
}

async function initDashboard() {
  state.user = requireAuth();

  if (!state.user) {
    return;
  }

  bindEvents();

  try {
    await loadDashboardData();
  } catch (error) {
    showMessage("#dashboard-message", error.message, "error");
  }
}

initDashboard();
