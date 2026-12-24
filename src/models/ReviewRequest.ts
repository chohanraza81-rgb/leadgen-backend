import mongoose, { Schema, Document, Model } from "mongoose";

export interface IReviewRequest extends Document {
  leadId: mongoose.Types.ObjectId;
  patientName: string;
  patientPhone: string;
  status: "pending" | "sent" | "reviewed";
  sentAt: Date | null;
  reviewedAt: Date | null;
  reviewLink: string | null;
  createdAt: Date;
}

const ReviewRequestSchema = new Schema<IReviewRequest>(
  {
    leadId: { type: Schema.Types.ObjectId, ref: "Lead", required: true },
    patientName: { type: String, required: true },
    patientPhone: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending", "sent", "reviewed"],
      default: "pending",
    },
    sentAt: { type: Date, default: null },
    reviewedAt: { type: Date, default: null },
    reviewLink: { type: String, default: null },
  },
  { timestamps: true }
);

ReviewRequestSchema.index({ leadId: 1 });
ReviewRequestSchema.index({ status: 1 });

export const ReviewRequest: Model<IReviewRequest> =
  mongoose.models.ReviewRequest ||
  mongoose.model<IReviewRequest>("ReviewRequest", ReviewRequestSchema);
