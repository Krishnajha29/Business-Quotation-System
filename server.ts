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
