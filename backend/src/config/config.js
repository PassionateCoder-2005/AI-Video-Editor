import "dotenv/config";

const NODE_ENV = process.env.NODE_ENV || "development";
const isProduction = NODE_ENV === "production";

const config = {
  MONGODB_URI: process.env.MONGODB_URI,
  PORT: process.env.PORT,
  NODE_ENV,
  CLIENT_URL: process.env.CLIENT_URL,
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN,
  AWS_REGION: process.env.AWS_REGION,
  AWS_S3_BUCKET_NAME: process.env.AWS_S3_BUCKET_NAME,
  REDIS_URL: process.env.REDIS_URL,
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,

  // Auth cookie settings
  COOKIE_NAME: "accessToken",
  COOKIE_HTTP_ONLY: true,
  COOKIE_SECURE: isProduction,
  COOKIE_SAME_SITE: isProduction ? "none" : "lax",
  COOKIE_MAX_AGE: 7 * 24 * 60 * 60 * 1000, 
};

if (!config.MONGODB_URI) {
  throw new Error("MONGODB_URI is not defined in the environment variables");
}

if (!config.PORT) {
  throw new Error("PORT is not defined in the environment variables");
}

if (!config.CLIENT_URL) {
  throw new Error("CLIENT_URL is not defined in the environment variables");
}

if (!config.JWT_SECRET) {
  throw new Error("JWT_SECRET is not defined in the environment variables");
}

if (!config.JWT_EXPIRES_IN) {
  throw new Error("JWT_EXPIRES_IN is not defined in the environment variables");
}
if(!config.AWS_REGION) {
  throw new Error("AWS_REGION is not defined in the environment variables");
}
if(!config.AWS_S3_BUCKET_NAME) {
  throw new Error("AWS_S3_BUCKET_NAME is not defined in the environment variables");
}
if(!config.REDIS_URL) {
  throw new Error("REDIS_URL is not defined in the environment variables");
}
if(!config.GEMINI_API_KEY) {
  throw new Error("GEMINI_API_KEY is not defined in the environment variables");
}
export default config;