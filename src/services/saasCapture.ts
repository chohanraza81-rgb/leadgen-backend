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

function buildCategoryQuery(category: string): string {
  const c = category.trim().toLowerCase();
  const hasTools = c.includes("tool") || c.includes("software");
  const hasBest = c.startsWith("best ") || c.includes(" best ");
  const hasYear = /\b20\d{2}\b/.test(c);

  let query = c;
  if (!hasBest) query = `best ${query}`;
  if (!hasTools) query = `${query} tools`;
  if (!hasYear) query = `${query} 2026`;
  return query;
}

function isValidToolName(input: string): boolean {
  const t = input.trim().toLowerCase();
  if (t.length < 2) return false;
  if (/^(how to|best|top|what|which|where|why|when)\b/.test(t)) return false;
  if (t.includes("how to find")) return false;
  if (t.includes(" vs ")) return false;
  return true;
}

function buildContentQueries(toolName: string): string[] {
  const t = toolName.trim().toLowerCase();
  const hasBest = t.startsWith("best ") || t.includes(" best ");
  const hasYear = /\b20\d{2}\b/.test(t);

  let base = t;
  if (hasBest) base = base.replace(/^best\s+/, "");
  if (hasYear) base = base.replace(/\s*\b20\d{2}\b\s*/g, " ").trim();

  return [
    `best ${base} alternatives`,
    `${base} vs competitors`,
    `${base} pricing`,
    `${base} review`,
  ];
}

export async function searchSaasCompetitors(
  category: string
): Promise<{ competitors: SaasCompetitor[]; relatedSearches: string[] }> {
  if (!env.SERPAPI_KEY) throw new Error("SERPAPI_KEY missing");

  const query = buildCategoryQuery(category);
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

  if (!isValidToolName(toolName)) {
    throw new Error(
      "Please enter a tool name (e.g. 'Notion', 'Ahrefs', 'Helium 10'), not a search query."
    );
  }

  const queries = buildContentQueries(toolName);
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
