import { escapeHtml } from "./ui.js";
import { generateSql, diffSchemas } from "./diffEngine.js";

export function renderAuthPage(mode = "login") {
  const isSignup = mode === "signup";
  return `
    <section class="sf-anim">
      <div class="sf-page-head">
        <div>
          <h1>${isSignup ? "Create SchemaFlow Account" : "Sign In to SchemaFlow"}</h1>
          <p>JWT cookie authentication with per-user PostgreSQL schema projects.</p>
        </div>
      </div>
      <form id="authForm" class="sf-auth-box">
        ${isSignup ? `<div class="sf-field"><label>Full Name</label><input class="sf-input" name="name" required placeholder="Aryan Sangwan" /></div>` : ""}
        <div class="sf-field"><label>Email</label><input class="sf-input" type="email" name="email" required placeholder="you@example.com" /></div>
        <div class="sf-field"><label>Password</label><input class="sf-input" type="password" name="password" required minlength="6" placeholder="••••••" /></div>
        <button class="sf-btn sf-btn-primary" type="submit">${isSignup ? "Sign Up" : "Log In"}</button>
        <a href="#/${isSignup ? "login" : "signup"}" class="sf-muted">${isSignup ? "Already have an account? Log in" : "Need an account? Sign up"}</a>
      </form>
    </section>
  `;
}

