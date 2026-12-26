# SchemaFlow (`PDC21_schemaflow`)

A visual database schema designer, incremental SQL migration diff engine, and versioned ER modeling platform built with Node.js, Express, Neon PostgreSQL, and Vercel.

---

## 1. Problem Statement (Real-Life Scenario)

Imagine a startup team building a SaaS application. Early on, developers manually write `CREATE TABLE` and `ALTER TABLE` scripts in scattered `.sql` files. As the product grows:

- A developer renames or drops a column in staging without realizing production data depends on it — leading to **accidental data loss or broken queries**.
- New teammates have **no single visual source of truth** to understand how `users`, `workspaces`, `events`, or `invoices` relate to one another.
- Comparing yesterday's schema with today's changes becomes a **manual, error-prone process**, especially when tracking foreign key constraints across multiple tables.

In short, raw SQL scripts are hard to visualize, easy to misread, and risky to evolve without versioned diffs and safety warnings.

---

## 2. Live Hosted Link (Vercel)

- **Production App:** https://pdc-21-schemaflow.vercel.app/
---

## 3. The Solution

**SchemaFlow (`PDC21_schemaflow`)** replaces fragile, manual schema tracking with a browser-based, database-backed workspace that requires zero OS or filesystem permissions:

- **Interactive ER Studio:** Drag-and-drop table nodes, inspect columns and constraints (`PK`, `UNIQUE`, `NOT NULL`, defaults), and visualize foreign key relationships (`1:N`) on a clean canvas.
- **Canonical JSON → SQL Pipeline:** Every edit updates a single structured JSON schema that drives both the visual diagram and live PostgreSQL / MySQL DDL generation.
- **Versioned Snapshots:** Commit immutable schema snapshots (`v1`, `v2`, ...) directly into **Neon PostgreSQL**.
- **Diff & Safety Engine:** Compare the active canvas against the latest saved version to generate incremental `ALTER TABLE` migrations and highlight destructive operations (`DROP TABLE`, `DROP COLUMN`, type changes).
- **Analytics & Multi-Theme UI:** Flat SaaS interface featuring **Chart.js** graphs (column density & version growth), a 3-color **Emerald + Amber + Coral** palette, and persistent **Dark / Light mode**.
- **Secure Auth:** Per-user workspaces protected by `bcryptjs` password hashing and `HttpOnly` JWT session cookies.

---

## 4. Folder & File Structure

```text
PDC21_schemaflow/
├── api/
│   └── index.js                # Vercel serverless entry point exporting Express app
├── config/
│   └── authConfig.js           # JWT secret, cookie name, and environment config
├── controllers/
│   ├── authController.js       # Signup, login, logout, and current-user (/me) handlers
│   └── schemaController.js     # CRUD for projects, starter schema seeding, and versions
├── db/
│   ├── pool.js                 # Neon PostgreSQL connection pool & schema initializer
│   ├── schema.sql              # DDL for sf_users, sf_projects, and sf_versions tables
│   └── store.js                # Data access layer (Postgres + safe in-memory fallback)
├── middleware/
│   └── auth.js                 # JWT signing, cookie helpers, and requireAuth guard
├── routes/
│   └── api.js                  # REST API routes (/health, /auth/*, /projects/*)
├── public/
│   ├── index.html              # App shell, header, subbar, footer & Chart.js CDN
│   ├── css/
│   │   └── styles.css          # 3-color theme (Emerald/Amber/Coral), dark/light mode, layout
│   └── js/
│       ├── apiClient.js        # Fetch wrapper with credentials: "include"
│       ├── app.js              # Boot sequence, state management, event bindings & theme toggle
│       ├── charts.js           # Chart.js bar (columns/table) & line (version trend) graphs
│       ├── diagram.js          # Interactive draggable ER node & SVG edge renderer
│       ├── diffEngine.js       # DDL generator & version-to-version diff/warning engine
│       ├── pages.js            # View templates (Overview, Studio, Migrations, Versions, Auth)
│       ├── router.js           # Hash-based multi-page client router
│       └── ui.js               # HTML escaping helper & toast notifications
├── .env.example                # Environment variable template
├── .gitignore                  # Ignored files (node_modules, .env, .vercel)
├── package.json                # Project metadata, scripts, and dependencies
├── server.js                   # Express app setup, static serving, and local listener
├── vercel.json                 # Vercel routing rewrites (/api/* and SPA fallback)
└── README.md                   # Project documentation

```
## 5. How It Works (Detailed Working Flow)

