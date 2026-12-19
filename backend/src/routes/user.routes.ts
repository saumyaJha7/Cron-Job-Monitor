import { Router } from "express";
import { requireAuth } from "../middleware/auth.ts";

const userRouter = Router();

/**
 * Protected route returning the authenticated user and non-sensitive session metadata.
 */
userRouter.get("/me", requireAuth, (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const session = req.authSession?.session;
  res.json({
    user: req.user,
    session: session
      ? {
          id: session.id,
          userId: session.userId,
          expiresAt: session.expiresAt,
          createdAt: session.createdAt,
          updatedAt: session.updatedAt,
        }
      : undefined,
  });
});

export default userRouter;
