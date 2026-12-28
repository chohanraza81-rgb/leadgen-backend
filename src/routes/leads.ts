import { Router } from "express";
import { z } from "zod";
import { Lead } from "../models/Lead";
import { FollowUp } from "../models/FollowUp";
import { validateBody } from "../middleware/validate";

const router = Router();

// ===== GET /new =====
router.get("/new", async (req, res, next) => {
  try {
    const { limit = "50" } = req.query as Record<string, string>;
    const limitNum = Math.min(200, Math.max(1, parseInt(limit)));

    const items = await Lead.find({ status: "New" })
      .sort({ createdAt: -1 })
      .limit(limitNum)
      .lean();

    res.json({ items, total: items.length });
  } catch (e) {
    next(e);
  }
});

// ===== GET /history =====
router.get("/history", async (req, res, next) => {
  try {
    const { limit = "100" } = req.query as Record<string, string>;
    const limitNum = Math.min(500, Math.max(1, parseInt(limit)));

    const items = await Lead.find({ status: { $ne: "New" } })
      .sort({ updatedAt: -1 })
      .limit(limitNum)
      .lean();

    res.json({ items, total: items.length });
  } catch (e) {
    next(e);
  }
});

// ===== GET / (filtered) =====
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
      sort = "leadScore",
      order = "desc",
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
            { email: { $regex: q, $options: "i" } },
            { website: { $regex: q, $options: "i" } },
          ],
        },
      ];
    }

    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(200, Math.max(1, parseInt(limit)));

    const allowedSort = [
      "leadScore",
      "rating",
      "reviews",
      "name",
      "createdAt",
      "updatedAt",
    ];
    const sortField = allowedSort.includes(sort) ? sort : "leadScore";
    const sortOrder = order === "asc" ? 1 : -1;

    const [items, total] = await Promise.all([
      Lead.find(filter)
        .sort({ [sortField]: sortOrder, createdAt: -1 })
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

// ===== BULK ROUTES =====

router.post("/bulk-delete", async (req, res, next) => {
  try {
    const ids = req.body?.ids;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: "ids array required" });
    }
    const result = await Lead.deleteMany({ _id: { $in: ids } });
    await FollowUp.deleteMany({ leadId: { $in: ids } });
    res.json({ ok: true, deleted: result.deletedCount });
  } catch (e) {
    next(e);
  }
});

router.post("/bulk-status", async (req, res, next) => {
  try {
    const { ids, status } = req.body || {};
    if (!Array.isArray(ids) || ids.length === 0 || !status) {
      return res.status(400).json({ error: "ids and status required" });
    }
    const allowed = [
      "New",
      "Messaged",
      "Replied",
      "Interested",
      "Client",
      "Not Interested",
    ];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: "Invalid status" });
    }
    const update: any = { status };
    if (status === "Messaged") update.contactedAt = new Date();
    const result = await Lead.updateMany(
      { _id: { $in: ids } },
      { $set: update }
    );
    res.json({ ok: true, modified: result.modifiedCount });
  } catch (e) {
    next(e);
  }
});

// ===== SINGLE LEAD ROUTES =====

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

router.delete("/:id", async (req, res, next) => {
  try {
    const lead = await Lead.findByIdAndDelete(req.params.id);
    if (!lead) return res.status(404).json({ error: "Lead not found" });
    await FollowUp.deleteMany({ leadId: lead._id });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

const followUpSchema = z.object({
  note: z.string().default(""),
  followUpDate: z.string(),
});

router.post(
  "/:id/followups",
  validateBody(followUpSchema),
  async (req, res, next) => {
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
  }
);

export default router;
