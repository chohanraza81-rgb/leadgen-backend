import { Router } from "express";
import { FollowUp } from "../models/FollowUp";
import { Lead } from "../models/Lead";

const router = Router();

router.get("/today", async (_req, res, next) => {
  try {
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const items = await FollowUp.find({
      done: false,
      followUpDate: { $lte: endOfDay },
    })
      .sort({ followUpDate: 1 })
      .lean();

    const leadIds = items.map((i) => i.leadId);
    const leads = await Lead.find({
      _id: { $in: leadIds },
      status: { $nin: ["Client", "Not Interested"] },
    }).lean();

    const leadMap = new Map(leads.map((l) => [String(l._id), l]));
    const result = items
      .filter((i) => leadMap.has(String(i.leadId)))
      .map((i) => ({
        followUp: i,
        lead: leadMap.get(String(i.leadId)),
      }));

    res.json({ items: result });
  } catch (e) {
    next(e);
  }
});

router.patch("/:id", async (req, res, next) => {
  try {
    const update: any = {};
    if (req.body.followUpDate !== undefined) {
      update.followUpDate = new Date(req.body.followUpDate);
    }
    if (req.body.note !== undefined) update.note = req.body.note;
    if (req.body.done !== undefined) update.done = req.body.done;

    const fu = await FollowUp.findByIdAndUpdate(req.params.id, update, {
      new: true,
    });
    if (!fu) return res.status(404).json({ error: "FollowUp not found" });
    res.json(fu);
  } catch (e) {
    next(e);
  }
});

router.patch("/:id/done", async (req, res, next) => {
  try {
    const fu = await FollowUp.findByIdAndUpdate(
      req.params.id,
      { done: true },
      { new: true }
    );
    if (!fu) return res.status(404).json({ error: "FollowUp not found" });
    res.json(fu);
  } catch (e) {
    next(e);
  }
});

export default router;
