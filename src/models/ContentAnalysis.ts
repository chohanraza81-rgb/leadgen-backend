import mongoose, { Schema, Document, Model } from "mongoose";

export interface IContentAnalysis extends Document {
  query: string;
  urls: string[];
  pages: {
    url: string;
    title: string;
    wordCount: number;
    h1: string[];
    h2: string[];
    h3: string[];
    metaDescription: string;
  }[];
  averageWordCount: number;
  commonH2s: string[];
  commonH3s: string[];
  contentGaps: string[];
  totalAnalyzed: number;
  createdAt: Date;
}

const ContentAnalysisSchema = new Schema<IContentAnalysis>(
  {
    query: { type: String, required: true },
    urls: { type: [String], default: [] },
    pages: [
      {
        url: String,
        title: String,
        wordCount: Number,
        h1: [String],
        h2: [String],
        h3: [String],
        metaDescription: String,
      },
    ],
    averageWordCount: { type: Number, default: 0 },
    commonH2s: { type: [String], default: [] },
    commonH3s: { type: [String], default: [] },
    contentGaps: { type: [String], default: [] },
    totalAnalyzed: { type: Number, default: 0 },
  },
  { timestamps: true }
);

ContentAnalysisSchema.index({ query: 1, createdAt: -1 });

export const ContentAnalysis: Model<IContentAnalysis> =
  mongoose.models.ContentAnalysis ||
  mongoose.model<IContentAnalysis>(
    "ContentAnalysis",
    ContentAnalysisSchema
  );
