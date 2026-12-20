import { Search, ISearch } from "../models/Search";

export function normalizeKey(parts: string[]): string {
  return parts
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean)
    .join("|");
}

export async function getCachedSearch(cacheKey: string): Promise<ISearch | null> {
  const doc = await Search.findOne({ cacheKey }).lean();
  if (!doc) return null;
  if (new Date(doc.expiresAt).getTime() < Date.now()) return null;
  return doc as unknown as ISearch;
}

export async function saveSearch(data: {
  cacheKey: string;
  type: "business" | "intent";
  niche: string;
  city: string;
  country: string;
  query: string;
  resultCount: number;
  serpApiCreditsUsed: number;
}) {
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await Search.findOneAndUpdate(
    { cacheKey: data.cacheKey },
    { ...data, expiresAt },
    { upsert: true, new: true }
  );
}
