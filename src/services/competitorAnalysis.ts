import axios from "axios";
import { env } from "../config/env";
import { Lead } from "../models/Lead";
import { CompetitorReport } from "../models/CompetitorReport";

const SERPAPI_BASE = "https://serpapi.com/search.json";

export async function runCompetitorAnalysis(leadId: string) {
  if (!env.SERPAPI_KEY) throw new Error("SERPAPI_KEY missing");

  const lead = await Lead.findById(leadId);
  if (!lead) throw new Error("Lead not found");

  const q = `${lead.niche} in ${lead.city}, ${lead.country}`;
  const { data } = await axios.get(SERPAPI_BASE, {
    params: {
      engine: "google_maps",
      type: "search",
      q,
      hl: "en",
      api_key: env.SERPAPI_KEY,
    },
    timeout: 30000,
  });

  const local = (data.local_results || []) as any[];
  const competitors = local
    .filter((r) => r.place_id !== lead.placeId)
    .slice(0, 15)
    .map((r) => ({
      name: r.title,
      rating: typeof r.rating === "number" ? r.rating : null,
      reviews: typeof r.reviews === "number" ? r.reviews : null,
      category: r.type || null,
      placeId: r.place_id,
      website: r.website || null,
    }));

  await CompetitorReport.findOneAndUpdate(
    { leadId: lead._id },
    {
      leadId: lead._id,
      competitors,
      generatedAt: new Date(),
    },
    { upsert: true, new: true }
  );

  return { competitors };
}
