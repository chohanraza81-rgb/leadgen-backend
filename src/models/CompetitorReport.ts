import mongoose, { Schema, Document, Model } from "mongoose";

export interface ICompetitor {
  name: string;
  rating: number | null;
  reviews: number | null;
  category: string | null;
  placeId: string;
  website: string | null;
}

export interface ICompetitorReport extends Document {
  leadId: mongoose.Types.ObjectId;
  competitors: ICompetitor[];
  generatedAt: Date;
}

const CompetitorReportSchema = new Schema<ICompetitorReport>(
  {
    leadId: { type: Schema.Types.ObjectId, ref: "Lead", required: true },
    competitors: [
      {
        name: String,
        rating: Number,
        reviews: Number,
        category: String,
        placeId: String,
        website: String,
      },
    ],
    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

CompetitorReportSchema.index({ leadId: 1 }, { unique: true });

export const CompetitorReport: Model<ICompetitorReport> =
  mongoose.models.CompetitorReport ||
  mongoose.model<ICompetitorReport>("CompetitorReport", CompetitorReportSchema);
