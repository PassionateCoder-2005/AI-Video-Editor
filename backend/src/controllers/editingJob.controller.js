import projectModel from "../models/project.models.js";
import videoModel from "../models/video.models.js";
import editingJobModel from "../models/editingJob.models.js";
import videoEditingQueue from "../queues/videoEditing.queue.js";
import mongoose from "mongoose";

export const createEditingJob = async (req, res, next) => {
    try {
        const {
    projectId,
    videoId,
    startTime,
    duration,
    smartCut,
    aiHighlights
} = req.body;
        const userId = req.user.id;
        if (
            !projectId ||
            !videoId ||
            startTime === undefined ||
            duration === undefined ||
            !Number.isFinite(startTime) ||
            !Number.isFinite(duration) ||
            startTime < 0 ||
            duration <= 0
        ) {
            const err = new Error("Project ID and Video ID are required");
            err.statusCode = 400;
            return next(err);
        }
        const project = await projectModel.findOne({ _id: projectId, userId });
        if (!project) {
            const err = new Error("Project not found");
            err.statusCode = 404;
            return next(err);
        }
        if (project.status === "deleting") {
            const err = new Error("Project is being deleted");
            err.statusCode = 409;
            return next(err);
        }

        const video = await videoModel.findOne({ _id: videoId, projectId, userId });
        if (!video) {
            const err = new Error("Video not found");
            err.statusCode = 404;
            return next(err);
        }
        const editingJob = await editingJobModel.create({
    userId,
    projectId,
    videoId,
    startTime,
    duration,
    smartCut: {
        enabled: smartCut?.enabled ?? false,
        minSceneDuration: smartCut?.minSceneDuration ?? 2,
        maxSceneDuration: smartCut?.maxSceneDuration ?? 10,
    },
    aiHighlights: {
        enabled: aiHighlights?.enabled ?? false,
    },
});
        await videoEditingQueue.add(
            "process-video",
            {
                editingJobId: editingJob._id.toString(),
                userId: userId.toString(),
                projectId: projectId.toString(),
                videoId: videoId.toString(),
            },
            {
                jobId: editingJob._id.toString(),
                attempts: 3,
                backoff: {
                    type: "exponential",
                    delay: 5000,
                },
                removeOnComplete: 100,
                removeOnFail: 500,
            }
        );
        return res.status(201).json({
            success: true,
            message: "Editing job created successfully",
            data: editingJob,
        });

    }
    catch (error) {
        next(error);
    }
}

export const getEditingJob = async (req, res, next) => {
    try {
        const { jobId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(jobId)) {
            const err = new Error("Invalid Job ID");
            err.statusCode = 400;
            return next(err);
        }
        const userId = req.user.id;
        const editingJob = await editingJobModel
            .findOne({
                _id: jobId,
                userId,
            })
            .populate("resultVideoId", "originalName type status");
        if (!editingJob) {
            const err = new Error("Editing job not found");
            err.statusCode = 404;
            return next(err);
        }
        return res.status(200).json({
            success: true,
            message: "Editing job fetched successfully",
            data: editingJob,
        });
    }
    catch (error) {
        next(error);
    }

}

export const getEditingJobsByProjectId = async (req, res, next) => {
    try {
        const { projectId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(projectId)) {
            const err = new Error("Invalid Project ID");
            err.statusCode = 400;
            return next(err);
        }
        const userId = req.user.id;
        const { status } = req.query;
        const allowedStatuses = [
            "queued",
            "processing",
            "completed",
            "failed",
            "cancelled"
        ];

        if (status && !allowedStatuses.includes(status)) {
            const err = new Error("Invalid editing job status");
            err.statusCode = 400;
            return next(err);
        }
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(
            50,
            Math.max(1, Number.parseInt(req.query.limit, 10) || 10)
        );

        const skip = (page - 1) * limit;
        const project = await projectModel.findOne({
            _id: projectId,
            userId,
        });
        if (!project) {
            const err = new Error("Project not found");
            err.statusCode = 404;
            return next(err);
        }
        const totalCount = await editingJobModel.countDocuments({
            projectId,
            userId,
            ...(status && { status }),
        });
        const editingJobs = await editingJobModel
            .find({
                projectId,
                userId,
                ...(status && { status }),
            })
            .populate("resultVideoId", "originalName type status")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);
        return res.status(200).json({
            success: true,
            message: "Editing jobs fetched successfully",
            data: {
                editingJobs,
                totalCount,
                currentPage: page,
                totalPages: Math.ceil(totalCount / limit),
                limit,
            },
        });
    }
    catch (error) {
        next(error);
    }
}

export const cancelEditingJob = async (req, res, next) => {
    try {
        const { jobId } = req.params;
        const userId = req.user.id;

        if (!mongoose.Types.ObjectId.isValid(jobId)) {
            const err = new Error("Invalid Job ID");
            err.statusCode = 400;
            return next(err);
        }

        const editingJob = await editingJobModel.findOne({
            _id: jobId,
            userId,
        });

        if (!editingJob) {
            const err = new Error("Editing job not found");
            err.statusCode = 404;
            return next(err);
        }

        if (editingJob.status !== "queued") {
            const err = new Error("Only queued jobs can be cancelled");
            err.statusCode = 400;
            return next(err);
        }

        const queueJob = await videoEditingQueue.getJob(jobId);

        if (queueJob) {
            await queueJob.remove();
        }

        editingJob.status = "cancelled";
        editingJob.stage = "cancelled";

        await editingJob.save();

        return res.status(200).json({
            success: true,
            message: "Editing job cancelled successfully",
            data: editingJob,
        });
    } catch (error) {
        next(error);
    }
};

export const retryEditingJob = async (req, res, next) => {
    try {
        const { jobId } = req.params;
        const userId = req.user.id;

        const editingJob = await editingJobModel.findOne({
            _id: jobId,
            userId,
        });

        if (!editingJob) {
            const err = new Error("Editing job not found");
            err.statusCode = 404;
            return next(err);
        }
        if (editingJob.status !== "failed") {
            const err = new Error("Only failed jobs can be retried");
            err.statusCode = 400;
            return next(err);
        }
        editingJob.status = "queued";
        editingJob.progress = 0;
        editingJob.stage = "queued";
        editingJob.errorMessage = null;
        editingJob.resultVideoId = null;

        await editingJob.save();
        await videoEditingQueue.add(
            "process-video",
            {
                editingJobId: editingJob._id.toString(),
                userId: editingJob.userId.toString(),
                projectId: editingJob.projectId.toString(),
                videoId: editingJob.videoId.toString(),
            },
            {
                jobId: `${jobId}-retry-${Date.now()}`,
                attempts: 3,
                backoff: {
                    type: "exponential",
                    delay: 5000,
                },
                removeOnComplete: 100,
                removeOnFail: 500,
            }
        );
        return res.status(200).json({
            success: true,
            message: "Editing job queued for retry successfully",
            data: editingJob,
        });
    } catch (error) {
        next(error);
    }
};