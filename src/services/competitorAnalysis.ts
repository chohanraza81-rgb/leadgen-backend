import axios from "axios";
import * as cheerio from "cheerio";
import mongoose from "mongoose";
import { ContentAnalysis } from "../models/ContentAnalysis";

export interface PageAnalysis {
  url: string;
  title: string;
  wordCount: number;
  h1: string[];
  h2: string[];
  h3: string[];
  metaDescription: string;
}

export interface ContentAnalysisResult {
  pages: PageAnalysis[];
  averageWordCount: number;
  commonH2s: string[];
  commonH3s: string[];
  contentGaps: string[];
  totalAnalyzed: number;
}

export async function analyzePage(url: string): Promise<PageAnalysis | null> {
  try {
    const { data: html } = await axios.get(url, {
      timeout: 15000,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; LeadGenBot/1.0; +http://localhost)",
      },
      maxRedirects: 3,
      responseType: "text",
    });

    const $ = cheerio.load(html);
    $("script, style, nav, footer, header, aside, form").remove();

    const text = $("body").text().replace(/\s+/g, " ").trim();
    const wordCount = text.split(/\s+/).filter(Boolean).length;

    const h1 = $("h1")
      .map((_, el) => $(el).text().trim())
      .get()
      .filter(Boolean);

    const h2 = $("h2")
      .map((_, el) => $(el).text().trim())
      .get()
      .filter(Boolean);

    const h3 = $("h3")
      .map((_, el) => $(el).text().trim())
      .get()
      .filter(Boolean);

    const title = $("title").text().trim();
    const metaDescription =
      $('meta[name="description"]').attr("content") || "";

    return {
      url,
      title,
      wordCount,
      h1,
      h2,
      h3,
      metaDescription,
    };
  } catch {
    return null;
  }
}

function findCommon(items: string[], minCount: number): string[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = item.toLowerCase().trim();
    if (!key) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return Array.from(counts.entries())
    .filter(([, count]) => count >= minCount)
    .sort((a, b) => b[1] - a[1])
    .map(([key]) => key);
}

function findContentGaps(
  pages: PageAnalysis[],
  commonH2s: string[]
): string[] {
  if (pages.length < 2) return [];

  // Common topics covered by at least 2 competitors
  const commonTopics = new Set(commonH2s.map((h) => h.toLowerCase()));

  // For each page, find common topics that this page is MISSING
  const gaps: string[] = [];
  const missingCounts = new Map<string, number>();

  for (const page of pages) {
    const pageTopics = new Set(
      page.h2.map((h) => h.toLowerCase().trim())
    );
    for (const topic of commonTopics) {
      if (!pageTopics.has(topic)) {
        missingCounts.set(topic, (missingCounts.get(topic) || 0) + 1);
      }
    }
  }

  // Topics missing in >= half the pages
  const threshold = Math.ceil(pages.length / 2);
  for (const [topic, count] of missingCounts.entries()) {
    if (count >= threshold) {
      gaps.push(topic);
    }
  }

  return gaps;
}

export async function analyzeCompetitors(
  urls: string[],
  query?: string
): Promise<ContentAnalysisResult> {
  const uniqueUrls = Array.from(new Set(urls)).slice(0, 5);

  const pages = (
    await Promise.all(uniqueUrls.map((u) => analyzePage(u)))
  ).filter((p): p is PageAnalysis => p !== null);

  const averageWordCount =
    pages.length > 0
      ? Math.round(
          pages.reduce((sum, p) => sum + p.wordCount, 0) / pages.length
        )
      : 0;

  const allH2s = pages.flatMap((p) => p.h2);
  const allH3s = pages.flatMap((p) => p.h3);

  const minCount = Math.max(2, Math.ceil(pages.length / 2));

  const commonH2s = findCommon(allH2s, minCount).slice(0, 20);
  const commonH3s = findCommon(allH3s, minCount).slice(0, 20);
  const contentGaps = findContentGaps(pages, commonH2s);

  // Save to DB
  if (query && pages.length > 0) {
    await ContentAnalysis.create({
      query,
      urls: uniqueUrls,
      pages,
      averageWordCount,
      commonH2s,
      commonH3s,
      contentGaps,
      totalAnalyzed: pages.length,
    });
  }

  return {
    pages,
    averageWordCount,
    commonH2s,
    commonH3s,
    contentGaps,
    totalAnalyzed: pages.length,
  };
}
