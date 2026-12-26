import express from "express";
import cookieParser from "cookie-parser";
import path from "path";
import dotenv from "dotenv";
import apiRouter from "./routes/api.js";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(express.json({ limit: "4mb" }));
app.use(cookieParser());
app.use("/api", apiRouter);
app.use(express.static(path.join(process.cwd(), "public")));

app.get("*", (_req, res) => {
  res.sendFile(path.join(process.cwd(), "public", "index.html"));
});

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`SchemaFlow (PDC21_schemaflow) running on http://localhost:${PORT}`);
  });
}

export default app;
