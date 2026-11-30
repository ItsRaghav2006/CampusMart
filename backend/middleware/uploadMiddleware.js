const multer = require("multer");
const { MAX_UPLOAD } = require("../services/images");

module.exports = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD, files: 1, fields: 8, parts: 10, fieldNameSize: 32, fieldSize: 8192 }
});
