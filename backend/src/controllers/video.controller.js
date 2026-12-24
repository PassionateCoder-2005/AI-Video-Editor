import crypto from "crypto";
import mongoose from "mongoose";
import os from "node:os";
import path from "node:path";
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
import { cutVideo } from "../services/ffmpeg.service.js";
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

    const video = await videoModel.create({
      projectId,
      userId,
      originalName,
      s3Key,
      contentType,
      size: metadata.size,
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
    if (!video) {
      const err = new Error("Video not found");
      err.statusCode = 404;
      return next(err);
    }

    return res.status(200).json({
      success: true,
      message: "Video retrieved successfully",
      data: { video },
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

export const updateVideo=async (req, res, next) => {
  try {
    const { videoId } = req.params;
    const userId = req.user.id;
    const { originalName } = req.body;
    if(!mongoose.Types.ObjectId.isValid(videoId)){
      const err = new Error("Video not found");
      err.statusCode = 404;
      return next(err);
    }
    if(!originalName || typeof originalName !== "string" || originalName.trim() === ""){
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
  let outputPath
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
const editedS3Key = `users/${userId}/projects/${video.projectId}/edited/${crypto.randomUUID()}.mp4`;
await uploadToS3(outputPath, editedS3Key, "video/mp4");
const editedVideo = await videoModel.create({
  projectId: video.projectId,
  userId,
  originalName: `edited_${video.originalName}`,
  s3Key: editedS3Key,
  type: "edited",
  status: "uploaded",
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