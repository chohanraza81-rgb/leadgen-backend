import express from "express";
import cors from "cors";
import configRoutes from "./routes/config";
import statsRoutes from "./routes/stats";
import searchRoutes from "./routes/search";
import leadsRoutes from "./routes/leads";
import followupsRoutes from "./routes/followups";
import outreachRoutes from "./routes/outreach";
import exportRoutes from "./routes/export";
import { errorHandler } from "./middleware/error";

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: "2mb" }));

  app.get("/health", (_req, res) => res.json({ ok: true }));

  app.use("/api/config", configRoutes);
  app.use("/api/stats", statsRoutes);
  app.use("/api/search", searchRoutes);
  app.use("/api/leads", leadsRoutes);
  app.use("/api/followups", followupsRoutes);
  app.use("/api/outreach", outreachRoutes);
  app.use("/api/export", exportRoutes);

  app.use(errorHandler);
  return app;
}
