import dotenv from "dotenv";
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { getClient, getDB } from "./db.ts";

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
      const trimmed = origin.trim();
      if (trimmed) {
        origins.add(trimmed);
      }
    }
  }

  return [...origins];
}

function createAuth() {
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

  return betterAuth({
    appName: "Cron Job Monitor",
    baseURL,
    secret,
    database: mongodbAdapter(getDB(), {
      client: getClient(),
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
}

export type AuthInstance = ReturnType<typeof createAuth>;
export type AuthSession = AuthInstance["$Infer"]["Session"];
export type AuthUser = AuthSession["user"];

let authInstance: AuthInstance | null = null;

/**
 * Initializes the Better Auth instance after MongoDB is connected.
 */
export function initAuth(): AuthInstance {
  if (!authInstance) {
    authInstance = createAuth();
  }
  return authInstance;
}

/**
 * Returns the initialized Better Auth instance (lazily creating it if DB is ready).
 */
export function getAuth(): AuthInstance {
  return initAuth();
}
