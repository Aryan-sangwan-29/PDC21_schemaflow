import { Router } from "express";
import { getDatabaseMode } from "../db/store.js";
import { requireAuth } from "../middleware/auth.js";
import { signup, login, logout, me } from "../controllers/authController.js";
import {
  getProjects,
  getProject,
  addProject,
  saveProject,
  removeProject,
  getProjectVersions,
  saveProjectVersion
} from "../controllers/schemaController.js";

const router = Router();

router.get("/health", async (_req, res) => {
  const databaseMode = await getDatabaseMode();
  res.json({ ok: true, service: "PDC21_schemaflow", databaseMode, timestamp: new Date().toISOString() });
});

router.post("/auth/signup", signup);
router.post("/auth/login", login);
router.post("/auth/logout", logout);
router.get("/auth/me", me);

router.get("/projects", requireAuth, getProjects);
router.post("/projects", requireAuth, addProject);
router.get("/projects/:id", requireAuth, getProject);
router.put("/projects/:id", requireAuth, saveProject);
router.delete("/projects/:id", requireAuth, removeProject);
router.get("/projects/:id/versions", requireAuth, getProjectVersions);
router.post("/projects/:id/versions", requireAuth, saveProjectVersion);

export default router;
