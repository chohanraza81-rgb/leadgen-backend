import { Router } from "express";
import { Lead } from "../models/Lead";
import { getSerpApiAccount } from "../services/account";

const router = Router();

router.get("/", async (_req, res, next) => {
  try {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const [
      totalLeads,
      hotLeads,
      contactedToday,
      replies,
      clientsWon,
      account,
    ] = await Promise.all([
      Lead.countDocuments({}),
      Lead.countDocuments({ leadScore: { $gte: 70 } }),
      Lead.countDocuments({
        contactedAt: { $gte: startOfDay, $lte: endOfDay },
      }),
      Lead.countDocuments({ status: "Replied" }),
      Lead.countDocuments({ status: "Client" }),
      getSerpApiAccount(),
    ]);

    res.json({
      totalLeads,
      hotLeads,
      contactedToday,
      replies,
      clientsWon,
      remainingSearches: account.remainingSearches,
    });
  } catch (e) {
    next(e);
  }
});

export default router;
