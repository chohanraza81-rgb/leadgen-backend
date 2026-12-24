import mongoose, { Schema, Document, Model } from "mongoose";

export interface IGbpAudit extends Document {
  leadId: mongoose.Types.ObjectId;
  placeId: string;
  businessName: string;
  city: string;
  country: string;
  categories: string[];
  services: string[];
  photosCount: number;
  qaCount: number;
  reviewsCount: number;
  rating: number | null;
  missingItems: string[];
  score: number;
  auditedAt: Date;
}

const GbpAuditSchema = new Schema<IGbpAudit>(
  {
    leadId: { type: Schema.Types.ObjectId, ref: "Lead", required: true },
    placeId: { type: String, required: true },
    businessName: { type: String, required: true },
    city: { type: String, required: true },
    country: { type: String, required: true },
    categories: { type: [String], default: [] },
    services: { type: [String], default: [] },
    photosCount: { type: Number, default: 0 },
    qaCount: { type: Number, default: 0 },
    reviewsCount: { type: Number, default: 0 },
    rating: { type: Number, default: null },
    missingItems: { type: [String], default: [] },
    score: { type: Number, default: 0 },
    auditedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

GbpAuditSchema.index({ leadId: 1 }, { unique: true });
GbpAuditSchema.index({ placeId: 1 });

export const GbpAudit: Model<IGbpAudit> =
  mongoose.models.GbpAudit ||
  mongoose.model<IGbpAudit>("GbpAudit", GbpAuditSchema);
