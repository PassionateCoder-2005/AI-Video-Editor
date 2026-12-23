import {Router} from "express";
import {getUploadUrl,confirmUpload,getVideosByProject,getVideoById,deleteVideo,updateVideo,cutVideoController,getVideoPlaybackUrl} from "../controllers/video.controller.js";
import {uploadUrlValidator,confirmUploadValidator} from "../validators/video.validator.js";
import {authMiddleware} from "../middleware/auth.middleware.js";

const videoRouter=Router();

videoRouter.post("/projects/:projectId/videos/upload-url",authMiddleware,uploadUrlValidator,getUploadUrl)
videoRouter.post("/projects/:projectId/videos/confirm-upload",authMiddleware,confirmUploadValidator,confirmUpload)
videoRouter.delete("/projects/videos/:videoId/delete",authMiddleware,deleteVideo)
videoRouter.get("/projects/videos/:videoId",authMiddleware,getVideoById)
videoRouter.get("/projects/:projectId/videos",authMiddleware,getVideosByProject)
videoRouter.patch("/projects/videos/:videoId/update",authMiddleware,updateVideo)
videoRouter.post("/projects/videos/:videoId/cut",authMiddleware,cutVideoController)
videoRouter.get("/projects/videos/:videoId/playback-url",authMiddleware,getVideoPlaybackUrl)
export default videoRouter;