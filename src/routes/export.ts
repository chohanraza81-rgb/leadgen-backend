import { Router } from "express";
import { Lead } from "../models/Lead";
import { leadsToCsv, leadsToExcel } from "../services/export";

const router = Router();

router.get("/", async (req, res, next) => {
  try {
    const { format = "csv", ...rest } = req.query as Record<string, string>;

    const filter: any = {};
    if (rest.hasPhone === "true")
      filter.phone = { $type: "string", $ne: "" };
    if (rest.noWebsite === "true")
      filter.$or = [{ website: null }, { website: "" }];
    if (rest.ratingBelow4 === "true") filter.rating = { $lt: 4, $ne: null };
    if (rest.hotOnly === "true") filter.leadScore = { $gte: 70 };
    if (rest.status) filter.status = rest.status;

    const leads = await Lead.find(filter).sort({ leadScore: -1 }).lean();

    if (format === "excel") {
      const buf = leadsToExcel(leads as any);
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader("Content-Disposition", 'attachment; filename="leads.xlsx"');
      return res.send(buf);
    }

    const csv = leadsToCsv(leads as any);
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", 'attachment; filename="leads.csv"');
    res.send(csv);
  } catch (e) {
    next(e);
  }
});

export default router;
