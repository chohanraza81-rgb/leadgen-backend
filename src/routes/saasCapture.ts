import { Router } from "express";
import { z } from "zod";
import { validateBody } from "../middleware/validate";
import {
  searchSaasCompetitors,
  searchSaasContentQueries,
  getSaasHistory,
  deleteSaasHistoryItem,
  clearSaasHistory,
} from "../services/saasCapture";
import { analyzeCompetitors } from "../services/competitorAnalyzer";
import { ContentAnalysis } from "../models/ContentAnalysis";
import { isSerpApiConfigured } from "../config/env";

const router = Router();

const competitorSchema = z.object({
  category: z.string().min(1),
});

const contentSchema = z.object({
  toolName: z.string().min(1),
});

const analyzeSchema = z.object({
  urls: z.array(z.string().url()).min(1).max(10),
  query: z.string().optional(),
});

router.post(
  "/competitors",
  validateBody(competitorSchema),
  async (req, res, next) => {
    try {
      if (!isSerpApiConfigured()) {
        return res.status(400).json({ error: "SerpApi key missing" });
      }
      const result = await searchSaasCompetitors(req.body.category);
      res.json(result);
    } catch (e: any) {
      if (e?.response?.status === 429) {
        return res.status(429).json({ error: "SerpApi quota exceeded" });
      }
      next(e);
    }
  }
);

router.post(
  "/content",
  validateBody(contentSchema),
  async (req, res, next) => {
    try {
      if (!isSerpApiConfigured()) {
        return res.status(400).json({ error: "SerpApi key missing" });
      }
      const result = await searchSaasContentQueries(req.body.toolName);
      res.json({ queries: result });
    } catch (e: any) {
      if (e?.response?.status === 429) {
        return res.status(429).json({ error: "SerpApi quota exceeded" });
      }
      if (e?.message) {
        return res.status(400).json({ error: e.message });
      }
      next(e);
    }
  }
);

router.post(
  "/analyze",
  validateBody(analyzeSchema),
  async (req, res, next) => {
    try {
      const result = await analyzeCompetitors(
        req.body.urls,
        req.body.query
      );
      res.json(result);
    } catch (e) {
      next(e);
    }
  }
);

router.get("/history", async (req, res, next) => {
  try {
    const limit = Math.min(
      50,
      Math.max(1, parseInt(String(req.query.limit || "20")))
    );
    const result = await getSaasHistory(limit);
    res.json(result);
  } catch (e) {
    next(e);
  }
});

router.delete("/history/:type/:id", async (req, res, next) => {
  try {
    const { type, id } = req.params;
    if (type !== "competitor" && type !== "content") {
      return res.status(400).json({ error: "Invalid type" });
    }
    const result = await deleteSaasHistoryItem(
      type as "competitor" | "content",
      id
    );
    res.json(result);
  } catch (e: any) {
    next(e);
  }
});

router.delete("/history", async (_req, res, next) => {
  try {
    const result = await clearSaasHistory();
    res.json(result);
  } catch (e) {
    next(e);
  }
});

router.get("/analyses", async (req, res, next) => {
  try {
    const limit = Math.min(
      20,
      Math.max(1, parseInt(String(req.query.limit || "10")))
    );
    const analyses = await ContentAnalysis.find()
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    res.json({ analyses });
  } catch (e) {
    next(e);
  }
});

export default router;
