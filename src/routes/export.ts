import { Router } from "express";
import { Lead } from "../models/Lead";
import { leadsToCsv, leadsToExcel } from "../services/export";

const router = Router();

function buildFilter(query: Record<string, string>) {
  const filter: any = {};
  if (query.hasPhone === "true")
    filter.phone = { $type: "string", $ne: "" };
  if (query.noWebsite === "true")
    filter.$or = [{ website: null }, { website: "" }];
  if (query.ratingBelow4 === "true")
    filter.rating = { $lt: 4, $ne: null };
  if (query.hotOnly === "true") filter.leadScore = { $gte: 70 };
  if (query.status) filter.status = query.status;
  if (query.q) {
    filter.$and = [
      {
        $or: [
          { name: { $regex: query.q, $options: "i" } },
          { category: { $regex: query.q, $options: "i" } },
          { phone: { $regex: query.q, $options: "i" } },
          { email: { $regex: query.q, $options: "i" } },
        ],
      },
    ];
  }
  return filter;
}

router.get("/", async (req, res, next) => {
  try {
    const { format = "csv", ...rest } = req.query as Record<string, string>;
    const filter = buildFilter(rest);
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

    if (format === "markdown") {
      const md = buildMarkdown(leads);
      res.setHeader("Content-Type", "text/markdown");
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="leads.md"'
      );
      return res.send(md);
    }

    if (format === "json") {
      res.setHeader("Content-Type", "application/json");
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="leads.json"'
      );
      return res.send(JSON.stringify(leads, null, 2));
    }

    const csv = leadsToCsv(leads as any);
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", 'attachment; filename="leads.csv"');
    res.send(csv);
  } catch (e) {
    next(e);
  }
});

function buildMarkdown(leads: any[]): string {
  const lines: string[] = [];
  lines.push("# Leads Export");
  lines.push("");
  lines.push(`Total: ${leads.length} leads`);
  lines.push("");

  for (const l of leads) {
    lines.push(`## ${l.name}`);
    lines.push("");
    if (l.category) lines.push(`- **Category:** ${l.category}`);
    if (l.city || l.country)
      lines.push(`- **Location:** ${[l.city, l.country].filter(Boolean).join(", ")}`);
    if (l.rating !== null && l.rating !== undefined)
      lines.push(`- **Rating:** ${l.rating} (${l.reviews ?? 0} reviews)`);
    if (l.phone) lines.push(`- **Phone:** ${l.phone}`);
    if (l.email) lines.push(`- **Email:** ${l.email}`);
    if (l.website) lines.push(`- **Website:** ${l.website}`);
    lines.push(`- **Score:** ${l.leadScore}`);
    if (l.scoreReasons?.length)
      lines.push(`- **Score reasons:** ${l.scoreReasons.join(", ")}`);
    lines.push(`- **Status:** ${l.status}`);
    if (l.note) lines.push(`- **Note:** ${l.note}`);
    if (l.followUpDate)
      lines.push(
        `- **Follow-up:** ${new Date(l.followUpDate).toLocaleDateString()}`
      );
    lines.push("");
    lines.push("---");
    lines.push("");
  }

  return lines.join("\n");
}

export default router;
