import { Router } from "express";
import { recordHeartbeat } from "../controllers/heartbeat.controller.ts";

const heartbeatRouter = Router();

heartbeatRouter.post("/:secretToken", recordHeartbeat);

export default heartbeatRouter;
