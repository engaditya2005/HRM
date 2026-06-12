import path from "path";
import { Request } from "express";
import { v4 as uuidv4 } from "uuid";
import { createDynamicUploader, deleteFile } from "../../utils/fileUploader";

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

// ─── Dynamic Uploader ───────────────────────────────────────────────────────────
const dynamicUploader = createDynamicUploader({
  getDestination: (req: Request) => {
    const companyId  = (req as any).tenantContext?.tenantId?.toString() || "unknown";
    const employeeId = req.params.employeeId || req.body.employeeId || "unknown";
    return path.join("uploads", companyId, employeeId);
  },
  getFilename: (_req, file) => {
    const ext      = path.extname(file.originalname).toLowerCase();
    const baseName = file.fieldname.replace(/\s+/g, "_");
    const unique   = uuidv4().slice(0, 8);
    return `${baseName}_${unique}${ext}`;
  },
  allowedMimeTypes: ALLOWED_MIME_TYPES,
  allowedExtensions: ALLOWED_EXTENSIONS,
  maxSize: MAX_FILE_SIZE_BYTES,
});

export const documentUpload = dynamicUploader;

// Allow dynamic document uploads
export const documentUploadAny = dynamicUploader.any();

// ─── Helper: build file URL ────────────────────────────────────────────────────
export function buildFileUrl(req: Request, filePath: string): string {
  const baseUrl = `${req.protocol}://${req.get("host")}`;
  const urlPath = "/" + filePath.replace(/\\/g, "/").replace(/^\//, "");
  return `${baseUrl}${urlPath}`;
}

// ─── Helper: delete old file from disk ────────────────────────────────────────
export function deleteFileFromDisk(filePath: string): void {
  deleteFile(filePath);
}

