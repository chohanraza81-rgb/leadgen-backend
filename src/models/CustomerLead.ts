import mongoose, { Schema, Document, Model } from "mongoose";

export interface ICustomerLead extends Document {
  link: string;
  title: string;
  platform: string | null;
  date: string | null;
  snippet: string;
  whatTheyNeed: string;
  query: string;
  city: string;
  service: string;
  createdAt: Date;
}

const CustomerLeadSchema = new Schema<ICustomerLead>(
  {
    link: { type: String, required: true },
    title: { type: String, required: true },
    platform: { type: String, default: null },
    date: { type: String, default: null },
    snippet: { type: String, default: "" },
    whatTheyNeed: { type: String, default: "" },
    query: { type: String, required: true },
    city: { type: String, required: true },
    service: { type: String, required: true },
  },
  { timestamps: true }
);

CustomerLeadSchema.index({ link: 1 }, { unique: true });
CustomerLeadSchema.index({ city: 1, service: 1 });

export const CustomerLead: Model<ICustomerLead> =
  mongoose.models.CustomerLead ||
  mongoose.model<ICustomerLead>("CustomerLead", CustomerLeadSchema);
