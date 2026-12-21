import dotenv from "dotenv";
dotenv.config();

export const env = {
  MONGODB_URI: process.env.MONGODB_URI || "",
  SERPAPI_KEY: process.env.SERPAPI_KEY || "",
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || "",
  BREVO_API_KEY: process.env.BREVO_API_KEY || "",
  BREVO_SENDER_EMAIL: process.env.BREVO_SENDER_EMAIL || "",
  BREVO_SENDER_NAME: process.env.BREVO_SENDER_NAME || "LeadGen",
  PUBLIC_BASE_URL: process.env.PUBLIC_BASE_URL || "http://localhost:4000",
  PORT: Number(process.env.PORT || 4000),
};

export const isSerpApiConfigured = () => !!env.SERPAPI_KEY;
export const isGeminiConfigured = () => !!env.GEMINI_API_KEY;
export const isBrevoConfigured = () => !!env.BREVO_API_KEY;
