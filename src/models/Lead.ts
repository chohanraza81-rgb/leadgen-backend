import mongoose, { Schema, Document, Model } from "mongoose";

export type LeadStatus =
  | "New"
  | "Messaged"
  | "Replied"
  | "Interested"
  | "Client"
  | "Not Interested";

export interface ILead extends Document {
  placeId: string;
  name: string;
  category: string | null;
  rating: number | null;
  reviews: number | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  social: string[];
  address: string | null;
  city: string;
  country: string;
  niche: string;
  leadScore: number;
  scoreReasons: string[];
  status: LeadStatus;
  note: string | null;
  followUpDate: Date | null;
  contactedAt: Date | null;
  source: "google_maps";
  createdAt: Date;
  updatedAt: Date;
}

const LeadSchema = new Schema<ILead>(
  {
    placeId: { type: String, required: true },
    name: { type: String, required: true },
    category: { type: String, default: null },
    rating: { type: Number, default: null },
    reviews: { type: Number, default: null },
    phone: { type: String, default: null },
    email: { type: String, default: null },
    website: { type: String, default: null },
    social: { type: [String], default: [] },
    address: { type: String, default: null },
    city: { type: String, required: true },
    country: { type: String, required: true },
    niche: { type: String, required: true },
    leadScore: { type: Number, default: 0 },
    scoreReasons: { type: [String], default: [] },
    status: {
      type: String,
      enum: [
        "New",
        "Messaged",
        "Replied",
        "Interested",
        "Client",
        "Not Interested",
      ],
      default: "New",
    },
    note: { type: String, default: null },
    followUpDate: { type: Date, default: null },
    contactedAt: { type: Date, default: null },
    source: { type: String, default: "google_maps" },
  },
  { timestamps: true }
);

// Unique partial index on placeId
LeadSchema.index(
  { placeId: 1 },
  { unique: true, partialFilterExpression: { placeId: { $type: "string" } } }
);

// Unique partial index on phone (non-empty strings only)
LeadSchema.index(
  { phone: 1 },
  {
    unique: true,
    partialFilterExpression: { phone: { $type: "string", $ne: "" } },
  }
);

LeadSchema.index({ email: 1 }, { sparse: true });
LeadSchema.index({ city: 1, country: 1, niche: 1 });
LeadSchema.index({ leadScore: -1 });
LeadSchema.index({ status: 1 });
LeadSchema.index({ followUpDate: 1 });

export const Lead: Model<ILead> =
  mongoose.models.Lead || mongoose.model<ILead>("Lead", LeadSchema);
