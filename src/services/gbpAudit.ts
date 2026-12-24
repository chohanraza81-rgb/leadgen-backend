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

function isEmpty(obj: any): boolean {
  return !obj || typeof obj !== "object" || Object.keys(obj).length === 0;
}

export async function runGbpAudit(
  leadId: string
): Promise<GbpAuditResult | null> {
  if (!env.SERPAPI_KEY) throw new Error("SERPAPI_KEY missing");

  const lead = await Lead.findById(leadId);
  if (!lead) throw new Error("Lead not found");

  let place: any = null;

  // 1) PRIMARY: place_id se place details fetch karein (reliable)
  if (lead.placeId) {
    try {
      const { data } = await axios.get(SERPAPI_BASE, {
        params: {
          engine: "google_maps",
          type: "place",
          place_id: lead.placeId,
          hl: "en",
          api_key: env.SERPAPI_KEY,
        },
        timeout: 30000,
      });
      if (!isEmpty(data.place_results)) {
        place = data.place_results;
      }
    } catch (e) {
      // continue to fallback
    }
  }

  // 2) FALLBACK: search se place_id match karke nikalein
  if (!place) {
    try {
      const q = `${lead.name} ${lead.city}`;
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
      // place_id se exact match dhoondhein
      const matched = local.find((r) => r.place_id === lead.placeId);
      if (matched) {
        place = matched;
      } else if (local.length > 0) {
        // name match try karein
        const nameMatch = local.find(
          (r) =>
            typeof r.title === "string" &&
            r.title.toLowerCase().includes(lead.name.toLowerCase().slice(0, 10))
        );
        place = nameMatch || local[0];
      }
    } catch (e) {
      // continue
    }
  }

  if (isEmpty(place)) {
    console.warn(
      `[gbpAudit] No place data found for lead ${leadId} (placeId: ${lead.placeId}, name: ${lead.name})`
    );
    return null;
  }

  // Extract fields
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
  const reviewsCount =
    typeof place.reviews === "number" ? place.reviews : 0;
  const rating = typeof place.rating === "number" ? place.rating : null;

  // Missing items check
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

  // Score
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
