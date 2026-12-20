import { Router } from "express";
import { z } from "zod";
import { Lead } from "../models/Lead";
import { FollowUp } from "../models/FollowUp";
import { validateBody } from "../middleware/validate";

const router = Router();

router.get("/", async (req, res, next) => {
  try {
    const {
      hasPhone,
      noWebsite,
      ratingBelow4,
      hotOnly,
      status,
      q,
      page = "1",
      limit = "50",
    } = req.query as Record<string, string>;

    const filter: any = {};
    if (hasPhone === "true") filter.phone = { $type: "string", $ne: "" };
    if (noWebsite === "true")
      filter.$or = [{ website: null }, { website: "" }];
    if (ratingBelow4 === "true") filter.rating = { $lt: 4, $ne: null };
    if (hotOnly === "true") filter.leadScore = { $gte: 70 };
    if (status) filter.status = status;
    if (q) {
      filter.$and = [
        ...(filter.$and || []),
        {
          $or: [
            { name: { $regex: q, $options: "i" } },
            { category: { $regex: q, $options: "i" } },
            { phone: { $regex: q, $options: "i" } },
          ],
        },
      ];
    }

    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(200, Math.max(1, parseInt(limit)));

    const [items, total] = await Promise.all([
      Lead.find(filter)
        .sort({ leadScore: -1, createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      Lead.countDocuments(filter),
    ]);

    res.json({ items, total, page: pageNum, limit: limitNum });
  } catch (e) {
    next(e);
  }
});

const patchSchema = z.object({
  status: z
    .enum([
      "New",
      "Messaged",
      "Replied",
      "Interested",
      "Client",
      "Not Interested",
    ])
    .optional(),
  note: z.string().nullable().optional(),
  followUpDate: z.string().nullable().optional(),
});

router.patch("/:id", validateBody(patchSchema), async (req, res, next) => {
  try {
    const lead = await Lead.findById(req.params.id);
    if (!lead) return res.status(404).json({ error: "Lead not found" });

    if (req.body.status) {
      lead.status = req.body.status;
      if (req.body.status === "Messaged" && !lead.contactedAt) {
        lead.contactedAt = new Date();
      }
    }
    if (req.body.note !== undefined) lead.note = req.body.note;
    if (req.body.followUpDate !== undefined) {
      lead.followUpDate = req.body.followUpDate
        ? new Date(req.body.followUpDate)
        : null;
    }
    await lead.save();
    res.json(lead);
  } catch (e) {
    next(e);
  }
});

const followUpSchema = z.object({
  note: z.string().default(""),
  followUpDate: z.string(),
});

router.post("/:id/followups", validateBody(followUpSchema), async (req, res, next) => {
  try {
    const lead = await Lead.findById(req.params.id);
    if (!lead) return res.status(404).json({ error: "Lead not found" });

    const fu = await FollowUp.create({
      leadId: lead._id,
      note: req.body.note,
      followUpDate: new Date(req.body.followUpDate),
    });
    lead.followUpDate = new Date(req.body.followUpDate);
    await lead.save();

    res.json(fu);
  } catch (e) {
    next(e);
  }
});

export default router;
