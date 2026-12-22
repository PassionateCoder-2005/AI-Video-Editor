import { body } from "express-validator";
import { valid } from "../middleware/validate.middleware.js";

const ALLOWED_CONTENT_TYPES = ["video/mp4", "video/quicktime"];

const originalNameRule = body("originalName")
  .exists({ checkNull: true })
  .withMessage("originalName is required")
  .bail()
  .isString()
  .withMessage("originalName must be a string")
  .bail()
  .trim()
  .notEmpty()
  .withMessage("originalName cannot be empty");

const contentTypeRule = body("contentType")
  .exists({ checkNull: true })
  .withMessage("contentType is required")
  .bail()
  .isString()
  .withMessage("contentType must be a string")
  .bail()
  .trim()
  .isIn(ALLOWED_CONTENT_TYPES)
  .withMessage("contentType must be video/mp4 or video/quicktime");

export const uploadUrlValidator = [
  originalNameRule,
  contentTypeRule,
  valid,
];

export const confirmUploadValidator = [
  body("s3Key")
    .exists({ checkNull: true })
    .withMessage("s3Key is required")
    .bail()
    .isString()
    .withMessage("s3Key must be a string")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("s3Key cannot be empty"),

  originalNameRule,
  contentTypeRule,
  valid,
];