import { Router } from "express";
import {
  createMonitor,
  deleteMonitor,
  getHeartbeatHistory,
  getMonitorById,
  getMonitors,
  updateMonitor,
} from "../controllers/monitor.controller.ts";
import { requireAuth } from "../middleware/auth.ts";

const monitorRouter = Router();

monitorRouter.use(requireAuth);

monitorRouter.post("/", createMonitor);
monitorRouter.get("/", getMonitors);
monitorRouter.get("/:id", getMonitorById);
monitorRouter.get("/:id/heartbeats", getHeartbeatHistory);
monitorRouter.patch("/:id", updateMonitor);
monitorRouter.delete("/:id", deleteMonitor);

export default monitorRouter;
