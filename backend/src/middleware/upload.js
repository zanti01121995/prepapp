const fs = require("fs");
const path = require("path");
const multer = require("multer");

const UPLOAD_ROOT = path.join(__dirname, "..", "..", "uploads");
const MAX_MB = 25;

const storage = multer.diskStorage({
  destination(req, file, cb) {
    const dir = path.join(UPLOAD_ROOT, req.user.uid);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename(req, file, cb) {
    // We choose the name ourselves, never trust the one the user sent.
    cb(null, `${Date.now()}.pdf`);
  },
});

function fileFilter(req, file, cb) {
  if (file.mimetype !== "application/pdf") {
    const err = new Error("Only PDF files are allowed");
    err.status = 400;
    err.expose = true;
    return cb(err);
  }
  cb(null, true);
}

const upload = multer({ storage, fileFilter, limits: { fileSize: MAX_MB * 1024 * 1024 } });

function uploadPdf(req, res, next) {
  upload.single("file")(req, res, (err) => {
    if (!err) return next();
    if (err.code === "LIMIT_FILE_SIZE") {
      err.status = 413;
      err.message = `PDF is larger than ${MAX_MB} MB`;
      err.expose = true;
    }
    next(err);
  });
}

module.exports = { uploadPdf };