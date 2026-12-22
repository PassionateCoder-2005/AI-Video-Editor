import { PutObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import s3Client from "../config/s3.js";
import config from "../config/config.js";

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