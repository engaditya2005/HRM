import path   from "path";
import { v4 as uuidv4 } from "uuid";
import { createDynamicUploader, deleteFile } from "../../utils/fileUploader";

/* ============================= */
/*         CONSTANTS             */
/* ============================= */

export const EXPENSE_MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

export const EXPENSE_ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
]);

export const EXPENSE_ALLOWED_EXTENSIONS = new Set([".pdf", ".jpg", ".jpeg", ".png"]);

/* ============================= */
/*       DYNAMIC UPLOADER        */
/* ============================= */

const dynamicUploader = createDynamicUploader({
  getDestination: () => path.join("uploads", "expenses"),
  getFilename: (_req, file) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const unique = uuidv4().slice(0, 8);
    return `receipt_${unique}${ext}`;
  },
  allowedMimeTypes: EXPENSE_ALLOWED_MIME_TYPES,
  allowedExtensions: EXPENSE_ALLOWED_EXTENSIONS,
  maxSize: EXPENSE_MAX_FILE_SIZE,
});

export const expenseUpload = dynamicUploader;

/* ============================= */
/*          HELPERS              */
/* ============================= */

export function deleteExpenseFileFromDisk(filePath: string): void {
  deleteFile(filePath);
}

