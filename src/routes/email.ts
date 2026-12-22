import { Router } from "express";
import { z } from "zod";
import axios from "axios";
import { validateBody } from "../middleware/validate";
import { env } from "../config/env";
import { Lead } from "../models/Lead";

const router = Router();

const sendSchema = z.object({
  to: z.string().email(),
  subject: z.string().min(1),
  htmlContent: z.string().min(1),
  attachments: z
    .array(
      z.object({
        name: z.string(),
        content: z.string(),
      })
    )
    .optional(),
});

const bulkSchema = z.object({
  leadIds: z.array(z.string()).min(1),
  subject: z.string().min(1),
  htmlContent: z.string().min(1),
});

router.get("/status", (_req, res) => {
  res.json({
    keyPresent: !!env.BREVO_API_KEY,
    senderEmail: env.BREVO_SENDER_EMAIL || null,
    senderName: env.BREVO_SENDER_NAME || null,
  });
});

router.post("/send", validateBody(sendSchema), async (req, res, next) => {
  try {
    if (!env.BREVO_API_KEY) {
      return res
        .status(400)
        .json({ error: "BREVO_API_KEY missing in backend .env" });
    }
    if (!env.BREVO_SENDER_EMAIL) {
      return res
        .status(400)
        .json({ error: "BREVO_SENDER_EMAIL missing in backend .env" });
    }

    const { to, subject, htmlContent, attachments } = req.body;

    const payload: any = {
      sender: {
        name: env.BREVO_SENDER_NAME || "LeadGen",
        email: env.BREVO_SENDER_EMAIL,
      },
      to: [{ email: to }],
      subject,
      htmlContent,
    };
    if (attachments?.length) payload.attachment = attachments;

    const { data } = await axios.post(
      "https://api.brevo.com/v3/smtp/email",
      payload,
      {
        headers: {
          "api-key": env.BREVO_API_KEY,
          "Content-Type": "application/json",
        },
        timeout: 20000,
      }
    );

    res.json({ ok: true, messageId: data?.messageId || null });
  } catch (e: any) {
    const msg =
      e?.response?.data?.message || e?.message || "Brevo send failed";
    next(Object.assign(new Error(msg), { status: 502 }));
  }
});

router.post("/send-bulk", validateBody(bulkSchema), async (req, res, next) => {
  try {
    if (!env.BREVO_API_KEY) {
      return res
        .status(400)
        .json({ error: "BREVO_API_KEY missing in backend .env" });
    }
    if (!env.BREVO_SENDER_EMAIL) {
      return res
        .status(400)
        .json({ error: "BREVO_SENDER_EMAIL missing in backend .env" });
    }

    const { leadIds, subject, htmlContent } = req.body;

    const leads = await Lead.find({
      _id: { $in: leadIds },
      email: { $type: "string", $ne: "" },
    }).lean();

    if (leads.length === 0) {
      return res
        .status(400)
        .json({ error: "No selected leads have an email address" });
    }

    // Chunk into batches of 200 (safe under Brevo 2000 limit)
    const BATCH_SIZE = 200;
    let sent = 0;
    const messageIds: string[] = [];
    const failedBatches: { from: number; to: number; error: string }[] = [];

    for (let i = 0; i < leads.length; i += BATCH_SIZE) {
      const batch = leads.slice(i, i + BATCH_SIZE);

      const messageVersions = batch.map((l) => ({
        to: [{ email: l.email!, name: l.name }],
        subject: subject.replace(/\{\{name\}\}/g, l.name),
        htmlContent: htmlContent.replace(/\{\{name\}\}/g, l.name),
      }));

      try {
        const { data } = await axios.post(
          "https://api.brevo.com/v3/smtp/email",
          {
            sender: {
              name: env.BREVO_SENDER_NAME || "LeadGen",
              email: env.BREVO_SENDER_EMAIL,
            },
            subject,
            htmlContent,
            messageVersions,
          },
          {
            headers: {
              "api-key": env.BREVO_API_KEY,
              "Content-Type": "application/json",
            },
            timeout: 30000,
          }
        );
        sent += batch.length;
        if (data?.messageId) messageIds.push(data.messageId);
      } catch (err: any) {
        failedBatches.push({
          from: i,
          to: i + batch.length,
          error:
            err?.response?.data?.message || err?.message || "Batch failed",
        });
      }
    }

    // Mark sent leads as Messaged
    if (sent > 0) {
      await Lead.updateMany(
        { _id: { $in: leads.map((l) => l._id) } },
        { $set: { status: "Messaged", contactedAt: new Date() } }
      );
    }

    res.json({
      ok: sent > 0,
      sent,
      skipped: leadIds.length - leads.length,
      failedBatches,
      messageIds,
    });
  } catch (e: any) {
    const msg =
      e?.response?.data?.message || e?.message || "Bulk send failed";
    next(Object.assign(new Error(msg), { status: 502 }));
  }
});

export default router;
