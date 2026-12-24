import axios from "axios";
import { env } from "../config/env";
import { Lead } from "../models/Lead";
import { SeoContent } from "../models/SeoContent";

const SERPAPI_BASE = "https://serpapi.com/search.json";

const GENERIC_TEMPLATES = [
  "best {niche} in {city}",
  "{niche} near me",
  "{niche} price in {city}",
  "{niche} reviews {city}",
  "affordable {niche} in {city}",
  "top {niche} in {city}",
];

const NICHE_TEMPLATES: Record<string, string[]> = {
  dental: [
    "dentist near me",
    "tooth pain treatment {city}",
    "dental implant cost {city}",
    "emergency dentist {city}",
    "teeth whitening {city}",
  ],
  salon: [
    "hair salon near me",
    "best hairdresser {city}",
    "bridal makeup {city}",
    "haircut price {city}",
  ],
  restaurant: [
    "best restaurant {city}",
    "restaurant near me",
    "family restaurant {city}",
  ],
  marketing: [
    "best digital marketing agency {city}",
    "digital marketing services {city}",
    "seo agency {city}",
    "social media marketing {city}",
    "ppc agency {city}",
    "digital marketing agency pricing {city}",
  ],
};

function getTemplatesForLead(niche: string): string[] {
  const n = niche.toLowerCase();
  if (n.includes("dental") || n.includes("dentist")) return NICHE_TEMPLATES.dental;
  if (n.includes("salon") || n.includes("hair") || n.includes("beauty"))
    return NICHE_TEMPLATES.salon;
  if (n.includes("restaurant") || n.includes("food"))
    return NICHE_TEMPLATES.restaurant;
  if (n.includes("marketing") || n.includes("seo") || n.includes("digital"))
    return NICHE_TEMPLATES.marketing;
  return GENERIC_TEMPLATES;
}

export async function generateSeoContent(leadId: string) {
  if (!env.SERPAPI_KEY) throw new Error("SERPAPI_KEY missing");

  const lead = await Lead.findById(leadId);
  if (!lead) throw new Error("Lead not found");

  // Purane content delete karein — duplicate se bachne ke liye
  await SeoContent.deleteMany({ leadId: lead._id });

  const templates = getTemplatesForLead(lead.niche);
  const results: { query: string; intent: string; suggestedContent: string }[] =
    [];

  for (const template of templates) {
    const query = template
      .replace(/\{niche\}/g, lead.niche)
      .replace(/\{city\}/g, lead.city);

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
        .filter(Boolean)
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
