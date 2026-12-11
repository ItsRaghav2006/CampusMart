class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function errors(error, req, res, next) {
  if (res.headersSent) return next(new Error("Response failed"));
  let failure = error instanceof ApiError ? error : null;
  if (!failure && error.name === "MulterError") {
    failure = new ApiError(error.code === "LIMIT_FILE_SIZE" ? 413 : 400, "UPLOAD_LIMIT", "Upload exceeds the allowed file or field limits");
  }
  if (!failure && error.type === "entity.too.large") failure = new ApiError(413, "BODY_TOO_LARGE", "Request body is too large");
  if (!failure && error.type === "entity.parse.failed") failure = new ApiError(400, "INVALID_JSON", "Invalid JSON body");
  if (!failure && error.code === 11000) failure = new ApiError(409, "CONFLICT", "Record already exists");
  if (!failure && ["CastError", "ValidationError"].includes(error.name)) failure = new ApiError(400, "INVALID_INPUT", "Invalid input");
  if (!failure && error instanceof URIError) failure = new ApiError(400, "INVALID_PATH", "Invalid URL path");
  if (error.name?.startsWith("Mongo")) require("../services/telemetry").events.inc({event:"database_failure"});
  if (!failure) {
    req.app.locals.log("error", "request_failed", { requestId: req.id });
    failure = new ApiError(500, "INTERNAL_ERROR", "An unexpected error occurred");
  }
  res.status(failure.status).json({ message: failure.message, code: failure.code, requestId: req.id });
}

module.exports = { ApiError, errors };
