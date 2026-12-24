import { Queue } from "bullmq";
import redisConnection from "../config/redis.js";

const videoEditingQueue = new Queue("video-editing", {
  connection: redisConnection,
});

export default videoEditingQueue;