export function renderOverviewPage(state) {
  const schema = state.activeProject?.schema_json || { tables: [], relations: [] };
  const totalCols = (schema.tables || []).reduce((acc, t) => acc + (t.columns || []).length, 0);

  return `
    <section class="sf-anim">
      <div class="sf-page-head">
        <div>
          <h1>Schema Architecture Overview</h1>
          <p>Visual ER modeling, SQL migration diffing, and versioned snapshots backed by Neon PostgreSQL.</p>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button class="sf-btn" id="newProjectBtn">+ New Schema</button>
          <a href="#/studio" class="sf-btn sf-btn-primary">Open ER Studio</a>
        </div>
      </div>

      <div class="sf-kpis">
        <div class="sf-kpi"><div class="sf-kpi-label">Projects</div><div class="sf-kpi-val">${state.projects.length}</div></div>
        <div class="sf-kpi"><div class="sf-kpi-label">Tables</div><div class="sf-kpi-val">${(schema.tables || []).length}</div></div>
        <div class="sf-kpi"><div class="sf-kpi-label">Columns</div><div class="sf-kpi-val">${totalCols}</div></div>
        <div class="sf-kpi"><div class="sf-kpi-label">Versions</div><div class="sf-kpi-val">${state.versions.length}</div></div>
      </div>

      <div class="sf-section">
        <h2 class="sf-section-title">Telemetry &amp; Growth Graphs</h2>
        <p class="sf-section-sub">Live column density per table and snapshot progression.</p>
        <div class="sf-grid-2">
          <div><div class="sf-muted sf-mono" style="margin-bottom:8px;">Columns per Table</div><div class="sf-chart-wrap"><canvas id="colsPerTableChart"></canvas></div></div>
          <div><div class="sf-muted sf-mono" style="margin-bottom:8px;">Version Table Count</div><div class="sf-chart-wrap"><canvas id="versionsTrendChart"></canvas></div></div>
        </div>
      </div>

      <div class="sf-section">
        <h2 class="sf-section-title">Your Schema Projects</h2>
        <table class="sf-table">
          <thead><tr><th>Name</th><th>Dialect</th><th>Tables</th><th>Actions</th></tr></thead>
          <tbody>
            ${state.projects
              .map(
                (p) => `
                <tr>
                  <td><strong>${escapeHtml(p.name)}</strong><div class="sf-muted">${escapeHtml(p.description || "")}</div></td>
                  <td class="sf-mono">${escapeHtml(p.dialect || "postgresql")}</td>
                  <td class="sf-mono">${(p.schema_json?.tables || []).length}</td>
                  <td>
                    <button class="sf-btn sf-btn-sm" data-select-project="${escapeHtml(p.id)}">Load</button>
                    <button class="sf-btn sf-btn-sm" data-delete-project="${escapeHtml(p.id)}">Delete</button>
                  </td>
                </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

export function renderStudioPage(state) {
  const project = state.activeProject;
  const schema = project?.schema_json || { tables: [], relations: [] };
  const selected = (schema.tables || []).find((t) => t.id === state.selectedTableId) || schema.tables?.[0];

  return `
    <section class="sf-anim">
      <div class="sf-page-head">
        <div>
          <h1>Interactive ER Studio</h1>
          <p>Drag table nodes, add columns, link foreign keys, and persist snapshots to PostgreSQL.</p>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button class="sf-btn" id="addTableBtn">+ Add Table</button>
          <button class="sf-btn sf-btn-primary" id="saveSchemaBtn">Save Schema</button>
          <button class="sf-btn" id="snapshotBtn">Commit Version</button>
        </div>
      </div>

      <div class="sf-section">
        <h2 class="sf-section-title">Canvas</h2>
        <div id="erCanvasHost"></div>
      </div>

      ${
        selected
          ? `
        <div class="sf-section">
          <h2 class="sf-section-title">Selected Table: <span class="sf-mono">${escapeHtml(selected.name)}</span></h2>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
            <input id="newColName" class="sf-input" placeholder="column_name" />
            <select id="newColType" class="sf-select">
              <option value="TEXT">TEXT</option>
              <option value="UUID">UUID</option>
              <option value="INTEGER">INTEGER</option>
              <option value="BOOLEAN">BOOLEAN</option>
              <option value="JSONB">JSONB</option>
              <option value="TIMESTAMPTZ">TIMESTAMPTZ</option>
            </select>
            <button class="sf-btn sf-btn-sm" id="addColBtn">Add Column</button>
          </div>
          <table class="sf-table">
            <thead><tr><th>Column</th><th>Type</th><th>Constraints</th></tr></thead>
            <tbody>
              ${(selected.columns || [])
                .map(
                  (c) => `
                  <tr>
                    <td class="sf-mono">${escapeHtml(c.name)}</td>
                    <td class="sf-mono">${escapeHtml(c.type)}</td>
                    <td>${c.pk ? '<span class="sf-badge sf-badge-ok">PK</span> ' : ""}${c.unique ? '<span class="sf-badge">UNIQUE</span>' : ""}</td>
                  </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>`
          : ""
      }
    </section>
  `;
}

export function renderMigrationsPage(state) {
  const schema = state.activeProject?.schema_json || { tables: [], relations: [] };
  const prevSchema = state.versions[0]?.schema_json || schema;
  const diff = diffSchemas(prevSchema, schema);
  const fullSql = generateSql(schema, state.activeProject?.dialect || "postgresql");

  return `
    <section class="sf-anim">
      <div class="sf-page-head">
        <div>
          <h1>Migrations &amp; Diff Engine</h1>
          <p>Compare current canvas against the latest saved version and inspect destructive warnings.</p>
        </div>
      </div>

      <div class="sf-section">
        <h2 class="sf-section-title">Safety Warnings</h2>
        ${
          diff.warnings.length
            ? diff.warnings.map((w) => `<div class="sf-badge sf-badge-warn" style="margin-right:8px;margin-bottom:6px;">${escapeHtml(w)}</div>`).join("")
            : `<p class="sf-muted">No destructive changes detected.</p>`
        }
      </div>

      <div class="sf-section">
        <h2 class="sf-section-title">Incremental Migration Diff</h2>
        <pre class="sf-code">${escapeHtml(diff.migrationSql)}</pre>
      </div>

      <div class="sf-section">
        <h2 class="sf-section-title">Full DDL Script</h2>
        <pre class="sf-code">${escapeHtml(fullSql)}</pre>
      </div>
    </section>
  `;
}

export function renderVersionsPage(state) {
  return `
    <section class="sf-anim">
      <div class="sf-page-head">
        <div>
          <h1>Version History</h1>
          <p>Immutable snapshots stored for <span class="sf-mono">${escapeHtml(state.activeProject?.name || "Project")}</span>.</p>
        </div>
      </div>
      <table class="sf-table">
        <thead><tr><th>Version</th><th>Label</th><th>Tables</th><th>Created</th></tr></thead>
        <tbody>
          ${
            state.versions.length
              ? state.versions
                  .map(
                    (v) => `
                    <tr>
                      <td class="sf-mono">v${v.version_number}</td>
                      <td>${escapeHtml(v.label)}</td>
                      <td class="sf-mono">${(v.schema_json?.tables || []).length}</td>
                      <td class="sf-muted">${escapeHtml(new Date(v.created_at).toLocaleString())}</td>
                    </tr>`
                  )
                  .join("")
              : `<tr><td colspan="4" class="sf-muted">No snapshots committed yet.</td></tr>`
          }
        </tbody>
      </table>
    </section>
  `;
}
