import mongoose, { Schema, Document, Model } from "mongoose";

export interface ISaasContentQuery extends Document {
  toolName: string;
  query: string;
  results: {
    name: string;
    url: string;
    snippet: string;
    rank: number;
  }[];
  relatedSearches: string[];
  peopleAlsoAsk: string[];
  createdAt: Date;
}

const SaasContentQuerySchema = new Schema<ISaasContentQuery>(
  {
    toolName: { type: String, required: true },
    query: { type: String, required: true },
    results: [
      {
        name: String,
        url: String,
        snippet: String,
        rank: Number,
      },
    ],
    relatedSearches: { type: [String], default: [] },
    peopleAlsoAsk: { type: [String], default: [] },
  },
  { timestamps: true }
);

SaasContentQuerySchema.index({ toolName: 1, createdAt: -1 });
SaasContentQuerySchema.index({ query: 1 });

export const SaasContentQuery: Model<ISaasContentQuery> =
  mongoose.models.SaasContentQuery ||
  mongoose.model<ISaasContentQuery>(
    "SaasContentQuery",
    SaasContentQuerySchema
  );
