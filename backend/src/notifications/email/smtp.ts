import nodemailer from "nodemailer";
import type { NotificationConfig } from "../config.ts";
import { PermanentFailure } from "../events.ts";
import type { EmailProvider } from "./handler.ts";

export function smtpFailure(error: unknown) {
  if (error && typeof error === "object" &&
      "command" in error && error.command === "RCPT TO" &&
      "responseCode" in error && typeof error.responseCode === "number" &&
      error.responseCode >= 500 && error.responseCode < 600 &&
      "response" in error && typeof error.response === "string" &&
      /^5\d\d[ -]5\.1\.[126]\b/.test(error.response)) {
    return new PermanentFailure("Recipient rejected");
  }
  return new Error("SMTP delivery failed");
}

export function smtpProvider(config: NotificationConfig): EmailProvider {
  const transporter = nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_SECURE,
    requireTLS: config.SMTP_REQUIRE_TLS,
    auth: { user: config.SMTP_USER, pass: config.SMTP_PASS },
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 15000,
    dnsTimeout: 5000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  return {
    async send(message) {
      try {
        const result = await transporter.sendMail({ ...message, from: config.SMTP_FROM });
        if (
          result.accepted.length !== 1 ||
          String(result.accepted[0]).toLowerCase() !== message.to.toLowerCase()
        ) {
          throw new Error("No acceptance");
        }
      } catch (error) {
        throw smtpFailure(error);
      }
    },
    close: () => transporter.close(),
  };
}
