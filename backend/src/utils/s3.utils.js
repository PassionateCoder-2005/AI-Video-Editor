import {
  PutObjectCommand,
  HeadObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { createReadStream } from "node:fs";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import s3Client from "../config/s3.js";
import config from "../config/config.js";
import { createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";

const UPLOAD_URL_EXPIRES_IN = 5 * 60; 

export const generateUploadUrl = async (s3Key, contentType) => {
  const command = new PutObjectCommand({
    Bucket: config.AWS_S3_BUCKET_NAME,
    Key: s3Key,
    ContentType: contentType,
  });

  const uploadUrl = await getSignedUrl(s3Client, command, {
    expiresIn: UPLOAD_URL_EXPIRES_IN,
  });

  return uploadUrl;
};

export const getObjectMetadata = async (s3Key) => {
  try {
    const result = await s3Client.send(
      new HeadObjectCommand({
        Bucket: config.AWS_S3_BUCKET_NAME,
        Key: s3Key,
      })
    );
    console.log("Metadata retrieved:", result);
    return {
      contentType: result.ContentType,
      size: result.ContentLength,
    };
  } catch (error) {
    if (error.name === "NotFound" || error.$metadata?.httpStatusCode === 404) {
      return null;
    }
    throw error;
  }
};
export const downloadFromS3 = async (s3Key, outputPath) => {
  const command = new GetObjectCommand({
    Bucket: config.AWS_S3_BUCKET_NAME,
    Key: s3Key,
  });

  const response = await s3Client.send(command);

  await pipeline(
    response.Body,
    createWriteStream(outputPath)
  );

  return outputPath;
};
export const uploadToS3 = async (filePath, s3Key, contentType) => {
  const command = new PutObjectCommand({
    Bucket: config.AWS_S3_BUCKET_NAME,
    Key: s3Key,
    Body: createReadStream(filePath),
    ContentType: contentType,
  });

  await s3Client.send(command);

  return s3Key;
};
export const generateDownloadUrl = async (s3Key) => {
  const command = new GetObjectCommand({
    Bucket: config.AWS_S3_BUCKET_NAME,
    Key: s3Key,
  });

  const downloadUrl = await getSignedUrl(s3Client, command, {
    expiresIn: 60 * 5,
  });

  return downloadUrl;
};

export const deleteFromS3 = async (s3Key) => {
  const command = new DeleteObjectCommand({
    Bucket: config.AWS_S3_BUCKET_NAME,
    Key: s3Key,
  });

  await s3Client.send(command);

  return true;
};