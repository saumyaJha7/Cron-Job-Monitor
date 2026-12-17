import { Router } from "express";
import { requireAuth } from "../middleware/auth.ts";

const userRouter = Router();

/**
 * Example protected route returning the authenticated user and active session.
 */
userRouter.get("/me", requireAuth, (req, res) => {
  res.json({
    user: req.user,
    session: req.authSession?.session,
  });
});

export default userRouter;
