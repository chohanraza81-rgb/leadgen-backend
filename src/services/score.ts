export interface ScoreInput {
  website: string | null;
  rating: number | null;
  reviews: number | null;
  social: string[];
  phone: string | null;
}

export interface ScoreResult {
  score: number;
  reasons: string[];
}

const SOCIAL_DOMAINS = [
  "facebook.com",
  "instagram.com",
  "linkedin.com",
  "twitter.com",
  "x.com",
  "tiktok.com",
];

export function detectSocialFromUrl(url: string | null): string[] {
  if (!url) return [];
  const lower = url.toLowerCase();
  return SOCIAL_DOMAINS.filter((d) => lower.includes(d));
}

export function computeLeadScore(input: ScoreInput): ScoreResult {
  let score = 0;
  const reasons: string[] = [];

  const socials = new Set<string>([
    ...(input.social || []),
    ...detectSocialFromUrl(input.website),
  ]);

  // No website +30
  if (!input.website) {
    score += 30;
    reasons.push("No website");
  }

  // Rating below 4 +20 (skip if missing)
  if (input.rating !== null && input.rating !== undefined) {
    if (input.rating < 4) {
      score += 20;
      reasons.push(`Rating ${input.rating} below 4`);
    }
  }

  // Reviews below 20 +20 (skip if missing)
  if (input.reviews !== null && input.reviews !== undefined) {
    if (input.reviews < 20) {
      score += 20;
      reasons.push(`Reviews ${input.reviews} below 20`);
    }
  }

  // No social +15
  if (socials.size === 0) {
    score += 15;
    reasons.push("No social");
  }

  // Phone available +15
  if (input.phone) {
    score += 15;
    reasons.push("Phone available");
  }

  return { score, reasons };
}
