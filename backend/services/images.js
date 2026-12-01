const { randomUUID } = require("node:crypto");
const { mkdir, writeFile, unlink, stat, readFile } = require("node:fs/promises");
const path = require("node:path");
const sharp = require("sharp");
const { ApiError } = require("../middleware/errors");

const MAX_UPLOAD = 3 * 1024 * 1024;
const newName = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}\.webp$/;
const legacyName = /^\d{10,17}\.(?:png|jpe?g|webp)$/i;

async function normalize(buffer) {
  try {
    const signature = buffer.subarray(0, 12);
    const jpeg = signature.subarray(0, 3).equals(Buffer.from([255, 216, 255]));
    const png = signature.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const webp = signature.toString("ascii", 0, 4) === "RIFF" && signature.toString("ascii", 8, 12) === "WEBP";
    if (!jpeg && !png && !webp) throw new Error("Unsupported signature");
    const image = sharp(buffer, { limitInputPixels: 16_000_000, failOn: "warning" });
    const { format, pages } = await image.metadata();
    if (!["jpeg", "png", "webp"].includes(format) || (pages ?? 1) > 1) throw new Error("Unsupported image");
    return await image.rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 85 }).toBuffer();
  } catch {
    throw new ApiError(415, "UNSUPPORTED_IMAGE", "Upload a valid, non-animated JPEG, PNG or WebP image");
  }
}

async function removeManaged(req, relative) {
  if (!relative?.startsWith("uploads/") || !newName.test(relative.slice(8))) return;
  try {
    await unlink(path.join(req.app.locals.config.UPLOAD_DIR, relative.slice(8)));
  } catch (error) {
    if (error.code !== "ENOENT") req.app.locals.log("warn", "image_cleanup_failed", { requestId: req.id });
  }
}

async function withImage(req, previous, persist) {
  if (!req.file) return persist(undefined);
  const image = await normalize(req.file.buffer);
  const dir = req.app.locals.config.UPLOAD_DIR;
  const filename = randomUUID() + ".webp";
  const relative = "uploads/" + filename;
  await mkdir(dir, { recursive: true });
  try {
    await writeFile(path.join(dir, filename), image, { flag: "wx", mode: 0o600 });
  } catch (error) {
    if (error.code !== "EEXIST") await removeManaged(req, relative);
    throw error;
  }
  let record;
  try {
    record = await persist(relative);
  } catch (error) {
    await removeManaged(req, relative);
    throw error;
  }
  await removeManaged(req, previous);
  return record;
}

async function serveImage(req, res) {
  const { filename } = req.params;
  const managed = newName.test(filename);
  const missing = () => new ApiError(404, "NOT_FOUND", "Image not found");
  if (!managed && !legacyName.test(filename)) throw missing();
  const file = path.join(req.app.locals.config.UPLOAD_DIR, filename);
  let data;
  try {
    const details = await stat(file);
    if (!details.isFile() || details.size > MAX_UPLOAD) throw missing();
    data = await readFile(file);
  } catch (error) {
    if (error.code === "ENOENT") throw missing();
    throw error;
  }
  if (!managed) data = await normalize(data);
  res.set("Cache-Control", managed ? "public, max-age=86400" : "no-cache").type("image/webp").send(data);
}

module.exports = { MAX_UPLOAD, normalize, newName, legacyName, withImage, removeManaged, serveImage };
