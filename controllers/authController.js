import bcrypt from "bcryptjs";
import { createUser, findUserByEmail, findUserById } from "../db/store.js";
import { signSessionToken, setSessionCookie, clearSessionCookie } from "../middleware/auth.js";
import jwt from "jsonwebtoken";
import { AUTH_CONFIG } from "../config/authConfig.js";

export async function signup(req, res) {
  try {
    const { name, email, password } = req.body || {};
    if (!name || !email || !password || String(password).length < 6) {
      return res.status(400).json({ error: "Name, valid email, and password (6+ chars) are required." });
    }
    const existing = await findUserByEmail(email);
    if (existing) return res.status(409).json({ error: "An account with this email already exists." });

    const passwordHash = await bcrypt.hash(String(password), 10);
    const user = await createUser({ name, email, passwordHash });
    const token = signSessionToken(user);
    setSessionCookie(res, token);
    res.status(201).json({ user });
  } catch (err) {
    res.status(500).json({ error: err.message || "Signup failed" });
  }
}

export async function login(req, res) {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: "Email and password are required." });
    const user = await findUserByEmail(email);
    if (!user) return res.status(401).json({ error: "Invalid email or password." });
    const ok = await bcrypt.compare(String(password), user.password_hash);
    if (!ok) return res.status(401).json({ error: "Invalid email or password." });

    const safeUser = { id: user.id, name: user.name, email: user.email, created_at: user.created_at };
    const token = signSessionToken(safeUser);
    setSessionCookie(res, token);
    res.json({ user: safeUser });
  } catch (err) {
    res.status(500).json({ error: err.message || "Login failed" });
  }
}

export async function logout(_req, res) {
  clearSessionCookie(res);
  res.json({ ok: true });
}

export async function me(req, res) {
  try {
    const token = req.cookies?.[AUTH_CONFIG.cookieName];
    if (!token) return res.json({ user: null });
    const payload = jwt.verify(token, AUTH_CONFIG.jwtSecret);
    const user = await findUserById(payload.sub);
    res.json({ user: user || null });
  } catch {
    res.json({ user: null });
  }
}
