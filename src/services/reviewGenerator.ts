import { Lead } from "../models/Lead";
import { ReviewRequest } from "../models/ReviewRequest";

export async function addReviewRequest(
  leadId: string,
  patientName: string,
  patientPhone: string
) {
  const lead = await Lead.findById(leadId);
  if (!lead) throw new Error("Lead not found");

  const reviewLink = `https://search.google.com/local/writereview?placeid=${lead.placeId}`;

  const req = await ReviewRequest.create({
    leadId: lead._id,
    patientName,
    patientPhone,
    status: "pending",
    reviewLink,
  });

  return req;
}

export async function getReviewRequests(leadId: string) {
  return ReviewRequest.find({ leadId }).sort({ createdAt: -1 }).lean();
}

export async function markReviewSent(requestId: string) {
  return ReviewRequest.findByIdAndUpdate(
    requestId,
    { status: "sent", sentAt: new Date() },
    { new: true }
  );
}

export async function markReviewCompleted(requestId: string) {
  return ReviewRequest.findByIdAndUpdate(
    requestId,
    { status: "reviewed", reviewedAt: new Date() },
    { new: true }
  );
}
