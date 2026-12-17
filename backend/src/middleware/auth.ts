import type { NextFunction, Request, Response } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { getAuth, type AuthSession } from "../config/auth.ts";

/**
 * Resolves the current Better Auth session from incoming request cookies/headers.
 */
export async function getRequestSession(
  req: Request,
): Promise<AuthSession | null> {
  return getAuth().api.getSession({
    headers: fromNodeHeaders(req.headers),
  });
}

/**
 * Protects Express routes by requiring an active Better Auth session.
 */
export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const session = await getRequestSession(req);

    if (!session) {
      res.status(401).json({
        error: "Unauthorized",
        message: "Authentication required.",
      });
      return;
    }

    req.authSession = session;
    req.user = session.user;
    next();
  } catch (error) {
    next(error);
  }
}
