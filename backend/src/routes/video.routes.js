import {Router} from "express";
import {getUploadUrl,confirmUpload} from "../controllers/video.controller.js";
import {uploadUrlValidator,confirmUploadValidator} from "../validators/video.validator.js";
import {authMiddleware} from "../middleware/auth.middleware.js";

const videoRouter=Router();

videoRouter.post("/projects/:projectId/videos/upload-url",authMiddleware,uploadUrlValidator,getUploadUrl)
videoRouter.post("/projects/:projectId/videos/confirm-upload",authMiddleware,confirmUploadValidator,confirmUpload)
export default videoRouter;