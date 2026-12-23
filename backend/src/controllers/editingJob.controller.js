import projectModel from "../models/project.models.js";
import videoModel from "../models/video.models.js";
import editingJobModel from "../models/editingJob.models.js";

export const createEditingJob = async (req, res, next) => {
    try{
      const { projectId, videoId } = req.body;
      const userId = req.user.id;
      if (!projectId || !videoId) {
        const err = new Error("Project ID and Video ID are required");
        err.statusCode = 400;
        return next(err);
      }
      const project = await projectModel.findOne({ _id: projectId, userId });
      if (!project) {
        const err = new Error("Project not found");
        err.statusCode = 404;
        return next(err);
      }
      if(project.status !== "deleting") {
        const err = new Error("Project is not in deleting status");
        err.statusCode = 400;
        return next(err);
      }

      const video = await videoModel.findOne({ _id: videoId,projectId, userId });
      if (!video) {
        const err = new Error("Video not found");
        err.statusCode = 404;
        return next(err);
      }
     const editingJob = await editingJobModel.create({
        userId,
        projectId,
        videoId,
      });
      return res.status(201).json({
        success: true,
        message: "Editing job created successfully",
        data: editingJob,
      });

    }
    catch (error) {
        next(error);
    }
}

export const getEditingJob = async (req, res, next) => {
    try{
        const { jobId } = req.params;
        if (!jobId) {
            const err = new Error("Job ID is required");
            err.statusCode = 400;
            return next(err);
        }
        const userId = req.user.id;
        const editingJob = await editingJobModel.findOne({ _id: jobId, userId });
        if (!editingJob) {
            const err = new Error("Editing job not found");
            err.statusCode = 404;
            return next(err);
        }
        return res.status(200).json({
            success: true,
            message: "Editing job fetched successfully",
            data: editingJob,
        });
    }
    catch (error) {
        next(error);
    }

}    

export const getEditingJobsByProjectId = async (req, res, next) => {
    try{
        const { projectId } = req.params;
        if (!projectId) {
            const err = new Error("Project ID is required");
            err.statusCode = 400;
            return next(err);
        }
        const project = await projectModel.findOne({ _id: projectId });
        if (!project) {
            const err = new Error("Project not found");
            err.statusCode = 404;
            return next(err);
        }
        const userId = req.user.id;
        const editingJobs = await editingJobModel.find({ projectId, userId }).sort({ createdAt: -1 });
        return res.status(200).json({
            success: true,
            message: "Editing jobs fetched successfully",
            data: {
                editingJobs,
                totalCount: editingJobs.length,
            },
        });
    }
    catch (error) {
        next(error);
    }
}