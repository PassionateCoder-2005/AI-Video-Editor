import os from "node:os";
import path from "node:path";
import fs from "node:fs/promises";
import { Worker } from "bullmq";
import connectDB from "../config/db.js";
import redisConnection from "../config/redis.js";
import editingJobModel from "../models/editingJob.models.js";
import videoModel from "../models/video.models.js";
import { downloadFromS3, uploadToS3 } from "../utils/s3.utils.js";
import { cutVideo } from "../services/ffmpeg.service.js";
import mongoose from "mongoose";
await connectDB();

const videoEditingWorker = new Worker(
    "video-editing",
    async (job) => {
        console.log("Processing job:", job.id);

        const { editingJobId } = job.data;

        const editingJob = await editingJobModel.findById(editingJobId);
        if (!editingJob || editingJob.status === "cancelled") {
            console.log(`Job ${editingJobId} was cancelled or not found`);
            return;
        }
        if (!editingJob) {
            throw new Error("Editing job not found");
        }

        await editingJobModel.findByIdAndUpdate(editingJobId, {
            status: "processing",
            stage: "downloading",
            progress: 10,
            errorMessage: null,
        });
        await job.updateProgress(10);
        const originalVideo = await videoModel.findOne({
            _id: editingJob.videoId,
            userId: editingJob.userId,
            projectId: editingJob.projectId,
            type: "original",
        });
        if (!originalVideo) {
            throw new Error("Original video not found");
        }

        const tempDir = await fs.mkdtemp(
            path.join(os.tmpdir(), `video-edit-${editingJobId}-`)
        );

        try {
            const inputPath = path.join(tempDir, "original.mp4");
            const outputPath = path.join(tempDir, "edited.mp4");

            await downloadFromS3(originalVideo.s3Key, inputPath);
            console.log("Original video downloaded from S3");

            await editingJobModel.findByIdAndUpdate(editingJobId, {
                stage: "cutting",
                progress: 40,
            });
            await job.updateProgress(40);
            await cutVideo(
                inputPath,
                outputPath,
                editingJob.startTime,
                editingJob.duration
            );
            console.log("Video editing completed successfully");

            const { size } = await fs.stat(outputPath);

            await editingJobModel.findByIdAndUpdate(editingJobId, {
                stage: "uploading",
                progress: 75,
            });
            await job.updateProgress(75);
            const editedS3Key = `users/${editingJob.userId}/projects/${editingJob.projectId}/edited/${editingJobId}.mp4`;
            await uploadToS3(outputPath, editedS3Key, "video/mp4");
            console.log("Edited video uploaded to S3");

            const editedVideo = await videoModel.create({
                userId: editingJob.userId,
                projectId: editingJob.projectId,
                originalName: `edited-${originalVideo.originalName}`,
                s3Key: editedS3Key,
                contentType: "video/mp4",
                size,
                type: "edited",
                status: "uploaded",
            });
            console.log("Edited video document created:", editedVideo._id);

            await editingJobModel.findOneAndUpdate(
    { _id: editingJobId, status: "processing" },
    {
        status: "completed",
        stage: "completed",
        progress: 100,
        resultVideoId: editedVideo._id,
        errorMessage: null,
    }
);
console.log("Editing job marked as completed");
            await job.updateProgress(100);
        } finally {
            await fs
                .rm(tempDir, { recursive: true, force: true })
                .catch((err) => console.error("Temp cleanup failed:", err));
        }
    },
    {
        connection: redisConnection,
        concurrency: 2,
    }
);

videoEditingWorker.on("completed", (job) => {
    console.log(`Job ${job.id} completed`);
});

videoEditingWorker.on("failed", async (job, error) => {
    console.error(`Job ${job?.id} failed:`, error.message);
    if (job?.data?.editingJobId) {
        await editingJobModel
            .findByIdAndUpdate(job.data.editingJobId, {
                status: "failed",
                stage: "failed",
                errorMessage: error.message,
            })
            .catch((err) => console.error("Failed to update job status:", err));
    }
});

const shutdown = async (signal) => {
    console.log(`${signal} received. Closing video worker...`);

    try {
        await videoEditingWorker.close();
        console.log("BullMQ worker closed");

        await redisConnection.quit();
        console.log("Redis connection closed");

        await mongoose.connection.close();
        console.log("MongoDB connection closed");

        process.exit(0);
    } catch (error) {
        console.error("Worker shutdown failed:", error);
        process.exit(1);
    }
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
export default videoEditingWorker;