import dotenv from "dotenv";
dotenv.config();

export const env = {
  MONGODB_URI: process.env.MONGODB_URI || "",
  SERPAPI_KEY: process.env.SERPAPI_KEY || "",
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || "",
  PORT: Number(process.env.PORT || 4000),
};

export const isSerpApiConfigured = () => !!env.SERPAPI_KEY;
export const isGeminiConfigured = () => !!env.GEMINI_API_KEY;
