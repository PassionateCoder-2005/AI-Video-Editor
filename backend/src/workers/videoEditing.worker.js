import os from "node:os";
import path from "node:path";
import fs from "node:fs/promises";
import { Worker } from "bullmq";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import redisConnection from "../config/redis.js";
import editingJobModel from "../models/editingJob.models.js";
import videoModel from "../models/video.models.js";
import { downloadFromS3, uploadToS3 } from "../utils/s3.utils.js";
import {
  cutVideo,
  generateThumbnail,
  detectScenes,
  mergeVideoSegments,
  extractVideoFrames,
} from "../services/ffmpeg.service.js";
import { detectHighlights } from "../services/highlightDetection.service.js";
import { extractVideoMetadata } from "../services/videosMetadata.service.js";

await connectDB();

const buildSmartSegments = (editingJob, sceneTimestamps) => {
  const endTime = editingJob.startTime + editingJob.duration;

  const boundaries = [
    editingJob.startTime,
    ...sceneTimestamps.filter(
      (t) => t > editingJob.startTime && t < endTime
    ),
    endTime,
  ];

  let segments = boundaries.slice(0, -1).map((start, index) => ({
    startTime: start,
    duration: boundaries[index + 1] - start,
  }));

  const { minSceneDuration: minDuration, maxSceneDuration: maxDuration } =
    editingJob.smartCut;

  for (let i = 0; i < segments.length - 1; ) {
    if (segments[i].duration < minDuration) {
      segments[i].duration += segments[i + 1].duration;
      segments.splice(i + 1, 1);
    } else {
      i++;
    }
  }

  if (
    segments.length > 1 &&
    segments[segments.length - 1].duration < minDuration
  ) {
    const last = segments.pop();
    segments[segments.length - 1].duration += last.duration;
  }

  const split = [];
  for (const segment of segments) {
    let remaining = segment.duration;
    let currentStart = segment.startTime;

    while (remaining > maxDuration) {
      split.push({ startTime: currentStart, duration: maxDuration });
      currentStart += maxDuration;
      remaining -= maxDuration;
    }
    if (remaining > 0) {
      split.push({ startTime: currentStart, duration: remaining });
    }
  }

  return split;
};

const videoEditingWorker = new Worker(
  "video-editing",
  async (job) => {
    console.log("Processing job:", job.id);

    const { editingJobId } = job.data;

    const editingJob = await editingJobModel.findById(editingJobId);
    if (!editingJob) {
      throw new Error("Editing job not found");
    }

    if (editingJob.status === "cancelled") {
      console.log(`Job ${editingJobId} was cancelled`);
      return;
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

      const useAI = Boolean(editingJob.aiHighlights?.enabled);

      const useSmartCut = !useAI && Boolean(editingJob.smartCut?.enabled);
console.log("========== WORKER DEBUG ==========");
console.log("Worker PID:", process.pid);
console.log("Worker file:", import.meta.url);
console.log("AI Highlights:", editingJob.aiHighlights);
console.log("Smart Cut:", editingJob.smartCut);
console.log("useAI:", useAI);
console.log("useSmartCut:", useSmartCut);
console.log("==================================");
      // ---- Analysis ----
      let aiHighlights = [];
      let sceneSegments = [];

      if (useAI) {
        const framesDir = path.join(tempDir, "ai-frames");
        const frames = await extractVideoFrames(
          inputPath,
          framesDir,
          2,
          editingJob.startTime,
          editingJob.duration
        );
        console.log("AI frames extracted:", frames.length);

        aiHighlights = await detectHighlights(frames, editingJob.duration);
        console.log("AI detected highlights:", aiHighlights);
        await editingJobModel.findByIdAndUpdate(editingJobId, {
    $set: {
        "aiHighlights.results": aiHighlights,
    },
});

console.log("AI highlights saved to database");
      } else if (useSmartCut) {
        const sceneTimestamps = await detectScenes(inputPath, 0.3);
        console.log("Detected scene timestamps:", sceneTimestamps);

        sceneSegments = buildSmartSegments(editingJob, sceneTimestamps);
        console.log("Smart cut segments:", sceneSegments);
      }

      await editingJobModel.findByIdAndUpdate(editingJobId, {
        stage: "cutting",
        progress: 40,
      });
      await job.updateProgress(40);

      // ---- Cutting ----
      if (useAI) {
        if (aiHighlights.length === 0) {
          throw new Error("No highlights detected by AI");
        }

        const segmentPaths = [];
        for (let i = 0; i < aiHighlights.length; i++) {
          const highlight = aiHighlights[i];
          const segmentPath = path.join(tempDir, `ai-highlight-${i}.mp4`);

          await cutVideo(
            inputPath,
            segmentPath,
            editingJob.startTime + highlight.startTime,
            highlight.endTime - highlight.startTime
          );
          segmentPaths.push(segmentPath);
        }

        await mergeVideoSegments(segmentPaths, outputPath);
        console.log("AI highlight editing completed successfully");
      } else if (useSmartCut && sceneSegments.length > 0) {
        const segmentPaths = [];
        for (let i = 0; i < sceneSegments.length; i++) {
          const segment = sceneSegments[i];
          const segmentPath = path.join(tempDir, `scene-${i}.mp4`);

          await cutVideo(
            inputPath,
            segmentPath,
            segment.startTime,
            segment.duration
          );
          segmentPaths.push(segmentPath);
        }

        await mergeVideoSegments(segmentPaths, outputPath);
        console.log("Smart cut completed successfully");
      } else {
        await cutVideo(
          inputPath,
          outputPath,
          editingJob.startTime,
          editingJob.duration
        );
        console.log("Normal video cutting completed successfully");
      }

      // ---- Metadata + thumbnail ----
      const editedMetadata = await extractVideoMetadata(outputPath);
      console.log("Edited video metadata extracted:", editedMetadata);

      const thumbnailPath = path.join(tempDir, "thumbnail.jpg");
      await generateThumbnail(outputPath, thumbnailPath);
      console.log("Edited video thumbnail generated");

      await editingJobModel.findByIdAndUpdate(editingJobId, {
        stage: "uploading",
        progress: 75,
      });
      await job.updateProgress(75);

      const editedS3Key = `users/${editingJob.userId}/projects/${editingJob.projectId}/edited/${editingJobId}.mp4`;
      const thumbnailKey = `users/${editingJob.userId}/projects/${editingJob.projectId}/thumbnails/${editingJobId}.jpg`;

      await uploadToS3(outputPath, editedS3Key, "video/mp4");
      await uploadToS3(thumbnailPath, thumbnailKey, "image/jpeg");
      console.log("Edited video and thumbnail uploaded to S3");

      // ---- Versioning ----
      const latestVersion = await videoModel
        .findOne({ parentVideoId: originalVideo._id, type: "edited" })
        .sort({ version: -1 });
      const nextVersion = latestVersion ? latestVersion.version + 1 : 2;

      await videoModel.updateMany(
        { parentVideoId: originalVideo._id, type: "edited", isLatest: true },
        { $set: { isLatest: false } }
      );

      const { size } = await fs.stat(outputPath);

      const editedVideo = await videoModel.create({
        userId: editingJob.userId,
        projectId: editingJob.projectId,
        originalName: `edited-${originalVideo.originalName}`,
        s3Key: editedS3Key,
        thumbnailKey,
        parentVideoId: originalVideo._id,
        version: nextVersion,
        isLatest: true,
        type: "edited",
        status: "uploaded",
        contentType: "video/mp4",
        size,
        ...editedMetadata,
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
    concurrency: 1,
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