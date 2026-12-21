import { Router } from "express";
import { z } from "zod";
import { validateBody } from "../middleware/validate";
import { Lead } from "../models/Lead";
import { CustomerLead } from "../models/CustomerLead";
import {
  searchGoogleMaps,
  searchCustomerIntent,
  buildIntentQuery,
} from "../services/serpapi";
import { computeLeadScore } from "../services/score";
import { getCachedSearch, saveSearch, normalizeKey } from "../services/cache";
import { extractEmailFromWebsite } from "../services/emailExtractor";
import { isSerpApiConfigured } from "../config/env";

const router = Router();

const businessSchema = z.object({
  niche: z.string().min(1),
  city: z.string().min(1),
  country: z.string().min(1),
});

const intentSchema = z.object({
  service: z.string().min(1),
  city: z.string().min(1),
  country: z.string().min(1),
});

router.post(
  "/business",
  validateBody(businessSchema),
  async (req, res, next) => {
    try {
      if (!isSerpApiConfigured()) {
        return res.status(400).json({
          error:
            "SerpApi key is not configured. Add SERPAPI_KEY in backend .env.",
        });
      }
      const { niche, city, country } = req.body;
      const cacheKey = normalizeKey(["business", niche, city, country]);

      const cached = await getCachedSearch(cacheKey);
      if (cached) {
        const leads = await Lead.find({
          niche: { $regex: new RegExp(`^${escapeRegex(niche)}$`, "i") },
          city: { $regex: new RegExp(`^${escapeRegex(city)}$`, "i") },
          country: { $regex: new RegExp(`^${escapeRegex(country)}$`, "i") },
        }).lean();
        return res.json({ cached: true, creditsUsed: 0, leads });
      }

      const { results, creditsUsed } = await searchGoogleMaps(
        niche,
        city,
        country
      );

      let inserted = 0;
      for (const r of results) {
        if (!r.placeId || !r.name) continue;
        const { score, reasons } = computeLeadScore({
          website: r.website,
          rating: r.rating,
          reviews: r.reviews,
          social: r.social,
          phone: r.phone,
        });
        try {
          const existing = await Lead.findOne({ placeId: r.placeId });
          if (existing) {
            existing.leadScore = score;
            existing.scoreReasons = reasons;
            if (!existing.email && r.website) {
              const email = await extractEmailFromWebsite(r.website);
              if (email) existing.email = email;
            }
            await existing.save();
          } else {
            const email = r.website
              ? await extractEmailFromWebsite(r.website)
              : null;
            await Lead.create({
              placeId: r.placeId,
              name: r.name,
              category: r.category,
              rating: r.rating,
              reviews: r.reviews,
              phone: r.phone,
              email,
              website: r.website,
              social: r.social,
              address: r.address,
              city,
              country,
              niche,
              leadScore: score,
              scoreReasons: reasons,
              status: "New",
              source: "google_maps",
            });
            inserted += 1;
          }
        } catch (e: any) {
          if (e?.code !== 11000) throw e;
        }
      }

      await saveSearch({
        cacheKey,
        type: "business",
        niche,
        city,
        country,
        query: `${niche} in ${city}, ${country}`,
        resultCount: results.length,
        serpApiCreditsUsed: creditsUsed,
      });

      const leads = await Lead.find({
        niche: { $regex: new RegExp(`^${escapeRegex(niche)}$`, "i") },
        city: { $regex: new RegExp(`^${escapeRegex(city)}$`, "i") },
        country: { $regex: new RegExp(`^${escapeRegex(country)}$`, "i") },
      }).lean();

      res.json({ cached: false, creditsUsed, inserted, leads });
    } catch (e: any) {
      if (e?.response?.status === 429) {
        return res.status(429).json({ error: "SerpApi quota exceeded." });
      }
      next(e);
    }
  }
);

router.post("/intent", validateBody(intentSchema), async (req, res, next) => {
  try {
    if (!isSerpApiConfigured()) {
      return res.status(400).json({
        error:
          "SerpApi key is not configured. Add SERPAPI_KEY in backend .env.",
      });
    }
    const { service, city, country } = req.body;
    const cacheKey = normalizeKey(["intent", service, city, country]);

    const cached = await getCachedSearch(cacheKey);
    if (cached) {
      const items = await CustomerLead.find({
        service: { $regex: new RegExp(`^${escapeRegex(service)}$`, "i") },
        city: { $regex: new RegExp(`^${escapeRegex(city)}$`, "i") },
      })
        .sort({ isDirectEmployer: -1, createdAt: -1 })
        .lean();
      return res.json({ cached: true, creditsUsed: 0, items });
    }

    const { results, creditsUsed } = await searchCustomerIntent(service, city);
    const query = buildIntentQuery(service, city);

    let inserted = 0;
    for (const r of results) {
      try {
        await CustomerLead.updateOne(
          { link: r.link },
          {
            $setOnInsert: {
              link: r.link,
              title: r.title,
              platform: r.platform,
              date: r.date,
              snippet: r.snippet,
              whatTheyNeed: r.whatTheyNeed,
              company: r.company,
              location: r.location,
              isDirectEmployer: r.isDirectEmployer,
              source: r.source,
              query,
              city,
              service,
            },
          },
          { upsert: true }
        );
        inserted += 1;
      } catch (e: any) {
        if (e?.code !== 11000) throw e;
      }
    }

    await saveSearch({
      cacheKey,
      type: "intent",
      niche: service,
      city,
      country,
      query,
      resultCount: results.length,
      serpApiCreditsUsed: creditsUsed,
    });

    const items = await CustomerLead.find({
      service: { $regex: new RegExp(`^${escapeRegex(service)}$`, "i") },
      city: { $regex: new RegExp(`^${escapeRegex(city)}$`, "i") },
    })
      .sort({ isDirectEmployer: -1, createdAt: -1 })
      .lean();

    res.json({ cached: false, creditsUsed, inserted, items });
  } catch (e) {
    next(e);
  }
});

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export default router;
