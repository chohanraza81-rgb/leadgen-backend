import { Router } from "express";
import { z } from "zod";
import { Lead } from "../models/Lead";
import { validateBody } from "../middleware/validate";
import { generateOutreach } from "../services/gemini";
import { isGeminiConfigured } from "../config/env";

const router = Router();

const schema = z.object({
  leadId: z.string(),
  style: z.enum(["short", "friendly", "professional"]),
  language: z.enum(["en", "ur"]),
});

router.post("/", validateBody(schema), async (req, res, next) => {
  try {
    if (!isGeminiConfigured()) {
      return res.status(400).json({
        error: "Gemini API key is not configured. Add GEMINI_API_KEY in backend .env.",
      });
    }
    const lead = await Lead.findById(req.body.leadId);
    if (!lead) return res.status(404).json({ error: "Lead not found" });

    const message = await generateOutreach(
      {
        businessName: lead.name,
        city: lead.city,
        rating: lead.rating,
        hasWebsite: !!lead.website,
      },
      req.body.style,
      req.body.language
    );

    res.json({ message });
  } catch (e: any) {
    if (e?.message?.includes("GEMINI_API_KEY")) {
      return res.status(400).json({ error: e.message });
    }
    next(e);
  }
});

export default router;
