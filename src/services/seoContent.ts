import axios from "axios";
import { env } from "../config/env";
import { Lead } from "../models/Lead";
import { SeoContent } from "../models/SeoContent";

const SERPAPI_BASE = "https://serpapi.com/search.json";

const QUERY_TEMPLATES = [
  "best {niche} in {city}",
  "{niche} near me",
  "{niche} price in {city}",
  "emergency {niche} {city}",
  "{niche} reviews {city}",
  "affordable {niche} {city}",
];

export async function generateSeoContent(leadId: string) {
  if (!env.SERPAPI_KEY) throw new Error("SERPAPI_KEY missing");

  const lead = await Lead.findById(leadId);
  if (!lead) throw new Error("Lead not found");

  const results: { query: string; intent: string; suggestedContent: string }[] = [];

  for (const template of QUERY_TEMPLATES) {
    const query = template
      .replace("{niche}", lead.niche)
      .replace("{city}", lead.city);

    try {
      const { data } = await axios.get(SERPAPI_BASE, {
        params: {
          engine: "google",
          q: query,
          hl: "en",
          api_key: env.SERPAPI_KEY,
        },
        timeout: 20000,
      });

      const related = (data.related_searches || [])
        .slice(0, 3)
        .map((r: any) => r.query)
        .join(", ");

      const intent = `People searching "${query}"`;
      const suggestedContent = related
        ? `Create content around: ${related}`
        : `Create a page targeting "${query}"`;

      results.push({ query, intent, suggestedContent });

      await SeoContent.create({
        leadId: lead._id,
        query,
        intent,
        suggestedContent,
      });
    } catch {
      // skip failed query
    }
  }

  return results;
}
