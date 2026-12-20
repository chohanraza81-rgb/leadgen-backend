import { Router } from "express";
import axios from "axios";
import { env, isSerpApiConfigured, isGeminiConfigured } from "../config/env";
import { getSerpApiAccount } from "../services/account";

const router = Router();

let internetCache: { value: boolean; at: number } | null = null;

async function checkInternet(): Promise<boolean> {
  const now = Date.now();
  if (internetCache && now - internetCache.at < 30_000) {
    return internetCache.value;
  }
  let ok = false;
  try {
    await axios.head("https://serpapi.com", { timeout: 5000 });
    ok = true;
  } catch {
    ok = false;
  }
  internetCache = { value: ok, at: now };
  return ok;
}

router.get("/status", async (_req, res) => {
  const [internet, serp] = await Promise.all([
    checkInternet(),
    getSerpApiAccount(),
  ]);

  res.json({
    backend: true,
    internet,
    serpapi: {
      keyPresent: isSerpApiConfigured(),
      reachable: serp.reachable,
      remainingSearches: serp.remainingSearches,
    },
    gemini: {
      keyPresent: isGeminiConfigured(),
    },
    checkedAt: new Date().toISOString(),
  });
});

export default router;
