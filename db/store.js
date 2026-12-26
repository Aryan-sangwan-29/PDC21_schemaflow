import crypto from "crypto";
import { pool, hasDatabaseUrl, initDatabase } from "./pool.js";

const mem = {
  users: new Map(),
  projects: new Map(),
  versions: new Map()
};

function newId(prefix) {
  return `${prefix}_${crypto.randomBytes(8).toString("hex")}`;
}

export async function getDatabaseMode() {
  if (!hasDatabaseUrl) return "memory-fallback";
  try {
    await initDatabase();
    await pool.query("SELECT 1");
    return "neon-postgres";
  } catch {
    return "postgres-error";
  }
}

export async function findUserByEmail(email) {
  const normalized = email.toLowerCase().trim();
  if (hasDatabaseUrl) {
    await initDatabase();
    const { rows } = await pool.query("SELECT * FROM sf_users WHERE email = $1 LIMIT 1", [normalized]);
    return rows[0] || null;
  }
  for (const u of mem.users.values()) {
    if (u.email === normalized) return u;
  }
  return null;
}

export async function findUserById(id) {
  if (hasDatabaseUrl) {
    await initDatabase();
    const { rows } = await pool.query("SELECT id, name, email, created_at FROM sf_users WHERE id = $1 LIMIT 1", [id]);
    return rows[0] || null;
  }
  const u = mem.users.get(id);
  return u ? { id: u.id, name: u.name, email: u.email, created_at: u.created_at } : null;
}

export async function createUser({ name, email, passwordHash }) {
  const id = newId("usr");
  const normalized = email.toLowerCase().trim();
  const created_at = new Date().toISOString();
  if (hasDatabaseUrl) {
    await initDatabase();
    const { rows } = await pool.query(
      "INSERT INTO sf_users (id, name, email, password_hash) VALUES ($1, $2, $3, $4) RETURNING id, name, email, created_at",
      [id, name.trim(), normalized, passwordHash]
    );
    return rows[0];
  }
  const user = { id, name: name.trim(), email: normalized, password_hash: passwordHash, created_at };
  mem.users.set(id, user);
  return { id, name: user.name, email: user.email, created_at };
}

export async function listProjects(userId) {
  if (hasDatabaseUrl) {
    await initDatabase();
    const { rows } = await pool.query(
      "SELECT * FROM sf_projects WHERE user_id = $1 ORDER BY updated_at DESC",
      [userId]
    );
    return rows;
  }
  return [...mem.projects.values()]
    .filter((p) => p.user_id === userId)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

export async function getProjectById(id, userId) {
  if (hasDatabaseUrl) {
    await initDatabase();
    const { rows } = await pool.query(
      "SELECT * FROM sf_projects WHERE id = $1 AND user_id = $2 LIMIT 1",
      [id, userId]
    );
    return rows[0] || null;
  }
  const p = mem.projects.get(id);
  return p && p.user_id === userId ? p : null;
}

export async function createProject({ userId, name, description, dialect, schemaJson }) {
  const id = newId("prj");
  const now = new Date().toISOString();
  if (hasDatabaseUrl) {
    await initDatabase();
    const { rows } = await pool.query(
      `INSERT INTO sf_projects (id, user_id, name, description, dialect, schema_json, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $7) RETURNING *`,
      [id, userId, name, description || "", dialect || "postgresql", JSON.stringify(schemaJson), now]
    );
    return rows[0];
  }
  const project = { id, user_id: userId, name, description: description || "", dialect: dialect || "postgresql", schema_json: schemaJson, created_at: now, updated_at: now };
  mem.projects.set(id, project);
  return project;
}

export async function updateProject({ id, userId, name, description, dialect, schemaJson }) {
  const now = new Date().toISOString();
  if (hasDatabaseUrl) {
    await initDatabase();
    const { rows } = await pool.query(
      `UPDATE sf_projects
       SET name = COALESCE($3, name),
           description = COALESCE($4, description),
           dialect = COALESCE($5, dialect),
           schema_json = COALESCE($6::jsonb, schema_json),
           updated_at = $7
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [id, userId, name ?? null, description ?? null, dialect ?? null, schemaJson ? JSON.stringify(schemaJson) : null, now]
    );
    return rows[0] || null;
  }
  const existing = mem.projects.get(id);
  if (!existing || existing.user_id !== userId) return null;
  const updated = {
    ...existing,
    name: name ?? existing.name,
    description: description ?? existing.description,
    dialect: dialect ?? existing.dialect,
    schema_json: schemaJson ?? existing.schema_json,
    updated_at: now
  };
  mem.projects.set(id, updated);
  return updated;
}

export async function deleteProject(id, userId) {
  if (hasDatabaseUrl) {
    await initDatabase();
    await pool.query("DELETE FROM sf_projects WHERE id = $1 AND user_id = $2", [id, userId]);
    return true;
  }
  const p = mem.projects.get(id);
  if (p && p.user_id === userId) {
    mem.projects.delete(id);
    for (const [vid, v] of mem.versions.entries()) {
      if (v.project_id === id) mem.versions.delete(vid);
    }
  }
  return true;
}

export async function listVersions(projectId, userId) {
  if (hasDatabaseUrl) {
    await initDatabase();
    const { rows } = await pool.query(
      "SELECT * FROM sf_versions WHERE project_id = $1 AND user_id = $2 ORDER BY version_number DESC",
      [projectId, userId]
    );
    return rows;
  }
  return [...mem.versions.values()]
    .filter((v) => v.project_id === projectId && v.user_id === userId)
    .sort((a, b) => b.version_number - a.version_number);
}

export async function createVersion({ projectId, userId, label, schemaJson, migrationSql }) {
  const existing = await listVersions(projectId, userId);
  const versionNumber = existing.length ? existing[0].version_number + 1 : 1;
  const id = newId("ver");
  const created_at = new Date().toISOString();
  if (hasDatabaseUrl) {
    await initDatabase();
    const { rows } = await pool.query(
      `INSERT INTO sf_versions (id, project_id, user_id, version_number, label, schema_json, migration_sql)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7) RETURNING *`,
      [id, projectId, userId, versionNumber, label || `v${versionNumber}`, JSON.stringify(schemaJson), migrationSql || ""]
    );
    return rows[0];
  }
  const ver = { id, project_id: projectId, user_id: userId, version_number: versionNumber, label: label || `v${versionNumber}`, schema_json: schemaJson, migration_sql: migrationSql || "", created_at };
  mem.versions.set(id, ver);
  return ver;
}
