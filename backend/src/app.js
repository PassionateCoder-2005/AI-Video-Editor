import express from "express";
import healthRouter from "./routes/health.routes.js";
import errorHandler from "./middleware/error.middleware.js";
import helmet from "helmet";
import cors from "cors";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import notFound from "./middleware/not-found.middleware.js";
import config from "./config/config.js";
import { apiRateLimiter, authRateLimiter } from "./middleware/rate-limit.middlware.js";
import authRouter from "./routes/auth.routes.js";
import projectRouter from "./routes/project.routes.js";
import videoRouter from "./routes/video.routes.js";
import editingJobRouter from "./routes/editingJob.routes.js";
const app = express();
app.use(helmet());
app.use(
  cors({
    origin: config.CLIENT_URL,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);
app.use(morgan("dev"));
app.use(express.json());
app.use(cookieParser());
app.use(express.urlencoded({ extended: true }));
app.use(apiRateLimiter);
app.use("/api/health", healthRouter);
app.use("/api/auth", authRouter);
app.use("/api/projects", projectRouter);
app.use("/api/videos",videoRouter);
app.use("/api/editing-jobs", editingJobRouter);
app.use(notFound);
app.use(errorHandler);
export default app;