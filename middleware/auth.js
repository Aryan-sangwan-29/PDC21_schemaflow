import jwt from "jsonwebtoken";
import { AUTH_CONFIG } from "../config/authConfig.js";
import { findUserById } from "../db/store.js";

export function signSessionToken(user) {
  return jwt.sign({ sub: user.id, email: user.email }, AUTH_CONFIG.jwtSecret, { expiresIn: "7d" });
}

export function setSessionCookie(res, token) {
  res.cookie(AUTH_CONFIG.cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: AUTH_CONFIG.isProd,
    maxAge: AUTH_CONFIG.cookieMaxAgeMs,
    path: "/"
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(AUTH_CONFIG.cookieName, {
    httpOnly: true,
    sameSite: "lax",
    secure: AUTH_CONFIG.isProd,
    path: "/"
  });
}

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.[AUTH_CONFIG.cookieName];
    if (!token) return res.status(401).json({ error: "Authentication required" });
    const payload = jwt.verify(token, AUTH_CONFIG.jwtSecret);
    const user = await findUserById(payload.sub);
    if (!user) return res.status(401).json({ error: "Session expired" });
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid session" });
  }
}
