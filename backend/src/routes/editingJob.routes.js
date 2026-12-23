import {Router} from "express";
import {createEditingJob,getEditingJob,getEditingJobsByProjectId} from "../controllers/editingJob.controller.js";
import { authMiddleware } from "../middleware/auth.middleware.js";

const editingJobRouter = Router();

editingJobRouter.post("/create", authMiddleware, createEditingJob);
editingJobRouter.get("/:jobId/one-job", authMiddleware, getEditingJob);
editingJobRouter.get("/project/:projectId/jobs", authMiddleware, getEditingJobsByProjectId);
export default editingJobRouter;