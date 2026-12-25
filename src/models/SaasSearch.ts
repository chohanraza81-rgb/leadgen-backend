import mongoose, { Schema, Document, Model } from "mongoose";

export interface ISaasCompetitor {
  name: string;
  url: string;
  snippet: string;
  rank: number;
}

export interface ISaasSearch extends Document {
  type: "competitors" | "content";
  category: string | null;
  toolName: string | null;
  query: string;
  competitors: ISaasCompetitor[];
  relatedSearches: string[];
  createdAt: Date;
}

const SaasSearchSchema = new Schema<ISaasSearch>(
  {
    type: {
      type: String,
      enum: ["competitors", "content"],
      required: true,
    },
    category: { type: String, default: null },
    toolName: { type: String, default: null },
    query: { type: String, required: true },
    competitors: [
      {
        name: String,
        url: String,
        snippet: String,
        rank: Number,
      },
    ],
    relatedSearches: { type: [String], default: [] },
  },
  { timestamps: true }
);

SaasSearchSchema.index({ type: 1, createdAt: -1 });
SaasSearchSchema.index({ category: 1 });
SaasSearchSchema.index({ toolName: 1 });

export const SaasSearch: Model<ISaasSearch> =
  mongoose.models.SaasSearch ||
  mongoose.model<ISaasSearch>("SaasSearch", SaasSearchSchema);
