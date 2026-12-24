import mongoose, { Schema, Document, Model } from "mongoose";

export interface ISeoContent extends Document {
  leadId: mongoose.Types.ObjectId;
  query: string;
  intent: string;
  suggestedContent: string;
  createdAt: Date;
}

const SeoContentSchema = new Schema<ISeoContent>(
  {
    leadId: { type: Schema.Types.ObjectId, ref: "Lead", required: true },
    query: { type: String, required: true },
    intent: { type: String, default: "" },
    suggestedContent: { type: String, default: "" },
  },
  { timestamps: true }
);

SeoContentSchema.index({ leadId: 1 });

export const SeoContent: Model<ISeoContent> =
  mongoose.models.SeoContent ||
  mongoose.model<ISeoContent>("SeoContent", SeoContentSchema);
