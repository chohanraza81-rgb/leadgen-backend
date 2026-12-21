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

export interface IntentResult {
  link: string;
  title: string;
  platform: string | null;
  date: string | null;
  snippet: string;
  whatTheyNeed: string;
  company: string | null;
  location: string | null;
  isDirectEmployer: boolean;
  source: "google" | "google_jobs";
}

const STAFFING_KEYWORDS = [
  "staffing",
  "recruit",
  "recruitment",
  "consultancy",
  "consulting",
  "agency",
  "outsourcing",
  "talent",
  "hr solutions",
  "manpower",
];

function toNumberOrNull(v: any): number | null {
  if (typeof v === "number" && !Number.isNaN(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    if (!Number.isNaN(n)) return n;
  }
  return null;
}

function isStaffingAgency(company: string | null, title: string): boolean {
  const text = `${company || ""} ${title || ""}`.toLowerCase();
  return STAFFING_KEYWORDS.some((k) => text.includes(k));
}

function summarize(text: string, maxLen = 160): string {
  if (!text) return "";
  const clean = text
    .replace(/\s+/g, " ")
    .replace(/[•·]/g, " ")
    .trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen).replace(/\s+\S*$/, "") + "…";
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

export async function searchCustomerIntent(
  service: string,
  city: string
): Promise<{ results: IntentResult[]; creditsUsed: number }> {
  if (!env.SERPAPI_KEY) throw new Error("SERPAPI_KEY missing");

  const query = `looking for ${service} in ${city}`;
  const results: IntentResult[] = [];
  let creditsUsed = 0;

  // 1) Google Jobs — PRIORITY (hiring = buyer signal)
  try {
    const { data } = await axios.get(SERPAPI_BASE, {
      params: {
        engine: "google_jobs",
        q: `${service} hiring in ${city}`,
        hl: "en",
        api_key: env.SERPAPI_KEY,
      },
      timeout: 30000,
    });
    creditsUsed += 1;
    for (const r of (data.jobs_results || []) as any[]) {
      if (!r.title) continue;
      const link =
        r.share_link ||
        r.apply_options?.[0]?.link ||
        r.related_links?.[0]?.link ||
        "";
      if (!link) continue;

      const company = r.company_name || null;
      const location = r.location || null;
      const direct = !isStaffingAgency(company, r.title);
      const desc = r.description || "";

      results.push({
        link,
        title: r.title,
        platform: "Google Jobs",
        date: r.posted_at || null,
        snippet: summarize(desc, 200),
        whatTheyNeed: summarize(desc, 160),
        company,
        location,
        isDirectEmployer: direct,
        source: "google_jobs",
      });
    }
  } catch {
    // continue
  }

  // 2) Google organic — secondary
  try {
    const { data } = await axios.get(SERPAPI_BASE, {
      params: {
        engine: "google",
        q: query,
        hl: "en",
        api_key: env.SERPAPI_KEY,
      },
      timeout: 30000,
    });
    creditsUsed += 1;
    for (const r of (data.organic_results || []) as any[]) {
      if (!r.link || !r.title) continue;
      const snip = r.snippet || "";
      results.push({
        link: r.link,
        title: r.title,
        platform: derivePlatform(r.link),
        date: r.date || null,
        snippet: summarize(snip, 200),
        whatTheyNeed: summarize(snip, 160),
        company: null,
        location: null,
        isDirectEmployer: false,
        source: "google",
      });
    }
  } catch {
    // ignore
  }

  // Sort: direct employers first, then google_jobs, then google
  results.sort((a, b) => {
    if (a.isDirectEmployer !== b.isDirectEmployer)
      return a.isDirectEmployer ? -1 : 1;
    if (a.source !== b.source)
      return a.source === "google_jobs" ? -1 : 1;
    return 0;
  });

  return { results, creditsUsed };
}

function derivePlatform(link: string): string | null {
  try {
    const u = new URL(link);
    return u.hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

export function buildIntentQuery(service: string, city: string): string {
  return `looking for ${service} in ${city}`;
}
