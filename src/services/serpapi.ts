import axios from "axios";
import { env } from "../config/env";

const SERPAPI_BASE = "https://serpapi.com/search.json";

export interface BusinessResult {
  placeId: string;
  name: string;
  category: string | null;
  rating: number | null;
  reviews: number | null;
  phone: string | null;
  website: string | null;
  social: string[];
  address: string | null;
}

function toNumberOrNull(v: any): number | null {
  if (typeof v === "number" && !Number.isNaN(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    if (!Number.isNaN(n)) return n;
  }
  return null;
}

export async function searchGoogleMaps(
  niche: string,
  city: string,
  country: string
): Promise<{ results: BusinessResult[]; creditsUsed: number }> {
  if (!env.SERPAPI_KEY) throw new Error("SERPAPI_KEY missing");

  const q = `${niche} in ${city}, ${country}`;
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
  const results: BusinessResult[] = local.map((r) => {
    const social: string[] = [];
    if (Array.isArray(r.profiles)) {
      for (const p of r.profiles) {
        if (p?.link) social.push(p.link);
      }
    }
    return {
      placeId: r.place_id,
      name: r.title,
      category: r.type || null,
      rating: toNumberOrNull(r.rating),
      reviews: toNumberOrNull(r.reviews),
      phone: r.phone || null,
      website: r.website || null,
      social,
      address: r.address || null,
    };
  });

  return { results, creditsUsed: 1 };
}
