import {Router} from "express";
import { createProject ,getProjects,getProjectById,updateProject,deleteProject} from "../controllers/project.controller.js";
import { createProjectValidationRules,updateProjectValidationRules } from "../validators/project.validator.js";
import { authMiddleware } from "../middleware/auth.middleware.js";

const projectRouter = Router();

projectRouter.post("/create-project", authMiddleware, createProjectValidationRules, createProject);
projectRouter.get("/my-projects", authMiddleware, getProjects);
projectRouter.get("/:id/get-one", authMiddleware, getProjectById);
projectRouter.patch("/:id/update", authMiddleware, updateProjectValidationRules, updateProject);
projectRouter.delete("/:id/delete", authMiddleware, deleteProject);
export default projectRouter;