import crypto from "crypto";
import mongoose from "mongoose";
import projectModel from "../models/project.models.js";
import videoModel from "../models/video.models.js";
import { generateUploadUrl, getObjectMetadata } from "../utils/s3.utils.js";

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