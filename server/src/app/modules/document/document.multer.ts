import multer from "multer";
import path from "path";
import fs from "fs";
import { Request } from "express";
import { v4 as uuidv4 } from "uuid";

// ─── Constants ─────────────────────────────────────────────────────────────────
export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
]);

export const ALLOWED_EXTENSIONS = new Set([".pdf", ".jpg", ".jpeg", ".png"]);

export const DOCUMENT_FIELDS = [
  "aadhaar",
  "pan",
  "resume",
  "passport_photo",
  "bank_passbook",
  "offer_letter",
]; // Left for backwards compatibility or default labels

// ─── Storage engine ────────────────────────────────────────────────────────────
const storage = multer.diskStorage({
  destination: (req: Request, _file: any, cb: any) => {
    const companyId  = (req as any).tenantContext?.tenantId?.toString() || "unknown";
    const employeeId = req.params.employeeId || req.body.employeeId || "unknown";

    const uploadDir = path.join(process.cwd(), "uploads", companyId, employeeId);
    fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },

  filename: (_req: any, file: any, cb: any) => {
    const ext      = path.extname(file.originalname).toLowerCase();
    const baseName = file.fieldname;
    const unique   = uuidv4().slice(0, 8);
    cb(null, `${baseName}_${unique}${ext}`);
  },
});

// ─── File filter ───────────────────────────────────────────────────────────────
const fileFilter = (_req: Request, file: any, cb: any) => {
  const ext    = path.extname(file.originalname).toLowerCase();
  const mimeOk = ALLOWED_MIME_TYPES.has(file.mimetype);
  const extOk  = ALLOWED_EXTENSIONS.has(ext);

  if (mimeOk && extOk) {
    cb(null, true);
  } else {
    cb(
      new Error(
        `Invalid file type for "${file.fieldname}". Only PDF, JPG, JPEG, PNG are allowed.`
      )
    );
  }
};

// ─── Multer instance ───────────────────────────────────────────────────────────
export const documentUpload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: DOCUMENT_FIELDS.length,
  },
});

// Allow dynamic document uploads
export const documentUploadAny = documentUpload.any();

// ─── Helper: build file URL ────────────────────────────────────────────────────
export function buildFileUrl(req: Request, filePath: string): string {
  const baseUrl = `${req.protocol}://${req.get("host")}`;
  const urlPath = "/" + filePath.replace(/\\/g, "/").replace(/^\//, "");
  return `${baseUrl}${urlPath}`;
}

// ─── Helper: delete old file from disk ────────────────────────────────────────
export function deleteFileFromDisk(filePath: string): void {
  try {
    const absolutePath = path.isAbsolute(filePath)
      ? filePath
      : path.join(process.cwd(), filePath);
    if (fs.existsSync(absolutePath)) {
      fs.unlinkSync(absolutePath);
    }
  } catch (err) {
    console.error("[DocumentUpload] Failed to delete file:", filePath, err);
  }
}
