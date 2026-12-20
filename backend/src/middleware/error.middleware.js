import config from "../config/config.js";
const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  const isProduction = config.NODE_ENV === "production";

  const response = {
    success: false,
    message: statusCode === 500 && isProduction
      ? "Internal Server Error"
      : err.message || "Internal Server Error",
  };

  if (!isProduction) {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
};

export default errorHandler;