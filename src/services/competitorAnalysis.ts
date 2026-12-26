import axios from "axios";
import * as cheerio from "cheerio";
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

export interface ContentGapAction {
  topic: string;
  suggestion: string;
  priority: "high" | "medium" | "low";
}

export interface ContentAnalysisResult {
  pages: PageAnalysis[];
  averageWordCount: number;
  commonH2s: string[];
  commonH3s: string[];
  contentGaps: string[];
  contentGapActions: ContentGapAction[];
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

    if (wordCount < 100) {
      console.log(
        `[competitorAnalyzer] Skipping ${url} — only ${wordCount} words (likely JS-rendered)`
      );
      return null;
    }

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

  const commonTopics = new Set(commonH2s.map((h) => h.toLowerCase()));
  const missingCounts = new Map<string, number>();

  for (const page of pages) {
    const pageTopics = new Set(page.h2.map((h) => h.toLowerCase().trim()));
    for (const topic of commonTopics) {
      if (!pageTopics.has(topic)) {
        missingCounts.set(topic, (missingCounts.get(topic) || 0) + 1);
      }
    }
  }

  const threshold = Math.ceil(pages.length / 2);
  const gaps: string[] = [];
  for (const [topic, count] of missingCounts.entries()) {
    if (count >= threshold) gaps.push(topic);
  }

  return gaps;
}

function generateGapSuggestion(topic: string, toolName?: string): {
  suggestion: string;
  priority: "high" | "medium" | "low";
} {
  const t = topic.toLowerCase();
  const tool = toolName || "this tool";

  // Pricing
  if (t.includes("pricing") || t.includes("price") || t.includes("cost")) {
    return {
      suggestion: `Add H2: "${tool} Pricing: How Much Does ${tool} Cost in 2026?" — include plans, free trial, and hidden costs.`,
      priority: "high",
    };
  }

  // Alternatives
  if (t.includes("alternative") || t.includes("competitor")) {
    return {
      suggestion: `Add H2: "Best ${tool} Alternatives in 2026" — list 5-10 alternatives with comparison table.`,
      priority: "high",
    };
  }

  // Review
  if (t.includes("review") || t.includes("verdict")) {
    return {
      suggestion: `Add H2: "${tool} Review 2026: Pros, Cons, and Verdict" — include real user feedback and rating.`,
      priority: "high",
    };
  }

  // Comparison
  if (t.includes(" vs ") || t.includes("compare")) {
    return {
      suggestion: `Add H2: "${tool} vs [Competitor]: Which Is Better in 2026?" — side-by-side comparison.`,
      priority: "medium",
    };
  }

  // Features
  if (t.includes("feature") || t.includes("what it does")) {
    return {
      suggestion: `Add H2: "${tool} Features: What It Does and What It Misses" — feature breakdown with screenshots.`,
      priority: "medium",
    };
  }

  // Limitations
  if (t.includes("limitation") || t.includes("drawback") || t.includes("pros and cons")) {
    return {
      suggestion: `Add H2: "${tool} Limitations: What ${tool} Doesn't Do" — honest review of drawbacks.`,
      priority: "medium",
    };
  }

  // Use case
  if (t.includes("use case") || t.includes("who should") || t.includes("best for")) {
    return {
      suggestion: `Add H2: "Who Should Use ${tool}? Best Use Cases in 2026" — target audience breakdown.`,
      priority: "medium",
    };
  }

  // FAQ
  if (t.includes("faq") || t.includes("question")) {
    return {
      suggestion: `Add H2: "Frequently Asked Questions About ${tool}" — 5-8 questions from People Also Ask.`,
      priority: "medium",
    };
  }

  // Integration
  if (t.includes("integration")) {
    return {
      suggestion: `Add H2: "${tool} Integrations: What Works and What Doesn't" — list supported integrations.`,
      priority: "low",
    };
  }

  // Default
  return {
    suggestion: `Add H2: "${topic}" — cover this topic in 300-500 words with examples.`,
    priority: "low",
  };
}

function findContentGapActions(
  gaps: string[],
  toolName?: string
): ContentGapAction[] {
  return gaps.map((topic) => {
    const { suggestion, priority } = generateGapSuggestion(topic, toolName);
    return { topic, suggestion, priority };
  });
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

  // Tool name from query (for suggestions)
  let toolName: string | undefined;
  if (query) {
    const m = query.match(/best\s+(.+?)\s+alternatives/i);
    if (m) toolName = m[1].trim();
    else if (query.includes(" vs ")) {
      toolName = query.split(" vs ")[0].trim();
    } else if (query.includes(" pricing")) {
      toolName = query.replace(" pricing", "").trim();
    } else if (query.includes(" review")) {
      toolName = query.replace(" review", "").trim();
    }
  }

  const contentGapActions = findContentGapActions(contentGaps, toolName);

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
    contentGapActions,
    totalAnalyzed: pages.length,
  };
}
