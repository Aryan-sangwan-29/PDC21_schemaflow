import { api } from "./apiClient.js";
import { getRoute, navigate } from "./router.js";
import { toast, escapeHtml } from "./ui.js";
import { renderErDiagram } from "./diagram.js";
import { renderAnalyticsCharts } from "./charts.js";
import { generateSql } from "./diffEngine.js";
import {
  renderAuthPage,
  renderOverviewPage,
  renderStudioPage,
  renderMigrationsPage,
  renderVersionsPage
} from "./pages.js";

const state = {
  user: null,
  projects: [],
  activeProject: null,
  versions: [],
  selectedTableId: null,
  dbMode: "checking"
};

function initTheme() {
  const saved = localStorage.getItem("sf_theme") || "dark";
  document.documentElement.setAttribute("data-theme", saved);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") || "dark";
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("sf_theme", next);
  renderHeader();
  render();
}

function renderHeader() {
  const slot = document.getElementById("headerAuthSlot");
  const theme = document.documentElement.getAttribute("data-theme") || "dark";
  const themeBtn = `<button class="sf-btn sf-btn-sm" id="themeToggleBtn">${theme === "dark" ? "Light Mode" : "Dark Mode"}</button>`;

  if (!state.user) {
    slot.innerHTML = `${themeBtn}<a href="#/login" class="sf-btn sf-btn-sm sf-btn-primary">Log In</a>`;
  } else {
    slot.innerHTML = `${themeBtn}<span class="sf-muted">${escapeHtml(state.user.name)}</span><button class="sf-btn sf-btn-sm" id="logoutBtn">Log Out</button>`;
  }

  document.getElementById("themeToggleBtn")?.addEventListener("click", toggleTheme);
  document.getElementById("logoutBtn")?.addEventListener("click", async () => {
    await api.logout();
    state.user = null;
    state.projects = [];
    state.activeProject = null;
    state.versions = [];
    toast("Logged out", "info");
    navigate("/login");
    renderHeader();
    render();
  });
}

async function loadWorkspace() {
  const { projects } = await api.listProjects();
  state.projects = projects || [];
  if (state.projects.length) {
    await selectProject(state.projects[0].id, false);
  }
}

async function selectProject(id, shouldRender = true) {
  const { project, versions } = await api.getProject(id);
  state.activeProject = project;
  state.versions = versions || [];
  state.selectedTableId = project.schema_json?.tables?.[0]?.id || null;
  document.getElementById("activeProjectLabel").textContent = `Active: ${project.name}`;
  if (shouldRender) render();
}

