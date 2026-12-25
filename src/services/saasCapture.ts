import axios from "axios";
import { env } from "../config/env";
import { SaasSearch } from "../models/SaasSearch";
import { SaasContentQuery } from "../models/SaasContentQuery";

const SERPAPI_BASE = "https://serpapi.com/search.json";

export interface SaasCompetitor {
  name: string;
  url: string;
  snippet: string;
  rank: number;
}

export interface SaasContentQueryResult {
  query: string;
  results: SaasCompetitor[];
  relatedSearches: string[];
  peopleAlsoAsk: string[];
}

function buildQuery(category: string): string {
  const c = category.trim().toLowerCase();
  const hasTools = c.includes("tool") || c.includes("software");
  return hasTools ? `best ${c} 2026` : `best ${c} tools 2026`;
}

export async function searchSaasCompetitors(
  category: string
): Promise<{ competitors: SaasCompetitor[]; relatedSearches: string[] }> {
  if (!env.SERPAPI_KEY) throw new Error("SERPAPI_KEY missing");

  const query = buildQuery(category);
  const { data } = await axios.get(SERPAPI_BASE, {
    params: {
      engine: "google",
      q: query,
      hl: "en",
      api_key: env.SERPAPI_KEY,
    },
    timeout: 20000,
  });

  const organic = (data.organic_results || []) as any[];
  const competitors: SaasCompetitor[] = organic.slice(0, 10).map((r, i) => ({
    name: r.title || "",
    url: r.link || "",
    snippet: r.snippet || "",
    rank: i + 1,
  }));

  const relatedSearches = (data.related_searches || [])
    .map((r: any) => r.query)
    .filter(Boolean);

  // Save to DB
  await SaasSearch.create({
    type: "competitors",
    category,
    toolName: null,
    query,
    competitors,
    relatedSearches,
  });

  return { competitors, relatedSearches };
}

export async function searchSaasContentQueries(
  toolName: string
): Promise<SaasContentQueryResult[]> {
  if (!env.SERPAPI_KEY) throw new Error("SERPAPI_KEY missing");

  const t = toolName.trim().toLowerCase();
  const hasTools = t.includes("tool") || t.includes("software");

  const queries = hasTools
    ? [
        `best ${t} alternatives`,
        `${t} vs competitors`,
        `${t} pricing`,
        `${t} review`,
      ]
    : [
        `best ${t} alternatives`,
        `${t} vs competitors`,
        `${t} pricing`,
        `${t} review`,
      ];

  const results: SaasContentQueryResult[] = [];

  for (const query of queries) {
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

      const organic = (data.organic_results || []) as any[];
      const competitors: SaasCompetitor[] = organic
        .slice(0, 10)
        .map((r, i) => ({
          name: r.title || "",
          url: r.link || "",
          snippet: r.snippet || "",
          rank: i + 1,
        }));

      const relatedSearches = (data.related_searches || [])
        .map((r: any) => r.query)
        .filter(Boolean);

      const peopleAlsoAsk = (data.people_also_ask || [])
        .map((p: any) => p.question)
        .filter(Boolean);

      results.push({
        query,
        results: competitors,
        relatedSearches,
        peopleAlsoAsk,
      });

      // Save each query
      await SaasContentQuery.create({
        toolName,
        query,
        results: competitors,
        relatedSearches,
        peopleAlsoAsk,
      });
    } catch {
      // skip failed query
    }
  }

  return results;
}

export async function getSaasHistory(limit = 20) {
  const [competitorSearches, contentQueries] = await Promise.all([
    SaasSearch.find({ type: "competitors" })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean(),
    SaasContentQuery.find().sort({ createdAt: -1 }).limit(limit).lean(),
  ]);

  return { competitorSearches, contentQueries };
}
