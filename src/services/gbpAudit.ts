import axios from "axios";
import { env } from "../config/env";
import { Lead } from "../models/Lead";
import { GbpAudit } from "../models/GbpAudit";

const SERPAPI_BASE = "https://serpapi.com/search.json";

export interface GbpAuditResult {
  categories: string[];
  services: string[];
  photosCount: number;
  qaCount: number;
  reviewsCount: number;
  rating: number | null;
  missingItems: string[];
  score: number;
}

function extractPlaceData(place: any) {
  const categories: string[] = [];
  if (place.type) {
    if (Array.isArray(place.type)) categories.push(...place.type);
    else categories.push(place.type);
  }
  if (Array.isArray(place.types)) categories.push(...place.types);

  const services: string[] = Array.isArray(place.service_options)
    ? place.service_options.map((s: any) => s.name || s).filter(Boolean)
    : [];

  const photosCount = Array.isArray(place.photos) ? place.photos.length : 0;
  const qaCount = Array.isArray(place.questions_and_answers)
    ? place.questions_and_answers.length
    : 0;
  const reviewsCount = typeof place.reviews === "number" ? place.reviews : 0;
  const rating = typeof place.rating === "number" ? place.rating : null;

  return { categories, services, photosCount, qaCount, reviewsCount, rating };
}

export async function runGbpAudit(
  leadId: string
): Promise<GbpAuditResult | null> {
  if (!env.SERPAPI_KEY) throw new Error("SERPAPI_KEY missing");

  const lead = await Lead.findById(leadId);
  if (!lead) throw new Error("Lead not found");

  console.log(
    `[gbpAudit] Starting audit for lead ${leadId} — ${lead.name} (placeId: ${lead.placeId})`
  );

  const q = `${lead.name} ${lead.city}`;
  let place: any = null;

  try {
    const { data } = await axios.get(SERPAPI_BASE, {
      params: {
        engine: "google_maps",
        type: "search",
        q,
        hl: "en",
        api_key: env.SERPAPI_KEY,
      },
      timeout: 20000,
    });

    const local = (data.local_results || []) as any[];
    const placeResults = data.place_results ? [data.place_results] : [];
    const allResults = [...placeResults, ...local];

    console.log(
      `[gbpAudit] search "${q}" returned ${allResults.length} results (place_results: ${placeResults.length}, local_results: ${local.length})`
    );

    // Match by place_id first
    let matched = allResults.find((r) => r.place_id === lead.placeId);

    // Fallback: name match
    if (!matched) {
      const partial = lead.name.toLowerCase().slice(0, 15);
      matched = allResults.find((r) =>
        r.title?.toLowerCase().includes(partial)
      );
    }

    // Fallback: first result
    if (!matched && allResults.length > 0) {
      matched = allResults[0];
    }

    place = matched || null;
  } catch (e: any) {
    console.log(
      `[gbpAudit] search failed: status=${e?.response?.status}, error=${
        e?.response?.data?.error || e?.message
      }`
    );
    return null;
  }

  if (!place) {
    console.warn(`[gbpAudit] No matching place found for ${lead.name}`);
    return null;
  }

  console.log(`[gbpAudit] Matched place: ${place.title}`);

  const {
    categories,
    services,
    photosCount,
    qaCount,
    reviewsCount,
    rating,
  } = extractPlaceData(place);

  const missingItems: string[] = [];
  if (categories.length === 0) missingItems.push("No category set");
  if (services.length === 0) missingItems.push("No services listed");
  if (photosCount < 5)
    missingItems.push(`Only ${photosCount} photos (need 10+)`);
  if (qaCount === 0) missingItems.push("No Q&A section");
  if (reviewsCount < 20)
    missingItems.push(`Only ${reviewsCount} reviews (need 20+)`);
  if (rating !== null && rating < 4)
    missingItems.push(`Rating ${rating} below 4`);

  let score = 100;
  if (categories.length === 0) score -= 20;
  if (services.length === 0) score -= 15;
  if (photosCount < 5) score -= 15;
  if (qaCount === 0) score -= 10;
  if (reviewsCount < 20) score -= 20;
  if (rating !== null && rating < 4) score -= 20;
  score = Math.max(0, score);

  await GbpAudit.findOneAndUpdate(
    { leadId: lead._id },
    {
      leadId: lead._id,
      placeId: lead.placeId,
      businessName: lead.name,
      city: lead.city,
      country: lead.country,
      categories,
      services,
      photosCount,
      qaCount,
      reviewsCount,
      rating,
      missingItems,
      score,
      auditedAt: new Date(),
    },
    { upsert: true, new: true }
  );

  console.log(
    `[gbpAudit] Audit saved. Score: ${score}, Missing: ${missingItems.length}`
  );

  return {
    categories,
    services,
    photosCount,
    qaCount,
    reviewsCount,
    rating,
    missingItems,
    score,
  };
}
