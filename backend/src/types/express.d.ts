import type { AuthSession, AuthUser } from "../config/auth.ts";

declare global {
  namespace Express {
    interface Request {
      authSession?: AuthSession;
      user?: AuthUser;
    }
  }
}

export {};
