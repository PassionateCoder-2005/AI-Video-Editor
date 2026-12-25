import crypto from "crypto";
import mongoose from "mongoose";
import os from "node:os";
import path from "node:path";
import fs from "node:fs/promises";
import projectModel from "../models/project.models.js";
import videoModel from "../models/video.models.js";
import {
  generateUploadUrl,
  getObjectMetadata,
  downloadFromS3,
  uploadToS3,
  generateDownloadUrl,
  deleteFromS3,
} from "../utils/s3.utils.js";
import { unlink } from "node:fs/promises";
import { cutVideo, generateThumbnail } from "../services/ffmpeg.service.js";
import { extractVideoMetadata } from "../services/videosMetadata.service.js";
// contentType -> file extension mapping
const EXTENSION_BY_CONTENT_TYPE = {
  "video/mp4": "mp4",
  "video/quicktime": "mov",
};

export const getUploadUrl = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    const userId = req.user.id;
    const { contentType } = req.body;

    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      const err = new Error("Project not found");
      err.statusCode = 404;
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
    const extension = EXTENSION_BY_CONTENT_TYPE[contentType];
    if (!extension) {
      const err = new Error("Unsupported content type");
      err.statusCode = 400;
      return next(err);
    }

    const uniqueId = crypto.randomUUID();
    const s3Key = `users/${userId}/projects/${projectId}/videos/${uniqueId}.${extension}`;

    const uploadUrl = await generateUploadUrl(s3Key, contentType);

    return res.status(200).json({
      success: true,
      message: "Upload URL generated successfully",
      data: { uploadUrl, s3Key },
    });
  } catch (error) {
    next(error);
  }
};

