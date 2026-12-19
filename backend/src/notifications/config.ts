import { z } from "zod";

const flag = z.enum(["true", "false"]).transform(value => value === "true");
const number = (max: number) => z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.int().positive().max(max));
const local = (host: string) => ["localhost", "127.0.0.1", "[::1]"].includes(host);

const settings = z.object({
  REDIS_URL: z.url({ protocol: /^rediss?$/ }).refine(value => {
    const url = new URL(value);
    return !!url.hostname && /^\/?\d*$/.test(url.pathname) && !url.search && !url.hash && url.port !== "0";
  }),
  NOTIFICATION_WORKER_CONCURRENCY: number(100).default(5),
  NOTIFICATION_MAX_ATTEMPTS: number(20).default(5),
  NOTIFICATION_BACKOFF_MS: number(2_147_483_647).default(10_000),
  SMTP_HOST: z.string().trim().regex(/^[a-zA-Z0-9.-]+$/),
  SMTP_PORT: number(65535).default(587),
  SMTP_SECURE: flag.default(false),
  SMTP_REQUIRE_TLS: flag.default(true),
  SMTP_USER: z.string().trim().min(1),
  SMTP_PASS: z.string().min(1),
  SMTP_FROM: z.email(),
  FRONTEND_URL: z.url({ protocol: /^https?$/ }).refine(value => {
    const url = new URL(value);
    return !url.username && !url.password && !url.search && !url.hash && url.pathname === "/" &&
      (url.protocol === "https:" || local(url.hostname));
  }),
})
  .refine(c => c.SMTP_PORT !== 465 || c.SMTP_SECURE)
  .refine(c => c.NOTIFICATION_BACKOFF_MS * 2 ** Math.max(0, c.NOTIFICATION_MAX_ATTEMPTS - 2) <= 2_147_483_647)
  .refine(c => c.SMTP_PORT !== 587 || (!c.SMTP_SECURE && c.SMTP_REQUIRE_TLS))
  .refine(c => c.SMTP_SECURE || c.SMTP_REQUIRE_TLS || local(c.SMTP_HOST));

export type NotificationConfig = z.infer<typeof settings>;

export function readConfig(env: Record<string, string | undefined>): NotificationConfig | null {
  if (!flag.parse(env.NOTIFICATIONS_ENABLED ?? "false")) return null;
  return settings.parse(env);
}
