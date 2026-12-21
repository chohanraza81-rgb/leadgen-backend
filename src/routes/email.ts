import { Router } from "express";
import { z } from "zod";
import axios from "axios";
import { validateBody } from "../middleware/validate";
import { env } from "../config/env";

const router = Router();

const sendSchema = z.object({
  to: z.string().email(),
  subject: z.string().min(1),
  htmlContent: z.string().min(1),
  attachments: z
    .array(
      z.object({
        name: z.string(),
        content: z.string(), // base64
      })
    )
    .optional(),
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

export default router;
