import multer from "multer";
import path from "path";
import fs from "fs";

// ✅ Ensure Upload Directory Exists
const UPLOAD_DIR = "uploads";
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// ✅ Multer Storage: Temporarily store files before S3 upload
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${uniqueSuffix}${path.extname(file.originalname)}`);
  },
});

// ✅ Multer Config: Supports Large Video Files (Up to 5GB)
const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 * 1024 }, // 5GB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = ["video/mp4", "video/mkv", "video/avi"];
    if (!allowedTypes.includes(file.mimetype)) {
      return cb(new Error("Only MP4, MKV, and AVI files are allowed"), false);
    }
    cb(null, true);
  },
});

export default upload;
