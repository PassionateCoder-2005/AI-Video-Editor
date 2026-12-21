import {body} from "express-validator";
import {valid} from "../middleware/validate.middleware.js";

const descriptionRule = body("description")
  .optional()
  .isString()
  .withMessage("Project description must be a string")
  .bail()
  .trim();
export const createProjectValidationRules= [
  body("name")
    .isString()
    .withMessage("Project name must be a string")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Project name is required")
    .bail()
    .isLength({ min: 3 })
    .withMessage("Project name must be at least 3 characters long"),
  descriptionRule,
  valid,
]

export const updateProjectValidationRules=[
  body("name")
    .optional()
    .isString()
    .withMessage("Project name must be a string")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Project name cannot be empty")
    .bail()
    .isLength({ min: 3 })
    .withMessage("Project name must be at least 3 characters long"),
  descriptionRule,
  valid,
];