function bindPageEvents(route) {
  document.getElementById("authForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const body = Object.fromEntries(fd.entries());
    try {
      const res = route === "/signup" ? await api.signup(body) : await api.login(body);
      state.user = res.user;
      await loadWorkspace();
      toast(`Welcome, ${state.user.name}`, "success");
      navigate("/");
      renderHeader();
      render();
    } catch (err) {
      toast(err.message, "error");
    }
  });

  document.getElementById("newProjectBtn")?.addEventListener("click", async () => {
    const name = prompt("New schema project name:");
    if (!name) return;
    const { project } = await api.createProject({ name, dialect: "postgresql" });
    await loadWorkspace();
    await selectProject(project.id);
    toast("Project created", "success");
  });

  document.querySelectorAll("[data-select-project]").forEach((btn) => {
    btn.addEventListener("click", () => selectProject(btn.dataset.selectProject));
  });

  document.querySelectorAll("[data-delete-project]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await api.deleteProject(btn.dataset.deleteProject);
      await loadWorkspace();
      toast("Project deleted", "info");
      render();
    });
  });

  const canvasHost = document.getElementById("erCanvasHost");
  if (canvasHost && state.activeProject) {
    renderErDiagram(canvasHost, state.activeProject.schema_json, {
      selectedTableId: state.selectedTableId,
      onSelect: (id) => {
        state.selectedTableId = id;
        render();
      },
      onMove: (id, x, y) => {
        const tbl = state.activeProject.schema_json.tables.find((t) => t.id === id);
        if (tbl) { tbl.x = x; tbl.y = y; }
      }
    });
  }

  document.getElementById("addTableBtn")?.addEventListener("click", () => {
    const name = prompt("Table name (snake_case):", "invoices");
    if (!name || !state.activeProject) return;
    const schema = state.activeProject.schema_json;
    const id = `tbl_${Date.now()}`;
    schema.tables.push({
      id,
      name: name.trim(),
      x: 120 + (schema.tables.length * 40) % 260,
      y: 120 + (schema.tables.length * 35) % 200,
      columns: [
        { name: "id", type: "UUID", pk: true, nullable: false, unique: true, default: "gen_random_uuid()" },
        { name: "created_at", type: "TIMESTAMPTZ", pk: false, nullable: false, unique: false, default: "NOW()" }
      ]
    });
    state.selectedTableId = id;
    render();
  });

  document.getElementById("addColBtn")?.addEventListener("click", () => {
    const nameEl = document.getElementById("newColName");
    const typeEl = document.getElementById("newColType");
    if (!nameEl?.value.trim() || !state.activeProject) return;
    const tbl = state.activeProject.schema_json.tables.find((t) => t.id === state.selectedTableId) || state.activeProject.schema_json.tables[0];
    tbl.columns.push({ name: nameEl.value.trim(), type: typeEl.value, pk: false, nullable: true, unique: false, default: "" });
    render();
  });

  document.getElementById("saveSchemaBtn")?.addEventListener("click", async () => {
    if (!state.activeProject) return;
    const updated = await api.updateProject(state.activeProject.id, { schema_json: state.activeProject.schema_json });
    state.activeProject = updated.project;
    toast("Schema saved to database", "success");
  });

  document.getElementById("snapshotBtn")?.addEventListener("click", async () => {
    if (!state.activeProject) return;
    const label = prompt("Version label:", `v${state.versions.length + 1}`);
    const sql = generateSql(state.activeProject.schema_json, state.activeProject.dialect);
    await api.createVersion(state.activeProject.id, { label, schema_json: state.activeProject.schema_json, migration_sql: sql });
    await selectProject(state.activeProject.id);
    toast("Snapshot committed", "success");
  });
}

function render() {
  const route = getRoute();
  document.querySelectorAll(".sf-nav-link").forEach((a) => {
    a.classList.toggle("active", a.dataset.route === route);
  });

  const root = document.getElementById("viewRoot");
  if (!state.user && route !== "/login" && route !== "/signup") {
    root.innerHTML = renderAuthPage("login");
    bindPageEvents("/login");
    return;
  }

  if (route === "/login") root.innerHTML = renderAuthPage("login");
  else if (route === "/signup") root.innerHTML = renderAuthPage("signup");
  else if (route === "/studio") root.innerHTML = renderStudioPage(state);
  else if (route === "/migrations") root.innerHTML = renderMigrationsPage(state);
  else if (route === "/versions") root.innerHTML = renderVersionsPage(state);
  else root.innerHTML = renderOverviewPage(state);

  bindPageEvents(route);
  if (route === "/" || (!state.user && false)) {
    renderAnalyticsCharts(state.activeProject?.schema_json?.tables || [], state.versions);
  }
}

async function boot() {
  initTheme();
  try {
    const health = await api.health();
    state.dbMode = health.databaseMode;
    document.getElementById("dbStatusText").textContent = `DB: ${health.databaseMode}`;
  } catch {
    document.getElementById("dbStatusText").textContent = "DB: offline";
  }

  const me = await api.me();
  state.user = me.user || null;
  if (state.user) {
    await loadWorkspace();
  }
  renderHeader();
  render();
}

window.addEventListener("hashchange", render);
boot();
