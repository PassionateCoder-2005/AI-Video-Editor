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
        parentVideoId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "video",
            default: null
        },
        version: {
            type: Number,
            default: 1,
            min: 1
        },
        isLatest: {
            type: Boolean,
            default: true
        },
        type: {
            type: String,
            enum: ["original", "edited"],
            default: "original"
        },
        status: {
            type: String,
            default: "uploaded"
        },

        duration: {
            type: Number,
            default: null
        },
        width: {
            type: Number,
            default: null
        },
        height: {
            type: Number,
            default: null
        },
        frameRate: {
            type: Number,
            default: null
        },
        videoCodec: {
            type: String,
            default: null
        },
        audioCodec: {
            type: String,
            default: null
        },
        hasAudio: {
            type: Boolean,
            default: false
        },
        size: {
            type: Number,
            default: null
        },
        contentType: {
            type: String,
            default: "video/mp4"
        },
        thumbnailKey: {
            type: String,
            default: null
        },
    },
    {
        timestamps: true
    }
);

const videoModel = mongoose.model("video", videoSchema);

export default videoModel;