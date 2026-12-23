import mongoose from "mongoose";

const editingJobSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      required: true,
    },

    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "project",
      required: true,
    },

    videoId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "video",
      required: true,
    },

    status: {
      type: String,
      enum: ["queued", "processing", "completed", "failed"],
      default: "queued",
    },

    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    stage: {
      type: String,
      default: "queued",
    },

    resultVideoId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "video",
      default: null,
    },

    errorMessage: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);
editingJobSchema.index({ userId: 1, createdAt: -1 });

editingJobSchema.index({ projectId: 1, createdAt: -1 });

editingJobSchema.index({ status: 1 });
const editingJobModel = mongoose.model(
  "editingJob",
  editingJobSchema
);

export default editingJobModel;