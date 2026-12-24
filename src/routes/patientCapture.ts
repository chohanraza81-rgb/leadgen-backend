import { Router } from "express";
import { z } from "zod";
import { validateBody } from "../middleware/validate";
import { Lead } from "../models/Lead";
import { GbpAudit } from "../models/GbpAudit";
import { CompetitorReport } from "../models/CompetitorReport";
import { SeoContent } from "../models/SeoContent";
import { runGbpAudit } from "../services/gbpAudit";
import { runCompetitorAnalysis } from "../services/competitorAnalysis";
import { generateSeoContent } from "../services/seoContent";
import {
  addReviewRequest,
  getReviewRequests,
  markReviewSent,
  markReviewCompleted,
} from "../services/reviewGenerator";
import { isSerpApiConfigured } from "../config/env";

const router = Router();

// ===== GBP AUDIT =====

router.post("/gbp-audit/:leadId", async (req, res, next) => {
  try {
    if (!isSerpApiConfigured()) {
      return res.status(400).json({
        error: "SerpApi key is not configured.",
      });
    }
    const result = await runGbpAudit(req.params.leadId);
    res.json(result);
  } catch (e: any) {
    if (e?.response?.status === 429) {
      return res.status(429).json({ error: "SerpApi quota exceeded." });
    }
    next(e);
  }
});

router.get("/gbp-audit/:leadId", async (req, res, next) => {
  try {
    const audit = await GbpAudit.findOne({ leadId: req.params.leadId }).lean();
    res.json({ audit });
  } catch (e) {
    next(e);
  }
});

// ===== COMPETITOR ANALYSIS =====

router.post("/competitors/:leadId", async (req, res, next) => {
  try {
    if (!isSerpApiConfigured()) {
      return res.status(400).json({
        error: "SerpApi key is not configured.",
      });
    }
    const result = await runCompetitorAnalysis(req.params.leadId);
    res.json(result);
  } catch (e: any) {
    if (e?.response?.status === 429) {
      return res.status(429).json({ error: "SerpApi quota exceeded." });
    }
    next(e);
  }
});

router.get("/competitors/:leadId", async (req, res, next) => {
  try {
    const report = await CompetitorReport.findOne({
      leadId: req.params.leadId,
    }).lean();
    res.json({ report });
  } catch (e) {
    next(e);
  }
});

// ===== SEO CONTENT =====

router.post("/seo-content/:leadId", async (req, res, next) => {
  try {
    if (!isSerpApiConfigured()) {
      return res.status(400).json({
        error: "SerpApi key is not configured.",
      });
    }
    const result = await generateSeoContent(req.params.leadId);
    res.json({ items: result });
  } catch (e: any) {
    next(e);
  }
});

router.get("/seo-content/:leadId", async (req, res, next) => {
  try {
    const items = await SeoContent.find({ leadId: req.params.leadId })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ items });
  } catch (e) {
    next(e);
  }
});

// ===== REVIEW REQUESTS =====

const reviewSchema = z.object({
  patientName: z.string().min(1),
  patientPhone: z.string().min(1),
});

router.post(
  "/reviews/:leadId",
  validateBody(reviewSchema),
  async (req, res, next) => {
    try {
      const reqObj = await addReviewRequest(
        String(req.params.leadId),
        req.body.patientName,
        req.body.patientPhone
      );
      res.json(reqObj);
    } catch (e) {
      next(e);
    }
  }
);

router.get("/reviews/:leadId", async (req, res, next) => {
  try {
    const items = await getReviewRequests(req.params.leadId);
    res.json({ items });
  } catch (e) {
    next(e);
  }
});

router.patch("/reviews/:id/sent", async (req, res, next) => {
  try {
    const item = await markReviewSent(req.params.id);
    res.json(item);
  } catch (e) {
    next(e);
  }
});

router.patch("/reviews/:id/completed", async (req, res, next) => {
  try {
    const item = await markReviewCompleted(req.params.id);
    res.json(item);
  } catch (e) {
    next(e);
  }
});

// ===== FULL CAPTURE (one-click) =====

router.post("/full/:leadId", async (req, res, next) => {
  try {
    if (!isSerpApiConfigured()) {
      return res.status(400).json({
        error: "SerpApi key is not configured.",
      });
    }
    const lead = await Lead.findById(req.params.leadId);
    if (!lead) return res.status(404).json({ error: "Lead not found" });

    const [gbp, competitors, seo] = await Promise.all([
      runGbpAudit(req.params.leadId).catch(() => null),
      runCompetitorAnalysis(req.params.leadId).catch(() => null),
      generateSeoContent(req.params.leadId).catch(() => []),
    ]);

    res.json({ gbp, competitors, seo });
  } catch (e) {
    next(e);
  }
});

export default router;
