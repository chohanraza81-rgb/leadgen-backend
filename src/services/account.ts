import axios from "axios";
import { env } from "../config/env";

export interface AccountStatus {
  keyPresent: boolean;
  reachable: boolean;
  remainingSearches: number | null;
}

export async function getSerpApiAccount(): Promise<AccountStatus> {
  if (!env.SERPAPI_KEY) {
    return { keyPresent: false, reachable: false, remainingSearches: null };
  }
  try {
    const { data } = await axios.get("https://serpapi.com/account.json", {
      params: { api_key: env.SERPAPI_KEY },
      timeout: 8000,
    });
    const remaining =
      typeof data?.total_searches_left === "number"
        ? data.total_searches_left
        : typeof data?.plan_searches_left === "number"
        ? data.plan_searches_left
        : null;
    return { keyPresent: true, reachable: true, remainingSearches: remaining };
  } catch {
    return { keyPresent: true, reachable: false, remainingSearches: null };
  }
}
