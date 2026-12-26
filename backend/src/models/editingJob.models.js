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
    startTime: {
      type: Number,
      required: true,
      min: 0,
    },
    duration: {
      type: Number,
      required: true,
      min: 0.1,
    },
   
smartCut: {
    enabled: {
        type: Boolean,
        default: false,
    },
    minSceneDuration: {
        type: Number,
        default: 2,
        min: 0.5,
    },
    maxSceneDuration: {
        type: Number,
        default: 10,
        min: 1,
    },
},

aiHighlights: {
    enabled: {
        type: Boolean,
        default: false,
    },
    results: [
        {
            startTime: {
                type: Number,
            },
            endTime: {
                type: Number,
            },
            score: {
                type: Number,
            },
            reason: {
                type: String,
            },
        },
    ],
},

captions: {
    enabled: {
        type: Boolean,
        default: false,
    },
    transcript: {
        type: String,
        default: "",
    },
    segments: [
        {
            startTime: {
                type: Number,
                required: true,
            },
            endTime: {
                type: Number,
                required: true,
            },
            text: {
                type: String,
                required: true,
            },
        },
    ],
},

    status: {
      type: String,
      enum: ["queued", "processing", "completed", "failed", "cancelled"],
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