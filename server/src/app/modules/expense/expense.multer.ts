import multer from "multer";
import path   from "path";
import fs     from "fs";
import { v4 as uuidv4 } from "uuid";
import { Request } from "express";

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
/*        STORAGE ENGINE         */
/* ============================= */

const storage = multer.diskStorage({
  destination: (_req: Request, _file: any, cb: any) => {
    const uploadDir = path.join(process.cwd(), "uploads", "expenses");
    fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },

  filename: (_req: any, file: any, cb: any) => {
    const ext    = path.extname(file.originalname).toLowerCase();
    const unique = uuidv4().slice(0, 8);
    cb(null, `receipt_${unique}${ext}`);
  },
});

/* ============================= */
/*         FILE FILTER           */
/* ============================= */

const fileFilter = (_req: Request, file: any, cb: any) => {
  const ext    = path.extname(file.originalname).toLowerCase();
  const mimeOk = EXPENSE_ALLOWED_MIME_TYPES.has(file.mimetype);
  const extOk  = EXPENSE_ALLOWED_EXTENSIONS.has(ext);

  if (mimeOk && extOk) {
    cb(null, true);
  } else {
    cb(new Error("Invalid file type. Only PDF, JPG, JPEG, PNG are allowed for receipts."));
  }
};

/* ============================= */
/*       MULTER INSTANCE         */
/* ============================= */

export const expenseUpload = multer({
  storage,
  fileFilter,
  limits: { fileSize: EXPENSE_MAX_FILE_SIZE },
});

/* ============================= */
/*          HELPERS              */
/* ============================= */

export function deleteExpenseFileFromDisk(filePath: string): void {
  try {
    const absolutePath = path.isAbsolute(filePath)
      ? filePath
      : path.join(process.cwd(), filePath);
    if (fs.existsSync(absolutePath)) {
      fs.unlinkSync(absolutePath);
    }
  } catch (err) {
    console.error("[ExpenseUpload] Failed to delete file:", filePath, err);
  }
}
