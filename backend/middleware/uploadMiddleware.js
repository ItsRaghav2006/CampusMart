const multer = require("multer");
const { MAX_UPLOAD } = require("../services/images");

module.exports = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD, files: 1, fields: 10, parts: 12, fieldNameSize: 32, fieldSize: 8192 }
});
