import axios from "axios";
import * as cheerio from "cheerio";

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

    // Remove noise for cleaner word count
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

export async function analyzeCompetitors(
  urls: string[]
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

  return {
    pages,
    averageWordCount,
    commonH2s: findCommon(allH2s, minCount).slice(0, 20),
    commonH3s: findCommon(allH3s, minCount).slice(0, 20),
    totalAnalyzed: pages.length,
  };
}