1. **Authentication & Session:** Users sign up or log in through `/api/auth/signup` or `/api/auth/login`. Passwords are salted and hashed with `bcryptjs`. The server issues a signed JWT stored in an `HttpOnly`, `SameSite=Lax` cookie so every `/api/projects/*` request is securely authenticated.
2. **Automatic Starter Schema:** When a newly registered user opens the workspace or clicks **+ New Schema**, the backend seeds a ready-to-test relational schema containing `users`, `workspaces`, and `schema_events` along with two pre-wired `1:N` foreign key relations (`workspaces.owner_id` → `users.id` and `schema_events.workspace_id` → `workspaces.id`).
3. **Interactive ER Canvas (`#/studio`):** `diagram.js` renders each table as a draggable node and draws cubic Bézier SVG edges for foreign key relationships. Dragging a node updates its `(x, y)` coordinates in the schema JSON. Users can add new tables and columns directly from the studio panel.
4. **Persistence & Neon PostgreSQL:** Clicking **Save Schema** sends a `PUT /api/projects/:id` request. `db/store.js` stores the full `schema_json` inside Neon PostgreSQL as `JSONB`. On first connection, `db/pool.js` automatically runs `db/schema.sql` to initialize `sf_users`, `sf_projects`, and `sf_versions`. (If `DATABASE_URL` is absent locally, it falls back cleanly to an in-memory store.)
5. **Version Snapshots (`#/versions`):** Clicking **Commit Version** calls `POST /api/projects/:id/versions`, saving an immutable snapshot with an auto-incremented `version_number` (`v1`, `v2`, ...), label, `schema_json`, and generated SQL.
6. **Diff & Migration Engine (`#/migrations`):** `diffEngine.js` compares the current working schema against the latest committed snapshot to identify:
   - Added Tables & Columns (`CREATE TABLE`, `ALTER TABLE ... ADD COLUMN`)
   - Type Changes (`ALTER_TYPE` with casting warning)
   - Destructive Drops (`DROP TABLE` / `DROP COLUMN` commented out with explicit warnings)
7. **Analytics & Overview (`#/`):** The Overview page calculates live KPIs (Projects, Tables, Columns, Versions) and renders two Chart.js visualizations: a bar chart of Columns per Table and a line chart of Version Table Count.

---

## 6. Tech Stack

- **Backend & API:** Node.js (ES Modules), Express.js
- **Database:** Neon PostgreSQL (`pg` serverless-compatible connection pool with `JSONB` storage)
- **Authentication:** JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `cookie-parser` (`HttpOnly` cookies)
- **Frontend:** Vanilla JavaScript (ES Modules), HTML5, CSS3 (Custom Properties, Grid/Flexbox, CSS Animations, Dark/Light Theme)
- **Visualization:** Custom SVG + HTML Draggable ER Engine, Chart.js v4.4.7
- **Deployment & Hosting:** Vercel Serverless Functions (`api/index.js` + `vercel.json`), GitHub

---

## 7. Dependencies

From `package.json`:

| Package | Version | Purpose |
| :--- | :--- | :--- |
| `express` | `^4.21.2` | Web server, middleware, and REST API routing |
| `pg` | `^8.13.1` | PostgreSQL client and connection pooling for Neon DB |
| `bcryptjs` | `^2.4.3` | Secure password hashing and comparison |
| `jsonwebtoken` | `^9.0.2` | Signing and verifying JWT session tokens |
| `cookie-parser` | `^1.4.7` | Parsing `HttpOnly` authentication cookies |
| `dotenv` | `^16.4.7` | Loading environment variables from `.env` |

