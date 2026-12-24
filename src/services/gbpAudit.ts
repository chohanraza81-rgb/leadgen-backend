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
  if (place.type) categories.push(place.type);
  if (Array.isArray(place.subtypes)) categories.push(...place.subtypes);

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

  console.log(`[gbpAudit] Starting audit for lead ${leadId} — ${lead.name} (placeId: ${lead.placeId})`);

  let place: any = null;
  let source = "none";

  // Try 1: Direct place_id lookup (NO type parameter)
  if (lead.placeId) {
    try {
      const { data } = await axios.get(SERPAPI_BASE, {
        params: {
          engine: "google_maps",
          place_id: lead.placeId,
          hl: "en",
          api_key: env.SERPAPI_KEY,
        },
        timeout: 30000,
      });

      if (data.place_results && Object.keys(data.place_results).length > 0) {
        place = data.place_results;
        source = "place_id direct";
      } else {
        console.log(
          `[gbpAudit] place_id direct: place_results empty. Response keys:`,
          Object.keys(data)
        );
      }
    } catch (e: any) {
      console.log(
        `[gbpAudit] place_id direct failed: status=${e?.response?.status}, error=${
          e?.response?.data?.error || e?.message
        }`
      );
    }
  }

  // Try 2: Search by name + city, match place_id
  if (!place) {
    try {
      const q = `${lead.name} ${lead.city}`;
      const { data } = await axios.get(SERPAPI_BASE, {
        params: {
          engine: "google_maps",
          q,
          hl: "en",
          api_key: env.SERPAPI_KEY,
        },
        timeout: 30000,
      });
      const local = (data.local_results || []) as any[];
      console.log(
        `[gbpAudit] search "${q}" returned ${local.length} results`
      );

      let matched = local.find((r) => r.place_id === lead.placeId);
      if (matched) {
        place = matched;
        source = "search place_id match";
      } else {
        const partial = lead.name.toLowerCase().slice(0, 15);
        matched = local.find((r) =>
          r.title?.toLowerCase().includes(partial)
        );
        if (matched) {
          place = matched;
          source = "search name match";
        } else if (local.length > 0) {
          place = local[0];
          source = "search first result";
        }
      }
    } catch (e: any) {
      console.log(
        `[gbpAudit] search fallback failed: status=${e?.response?.status}, error=${
          e?.response?.data?.error || e?.message
        }`
      );
    }
  }

  if (!place) {
    console.warn(
      `[gbpAudit] FAILED to get place data for lead ${leadId}`,
      { name: lead.name, city: lead.city, placeId: lead.placeId }
    );
    return null;
  }

  console.log(`[gbpAudit] Got place data via ${source} for ${lead.name}`);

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
