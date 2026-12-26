import dotenv from "dotenv";
dotenv.config();

export const AUTH_CONFIG = {
  jwtSecret: process.env.JWT_SECRET || "schemaflow_dev_secret_change_in_prod_9x7k2m",
  cookieName: process.env.SESSION_COOKIE_NAME || "schemaflow_session",
  cookieMaxAgeMs: 7 * 24 * 60 * 60 * 1000,
  isProd: process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL)
};
