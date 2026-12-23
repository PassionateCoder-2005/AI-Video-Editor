import mongoose from "mongoose";

const projectSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },
        description: {
            type: String,
            trim: true,
        },
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "user",
            required: true,
        },
        status: {
            type: String,
            enum: ["draft", "active", "completed", "deleting"],
            default: "draft",
        },
    },
    {
        timestamps: true,
    }
);

const projectModel = mongoose.model("project", projectSchema);
export default projectModel;