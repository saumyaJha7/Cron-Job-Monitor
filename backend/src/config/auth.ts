import dotenv from "dotenv";
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { authClient, authDb } from "./db.ts";
import { normalizeOrigin } from "../utils/redact.ts";

dotenv.config({
  path: new URL("../../.env", import.meta.url),
  quiet: true,
});

function getTrustedOrigins(): string[] {
  const origins = new Set<string>();
  const rawValues = [
    process.env.CLIENT_ORIGIN,
    process.env.BETTER_AUTH_TRUSTED_ORIGINS,
  ];

  for (const raw of rawValues) {
    if (!raw) {
      continue;
    }
    for (const origin of raw.split(",")) {
      const normalized = normalizeOrigin(origin);
      if (normalized) {
        origins.add(normalized);
      }
    }
  }

  return [...origins];
}

const secret = process.env.BETTER_AUTH_SECRET?.trim();
if (!secret) {
  throw new Error(
    "BETTER_AUTH_SECRET is not defined in environment variables.",
  );
}

const baseURL =
  process.env.BETTER_AUTH_URL?.trim() ||
  `http://localhost:${Number(process.env.PORT) || 3000}`;

const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "";
const googleEnabled = Boolean(googleClientId && googleClientSecret);

const githubClientId = process.env.GITHUB_CLIENT_ID?.trim() ?? "";
const githubClientSecret = process.env.GITHUB_CLIENT_SECRET?.trim() ?? "";
const githubEnabled = Boolean(githubClientId && githubClientSecret);

if (!googleEnabled) {
  console.warn(
    "[auth] Google OAuth disabled: set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env to enable it.",
  );
}
if (!githubEnabled) {
  console.warn(
    "[auth] GitHub OAuth disabled: set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in .env to enable it.",
  );
}

export const auth = betterAuth({
  appName: "Cron Job Monitor",
  baseURL,
  secret,
  database: mongodbAdapter(authDb, {
    client: authClient,
  }),
  trustedOrigins: getTrustedOrigins(),
  socialProviders: {
    google: {
      clientId: googleClientId,
      clientSecret: googleClientSecret,
      enabled: googleEnabled,
    },
    github: {
      clientId: githubClientId,
      clientSecret: githubClientSecret,
      enabled: githubEnabled,
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // 24 hours
  },
  account: {
    encryptOAuthTokens: true,
  },
});

export type AuthSession = typeof auth.$Infer.Session;
export type AuthUser = AuthSession["user"];
