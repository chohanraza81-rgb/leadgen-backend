import { GoogleGenerativeAI } from "@google/generative-ai";
import { env } from "../config/env";

export type OutreachStyle = "short" | "friendly" | "professional";
export type OutreachLanguage = "en" | "ur";

export interface OutreachInput {
  businessName: string;
  city: string;
  rating: number | null;
  hasWebsite: boolean;
}

export async function generateOutreach(
  input: OutreachInput,
  style: OutreachStyle,
  language: OutreachLanguage
): Promise<string> {
  if (!env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY missing");

  const genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);
  const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

  const langLine =
    language === "ur"
      ? "Write the message in Urdu script."
      : "Write the message in English.";

  const styleLine =
    style === "short"
      ? "Very short, 1-2 sentences."
      : style === "friendly"
      ? "Friendly and warm tone, 3-4 sentences."
      : "Professional and formal tone, 3-4 sentences.";

  const facts = [
    `Business name: ${input.businessName}`,
    `City: ${input.city}`,
    input.rating !== null ? `Rating: ${input.rating}` : null,
    !input.hasWebsite ? "Has no website" : null,
  ]
    .filter(Boolean)
    .join("\n");

  const prompt = `You are writing a cold outreach WhatsApp message for a web design / digital services freelancer.
Use ONLY the facts below. Do not invent any detail. Do not mention anything not present in the facts.
${styleLine}
${langLine}
Keep it natural, no emojis, no markdown, plain text only.

Facts:
${facts}

Return only the message text.`;

  const result = await model.generateContent(prompt);
  const text = result.response.text().trim();
  return text;
}
