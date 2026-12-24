import {Router} from "express";
import {
    createEditingJob,
    getEditingJob,
    getEditingJobsByProjectId,
    cancelEditingJob,
    retryEditingJob
} from "../controllers/editingJob.controller.js";
import { authMiddleware } from "../middleware/auth.middleware.js";

const editingJobRouter = Router();

editingJobRouter.post("/create", authMiddleware, createEditingJob);
editingJobRouter.get("/:jobId/one-job", authMiddleware, getEditingJob);
editingJobRouter.get("/project/:projectId/jobs", authMiddleware, getEditingJobsByProjectId);
editingJobRouter.patch("/:jobId/cancel", authMiddleware, cancelEditingJob);
editingJobRouter.post("/:jobId/retry", authMiddleware, retryEditingJob);
export default editingJobRouter;