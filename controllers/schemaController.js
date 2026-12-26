import {
  listProjects,
  getProjectById,
  createProject,
  updateProject,
  deleteProject,
  listVersions,
  createVersion
} from "../db/store.js";

const STARTER_SCHEMA = {
  tables: [
    {
      id: "tbl_users",
      name: "users",
      x: 80,
      y: 90,
      columns: [
        { name: "id", type: "UUID", pk: true, nullable: false, unique: true, default: "gen_random_uuid()" },
        { name: "full_name", type: "TEXT", pk: false, nullable: false, unique: false, default: "" },
        { name: "email", type: "TEXT", pk: false, nullable: false, unique: true, default: "" },
        { name: "created_at", type: "TIMESTAMPTZ", pk: false, nullable: false, unique: false, default: "NOW()" }
      ]
    },
    {
      id: "tbl_workspaces",
      name: "workspaces",
      x: 420,
      y: 90,
      columns: [
        { name: "id", type: "UUID", pk: true, nullable: false, unique: true, default: "gen_random_uuid()" },
        { name: "owner_id", type: "UUID", pk: false, nullable: false, unique: false, default: "" },
        { name: "name", type: "TEXT", pk: false, nullable: false, unique: false, default: "" },
        { name: "plan", type: "TEXT", pk: false, nullable: false, unique: false, default: "'free'" }
      ]
    },
    {
      id: "tbl_events",
      name: "schema_events",
      x: 250,
      y: 340,
      columns: [
        { name: "id", type: "BIGSERIAL", pk: true, nullable: false, unique: true, default: "" },
        { name: "workspace_id", type: "UUID", pk: false, nullable: false, unique: false, default: "" },
        { name: "action", type: "TEXT", pk: false, nullable: false, unique: false, default: "" },
        { name: "payload", type: "JSONB", pk: false, nullable: true, unique: false, default: "'{}'::jsonb" }
      ]
    }
  ],
  relations: [
    { id: "rel_1", fromTable: "workspaces", fromCol: "owner_id", toTable: "users", toCol: "id", type: "1:N" },
    { id: "rel_2", fromTable: "schema_events", fromCol: "workspace_id", toTable: "workspaces", toCol: "id", type: "1:N" }
  ]
};

export async function getProjects(req, res) {
  let projects = await listProjects(req.user.id);
  if (projects.length === 0) {
    const seeded = await createProject({
      userId: req.user.id,
      name: "SaaS Starter Schema",
      description: "Core users, workspaces, and audit events starter diagram.",
      dialect: "postgresql",
      schemaJson: STARTER_SCHEMA
    });
    projects = [seeded];
  }
  res.json({ projects });
}

export async function getProject(req, res) {
  const project = await getProjectById(req.params.id, req.user.id);
  if (!project) return res.status(404).json({ error: "Project not found" });
  const versions = await listVersions(project.id, req.user.id);
  res.json({ project, versions });
}

export async function addProject(req, res) {
  const { name, description, dialect, schema_json } = req.body || {};
  if (!name) return res.status(400).json({ error: "Project name is required." });
  const project = await createProject({
    userId: req.user.id,
    name: String(name).trim(),
    description: description || "",
    dialect: dialect || "postgresql",
    schemaJson: schema_json || STARTER_SCHEMA
  });
  res.status(201).json({ project });
}

export async function saveProject(req, res) {
  const { name, description, dialect, schema_json } = req.body || {};
  const project = await updateProject({
    id: req.params.id,
    userId: req.user.id,
    name,
    description,
    dialect,
    schemaJson: schema_json
  });
  if (!project) return res.status(404).json({ error: "Project not found" });
  res.json({ project });
}

export async function removeProject(req, res) {
  await deleteProject(req.params.id, req.user.id);
  res.json({ ok: true });
}

export async function getProjectVersions(req, res) {
  const project = await getProjectById(req.params.id, req.user.id);
  if (!project) return res.status(404).json({ error: "Project not found" });
  const versions = await listVersions(project.id, req.user.id);
  res.json({ versions });
}

export async function saveProjectVersion(req, res) {
  const project = await getProjectById(req.params.id, req.user.id);
  if (!project) return res.status(404).json({ error: "Project not found" });
  const { label, schema_json, migration_sql } = req.body || {};
  const version = await createVersion({
    projectId: project.id,
    userId: req.user.id,
    label,
    schemaJson: schema_json || project.schema_json,
    migrationSql: migration_sql || ""
  });
  res.status(201).json({ version });
}
