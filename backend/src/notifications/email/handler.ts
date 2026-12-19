import { z } from "zod";
import type { ChannelHandler } from "../dispatcher.ts";
import { PermanentFailure } from "../events.ts";
import { incidentEmail, recoveryEmail } from "./templates.ts";

export const emailDelivery = z.strictObject({ to: z.email() });

export interface EmailProvider {
  send(message: { to: string; subject: string; text: string; html: string }): Promise<void>;
  close?(): void;
}

export function emailHandler(provider: EmailProvider, origin: string): ChannelHandler {
  return async (event, delivery) => {
    const recipient = emailDelivery.safeParse(delivery);
    if (!recipient.success) throw new PermanentFailure("Invalid recipient");
    const content = event.event === "incident" ? incidentEmail(event, origin) : recoveryEmail(event, origin);
    await provider.send({ ...recipient.data, ...content });
  };
}
