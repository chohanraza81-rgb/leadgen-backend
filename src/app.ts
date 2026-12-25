import express from "express";
import cors from "cors";
import path from "path";
import configRoutes from "./routes/config";
import statsRoutes from "./routes/stats";
import searchRoutes from "./routes/search";
import leadsRoutes from "./routes/leads";
import followupsRoutes from "./routes/followups";
import outreachRoutes from "./routes/outreach";
import exportRoutes from "./routes/export";
import emailRoutes from "./routes/email";
import uploadRoutes from "./routes/upload";
import patientCaptureRoutes from "./routes/patientCapture";
import saasCaptureRoutes from "./routes/saasCapture";
import { errorHandler } from "./middleware/error";

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: "5mb" }));

  app.get("/health", (_req, res) => res.json({ ok: true }));

  app.use(
    "/uploads",
    express.static(path.resolve(process.cwd(), "uploads"))
  );

  app.use("/api/config", configRoutes);
  app.use("/api/stats", statsRoutes);
  app.use("/api/search", searchRoutes);
  app.use("/api/leads", leadsRoutes);
  app.use("/api/followups", followupsRoutes);
  app.use("/api/outreach", outreachRoutes);
  app.use("/api/export", exportRoutes);
  app.use("/api/email", emailRoutes);
  app.use("/api/upload", uploadRoutes);
  app.use("/api/patient-capture", patientCaptureRoutes);
  app.use("/api/saas-capture", saasCaptureRoutes);

  app.use(errorHandler);
  return app;
}
