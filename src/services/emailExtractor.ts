import axios from "axios";

const EMAIL_REGEX = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

const COMMON_PATHS = ["", "/contact", "/contact-us", "/about", "/about-us"];

export async function extractEmailFromWebsite(
  websiteUrl: string
): Promise<string | null> {
  if (!websiteUrl) return null;

  let base: URL;
  try {
    base = new URL(websiteUrl);
  } catch {
    return null;
  }

  const found = new Set<string>();

  for (const path of COMMON_PATHS) {
    try {
      const url = new URL(path, base).toString();
      const { data } = await axios.get(url, {
        timeout: 8000,
        headers: { "User-Agent": "Mozilla/5.0 (compatible; LeadGenBot/1.0)" },
        maxRedirects: 3,
      });

      const html = typeof data === "string" ? data : "";
      const matches = html.match(EMAIL_REGEX) || [];
      for (const m of matches) {
        const clean = m.toLowerCase().trim();
        if (isValidEmail(clean)) found.add(clean);
      }

      // homepage pe mil gaya to contact page check karne ki zaroorat nahi
      if (found.size > 0 && path === "") break;
    } catch {
      // page fail ho to next try karo
      continue;
    }
  }

  if (found.size === 0) return null;

  // priority: contact@ / info@ / hello@ > koi bhi
  const arr = Array.from(found);
  const preferred = arr.find((e) =>
    /^(contact|info|hello|sales|support)@/.test(e)
  );
  return preferred || arr[0];
}

function isValidEmail(email: string): boolean {
  if (email.length > 254) return false;
  if (/\.(png|jpg|jpeg|gif|webp|svg|css|js)$/i.test(email)) return false;
  if (email.includes("example.com") || email.includes("sentry")) return false;
  return true;
}
