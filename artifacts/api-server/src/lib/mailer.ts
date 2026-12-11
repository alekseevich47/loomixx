import nodemailer, { type Transporter } from "nodemailer";
import { logger } from "./logger";

export type MailResult = { ok: true } | { ok: false; reason: "missing_config" | "send_failed" };

let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  if (!user || !pass) return null;
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 465);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST?.trim() || "smtp.yandex.ru",
      port,
      secure: port === 465,
      auth: { user, pass },
    });
  }
  return transporter;
}

export async function sendMail(message: {
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
}): Promise<MailResult> {
  const transport = getTransporter();
  if (!transport) return { ok: false, reason: "missing_config" };
  const from = process.env.SMTP_USER!.trim();
  const to = process.env.LEAD_EMAIL_TO?.trim() || from;
  try {
    await transport.sendMail({
      from: `"Loomixx — заявки" <${from}>`,
      to,
      replyTo: message.replyTo,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
    return { ok: true };
  } catch (error) {
    logger.error({ err: error }, "lead mail send failed");
    return { ok: false, reason: "send_failed" };
  }
}
