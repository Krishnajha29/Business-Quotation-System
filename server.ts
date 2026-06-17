import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import apiRouter from "./src/routes/api.ts";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Support base64 image uploads (for company logos and technician signatures)
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  // CORS configurations for production deployment support
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    const allowedOrigins = [
      "http://localhost:3000",
      "http://localhost:5173",
      "https://hirahardware.vercel.app",
      "https://ais-dev-s7y7qs5m7lw4ut7p4qdbbs-991443114915.asia-southeast1.run.app",
      "https://ais-pre-s7y7qs5m7lw4ut7p4qdbbs-991443114915.asia-southeast1.run.app"
    ];

    if (origin && (allowedOrigins.includes(origin) || origin.endsWith(".run.app") || origin.endsWith("vercel.app"))) {
      res.setHeader("Access-Control-Allow-Origin", origin);
    } else {
      res.setHeader("Access-Control-Allow-Origin", "https://hirahardware.vercel.app");
    }

    res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, PUT, PATCH, POST, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With");
    res.setHeader("Access-Control-Allow-Credentials", "true");

    if (req.method === "OPTIONS") {
      return res.sendStatus(204);
    }
    next();
  });

  // API router mount
  app.use("/api", apiRouter);

  // Health probe
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Vite development middleware vs Static production serving
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite development middleware integrated successfully.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Production static files serving initialized from:", distPath);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Service ingress opened. Express app running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error("Critical server bootstrap failure:", error);
});