export const confirmUpload = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    const userId = req.user.id;
    const { s3Key, originalName, contentType } = req.body;

    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      const err = new Error("Project not found");
      err.statusCode = 404;
      return next(err);
    }

    const project = await projectModel.findOne({ _id: projectId, userId });
    if (!project) {
      const err = new Error("Project not found");
      err.statusCode = 404;
      return next(err);
    }

    const expectedPrefix = `users/${userId}/projects/${projectId}/videos/`;
    if (!s3Key.startsWith(expectedPrefix)) {
      const err = new Error("Invalid s3Key");
      err.statusCode = 400;
      return next(err);
    }

    if (project.status === "deleting") {
      await deleteFromS3(s3Key);

      const err = new Error("Project is being deleted");
      err.statusCode = 409;
      return next(err);
    }

    const existingVideo = await videoModel.findOne({ s3Key });
    if (existingVideo) {
      const err = new Error("Video already confirmed");
      err.statusCode = 409;
      return next(err);
    }

    const metadata = await getObjectMetadata(s3Key);
    if (!metadata) {
      const err = new Error("File not found in storage. Upload may have failed.");
      err.statusCode = 400;
      return next(err);
    }

    if (metadata.contentType !== contentType) {
      const err = new Error("Uploaded file type does not match contentType");
      err.statusCode = 400;
      return next(err);
    }

    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "video-metadata-"));
    const tempVideoPath = path.join(tempDir, "input.mp4");

    let videoMetadata;
    let thumbnailKey;

    try {
      await downloadFromS3(s3Key, tempVideoPath);

      videoMetadata = await extractVideoMetadata(tempVideoPath);

      const thumbnailPath = path.join(tempDir, "thumbnail.jpg");
      await generateThumbnail(tempVideoPath, thumbnailPath);

      thumbnailKey = `users/${userId}/projects/${projectId}/thumbnails/${crypto.randomUUID()}.jpg`;
      await uploadToS3(thumbnailPath, thumbnailKey, "image/jpeg");
    } finally {
      await fs
        .rm(tempDir, { recursive: true, force: true })
        .catch((err) => console.error("Temp cleanup failed:", err));
    }

    const video = await videoModel.create({
      projectId,
      userId,
      originalName,
      s3Key,
      thumbnailKey,
      contentType: metadata.contentType,
      size: metadata.size,
      ...videoMetadata,
    });

    return res.status(201).json({
      success: true,
      message: "Video uploaded successfully",
      data: {
        video: {
          id: video._id,
          projectId: video.projectId,
          originalName: video.originalName,
          contentType: video.contentType,
          size: video.size,
          duration: video.duration,
          width: video.width,
          height: video.height,
          frameRate: video.frameRate,
          videoCodec: video.videoCodec,
          audioCodec: video.audioCodec,
          hasAudio: video.hasAudio,
          status: video.status,
          createdAt: video.createdAt,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getVideosByProject = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    const userId = req.user.id;
    const { type } = req.query;
    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      const err = new Error("Project not found");
      err.statusCode = 404;
      return next(err);
    }

    const project = await projectModel.findOne({ _id: projectId, userId });
    if (!project) {
      const err = new Error("Project not found");
      err.statusCode = 404;
      return next(err);
    }
    const filter = {
      projectId,
      userId,
      ...(type && { type }),
    };
    const videos = await videoModel.find(filter).sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      message: "Videos retrieved successfully",
      data: { videos },
    });
  } catch (error) {
    next(error);
  }
};
export const getVideoById = async (req, res, next) => {
  try {
    const { videoId } = req.params;
    const userId = req.user.id;

    if (!mongoose.Types.ObjectId.isValid(videoId)) {
      const err = new Error("Video not found");
      err.statusCode = 404;
      return next(err);
    }

    const video = await videoModel.findOne({ _id: videoId, userId });
    const thumbnailUrl = video.thumbnailKey
      ? await generateDownloadUrl(video.thumbnailKey)
      : null;
    if (!video) {
      const err = new Error("Video not found");
      err.statusCode = 404;
      return next(err);
    }

    return res.status(200).json({
      success: true,
      message: "Video retrieved successfully",
      data: {
        video: {
          ...video.toObject(),
          thumbnailUrl,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const deleteVideo = async (req, res, next) => {
  try {
    const { videoId } = req.params;
    const userId = req.user.id;

    if (!mongoose.Types.ObjectId.isValid(videoId)) {
      const err = new Error("Video not found");
      err.statusCode = 404;
      return next(err);
    }

    const video = await videoModel.findOne({ _id: videoId, userId });
    if (!video) {
      const err = new Error("Video not found");
      err.statusCode = 404;
      return next(err);
    }

    await deleteFromS3(video.s3Key);
    await videoModel.deleteOne({ _id: videoId, userId });

    return res.status(200).json({
      success: true,
      message: "Video deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

export const updateVideo = async (req, res, next) => {
  try {
    const { videoId } = req.params;
    const userId = req.user.id;
    const { originalName } = req.body;
    if (!mongoose.Types.ObjectId.isValid(videoId)) {
      const err = new Error("Video not found");
      err.statusCode = 404;
      return next(err);
    }
    if (!originalName || typeof originalName !== "string" || originalName.trim() === "") {
      const err = new Error("Invalid originalName");
      err.statusCode = 400;
      return next(err);
    }
    const video = await videoModel.findOne({ _id: videoId, userId });
    if (!video) {
      const err = new Error("Video not found");
      err.statusCode = 404;
      return next(err);
    }
    await videoModel.updateOne({ _id: videoId, userId }, { originalName });
    return res.status(200).json({
      success: true,
      message: "Video updated successfully",
    });
  } catch (error) {
    next(error);
  }
};

export const cutVideoController = async (req, res, next) => {
  let inputPath;
  let outputPath;
  let thumbnailPath;
  try {
    const { videoId } = req.params;
    const userId = req.user.id;
    const { startTime, duration } = req.body;

    if (!mongoose.Types.ObjectId.isValid(videoId)) {
      const err = new Error("Video not found");
      err.statusCode = 404;
      return next(err);
    }

    const video = await videoModel.findOne({
      _id: videoId,
      userId,
    });

    if (!video) {
      const err = new Error("Video not found");
      err.statusCode = 404;
      return next(err);
    }
    const originalVideo = video.type === "original"
      ? video
      : await videoModel.findOne({
        _id: video.parentVideoId,
        userId,
        type: "original"
      });

    if (!originalVideo) {
      const err = new Error("Original video not found");
      err.statusCode = 404;
      return next(err);
    }
    if (
      !Number.isFinite(startTime) ||
      !Number.isFinite(duration) ||
      startTime < 0 ||
      duration <= 0
    ) {
      const err = new Error("Invalid start time or duration");
      err.statusCode = 400;
      return next(err);
    }
    const tempDir = os.tmpdir();
    inputPath = path.join(tempDir, `${crypto.randomUUID()}.mp4`);
    await downloadFromS3(video.s3Key, inputPath);
    outputPath = path.join(tempDir, `${crypto.randomUUID()}.mp4`);
    await cutVideo(inputPath, outputPath, startTime, duration);
    const editedMetadata = await extractVideoMetadata(outputPath);
    thumbnailPath = path.join(
      os.tmpdir(),
      `${crypto.randomUUID()}.jpg`
    );

    await generateThumbnail(outputPath, thumbnailPath);

    console.log("Edited video thumbnail generated");
    const editedS3Key = `users/${userId}/projects/${video.projectId}/edited/${crypto.randomUUID()}.mp4`;
    await uploadToS3(outputPath, editedS3Key, "video/mp4");
    const thumbnailKey = `users/${userId}/projects/${video.projectId}/thumbnails/${crypto.randomUUID()}.jpg`;

    await uploadToS3(thumbnailPath, thumbnailKey, "image/jpeg");

    console.log("Edited video thumbnail uploaded to S3");
    const latestVersion = await videoModel.findOne({
      parentVideoId: originalVideo._id,
      type: "edited"
    }).sort({ version: -1 });

    const nextVersion = latestVersion
      ? latestVersion.version + 1
      : 2;
    await videoModel.updateMany(
      {
        parentVideoId: originalVideo._id,
        type: "edited",
        isLatest: true
      },
      {
        $set: { isLatest: false }
      }
    );
    const editedVideo = await videoModel.create({
      projectId: originalVideo.projectId,
      userId,
      originalName: `edited_${originalVideo.originalName}`,
      s3Key: editedS3Key,
      thumbnailKey: thumbnailKey,
      parentVideoId: originalVideo._id,
      version: nextVersion,
      isLatest: true,
      type: "edited",
      status: "uploaded",
      ...editedMetadata,
    });
    return res.status(201).json({
      success: true,
      message: "Video cut successfully",
      data: {
        video: editedVideo,
      },
    });
  } catch (error) {
    next(error);
  }
  finally {
    if (inputPath) {
      await unlink(inputPath).catch((err) => console.error("Error deleting input file:", err));
    }
    if (outputPath) {
      await unlink(outputPath).catch((err) => console.error("Error deleting output file:", err));
    }
    if (thumbnailPath) {
      await unlink(thumbnailPath).catch((err) =>
        console.error("Error deleting thumbnail file:", err)
      );
    }
  }
};

export const getVideoPlaybackUrl = async (req, res, next) => {
  try {
    const { videoId } = req.params;
    const userId = req.user.id;

    if (!mongoose.Types.ObjectId.isValid(videoId)) {
      const err = new Error("Video not found");
      err.statusCode = 404;
      return next(err);
    }

    const video = await videoModel.findOne({
      _id: videoId,
      userId,
    });

    if (!video) {
      const err = new Error("Video not found");
      err.statusCode = 404;
      return next(err);
    }
    const playbackUrl = await generateDownloadUrl(video.s3Key);
    return res.status(200).json({
      success: true,
      message: "Playback URL generated successfully",
      data: {
        playbackUrl,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getVideoVersions = async (req, res, next) => {
  try {
    const { videoId } = req.params;
    const userId = req.user.id;

    if (!mongoose.Types.ObjectId.isValid(videoId)) {
      const err = new Error("Video not found");
      err.statusCode = 404;
      return next(err);
    }

    const originalVideo = await videoModel.findOne({
      _id: videoId,
      userId,
      type: "original",
    });

    if (!originalVideo) {
      const err = new Error("Original video not found");
      err.statusCode = 404;
      return next(err);
    }

    const versions = await videoModel.find({
      parentVideoId: originalVideo._id,
      userId,
      projectId: originalVideo.projectId,
      type: "edited"
    }).sort({ version: -1 });

    return res.status(200).json({
      success: true,
      message: "Video versions retrieved successfully",
      data: {
        versions,
        originalVideo: {
          id: originalVideo._id,
          projectId: originalVideo.projectId,
          originalName: originalVideo.originalName,
          contentType: originalVideo.contentType,
          size: originalVideo.size,
          status: originalVideo.status,
          createdAt: originalVideo.createdAt,

        }
      },
    });
  } catch (error) {
    next(error);
  }
};

export const restoreVideoVersion = async (req, res, next) => {
  try {
    const { videoId, versionId } = req.params;
    const userId = req.user.id;

    if (
      !mongoose.Types.ObjectId.isValid(videoId) ||
      !mongoose.Types.ObjectId.isValid(versionId)
    ) {
      const err = new Error("Invalid video or version ID");
      err.statusCode = 400;
      return next(err);
    }

    const originalVideo = await videoModel.findOne({
      _id: videoId,
      userId,
      type: "original"
    });

    if (!originalVideo) {
      const err = new Error("Original video not found");
      err.statusCode = 404;
      return next(err);
    }

    const targetVersion = await videoModel.findOne({
      _id: versionId,
      parentVideoId: originalVideo._id,
      userId,
      projectId: originalVideo.projectId,
      type: "edited"
    });

    if (!targetVersion) {
      const err = new Error("Video version not found");
      err.statusCode = 404;
      return next(err);
    }

    await videoModel.updateMany(
      {
        parentVideoId: originalVideo._id,
        userId,
        type: "edited"
      },
      {
        $set: { isLatest: false }
      }
    );

    targetVersion.isLatest = true;
    await targetVersion.save();

    return res.status(200).json({
      success: true,
      message: "Video version restored successfully",
      data: { video: targetVersion }
    });

  } catch (error) {
    next(error);
  }
};

export const deleteVideoVersion = async (req, res, next) => {
  try {
    const { videoId, versionId } = req.params;
    const userId = req.user.id;

    if (
      !mongoose.Types.ObjectId.isValid(videoId) ||
      !mongoose.Types.ObjectId.isValid(versionId)
    ) {
      const err = new Error("Invalid video or version ID");
      err.statusCode = 400;
      return next(err);
    }

    const originalVideo = await videoModel.findOne({
      _id: videoId,
      userId,
      type: "original"
    });

    if (!originalVideo) {
      const err = new Error("Original video not found");
      err.statusCode = 404;
      return next(err);
    }

    const targetVersion = await videoModel.findOne({
      _id: versionId,
      parentVideoId: originalVideo._id,
      userId,
      type: "edited"
    });

    if (!targetVersion) {
      const err = new Error("Video version not found");
      err.statusCode = 404;
      return next(err);
    }

    await deleteFromS3(targetVersion.s3Key);

    const wasLatest = targetVersion.isLatest;

    await targetVersion.deleteOne();
    if (wasLatest) {
      const latestRemainingVersion = await videoModel.findOne({
        parentVideoId: originalVideo._id,
        userId,
        type: "edited"
      }).sort({ version: -1 });

      if (latestRemainingVersion) {
        latestRemainingVersion.isLatest = true;
        await latestRemainingVersion.save();
      }
    }
    return res.status(200).json({
      success: true,
      message: "Video version deleted successfully",
      data: {
        deletedVersionId: versionId,
        wasLatest
      }
    });

  } catch (error) {
    next(error);
  }
};