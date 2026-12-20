import mongoose, { Schema, Document, Model } from "mongoose";

export interface IFollowUp extends Document {
  leadId: mongoose.Types.ObjectId;
  note: string;
  followUpDate: Date;
  done: boolean;
  createdAt: Date;
}

const FollowUpSchema = new Schema<IFollowUp>(
  {
    leadId: { type: Schema.Types.ObjectId, ref: "Lead", required: true },
    note: { type: String, default: "" },
    followUpDate: { type: Date, required: true },
    done: { type: Boolean, default: false },
  },
  { timestamps: true }
);

FollowUpSchema.index({ leadId: 1 });
FollowUpSchema.index({ followUpDate: 1, done: 1 });

export const FollowUp: Model<IFollowUp> =
  mongoose.models.FollowUp || mongoose.model<IFollowUp>("FollowUp", FollowUpSchema);
