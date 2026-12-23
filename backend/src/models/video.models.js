import mongoose from "mongoose";

const videoSchema = new mongoose.Schema(
    {
        projectId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "project",
            required: true
        },
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "user",
            required: true
        },
        originalName: {
            type: String,
            required: true
        },
        s3Key: {
            type: String,
            required: true
        },
        type: {
            type: String,
            enum: ["original", "edited"],
            default: "original"
        },
        status: {
            type: String,
            default: "uploaded"
        }
    },
    {
        timestamps: true
    }
);

const videoModel = mongoose.model("video", videoSchema);

export default videoModel;