import mongoose, { Schema, Document, Model } from "mongoose";

export interface ISearch extends Document {
  cacheKey: string;
  type: "business" | "intent";
  niche: string;
  city: string;
  country: string;
  query: string;
  resultCount: number;
  serpApiCreditsUsed: number;
  createdAt: Date;
  expiresAt: Date;
}

const SearchSchema = new Schema<ISearch>(
  {
    cacheKey: { type: String, required: true, unique: true },
    type: { type: String, enum: ["business", "intent"], required: true },
    niche: { type: String, required: true },
    city: { type: String, required: true },
    country: { type: String, required: true },
    query: { type: String, required: true },
    resultCount: { type: Number, default: 0 },
    serpApiCreditsUsed: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

SearchSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Search: Model<ISearch> =
  mongoose.models.Search || mongoose.model<ISearch>("Search", SearchSchema);
