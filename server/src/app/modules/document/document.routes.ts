import { Router, Request, Response, NextFunction } from "express";
import { authorizeRoles } from "core/middleware/authorize.middleware";
import { USER_ROLES } from "shared/constants/roles.constant";
import { documentUploadAny, MAX_FILE_SIZE_BYTES } from "./document.multer";
import {
  uploadDocuments,
  getDocuments,
  deleteDocument,
} from "./document.controller";

const router = Router();

// ─── Roles allowed to manage documents ───────────────────────────────────────
const canManage = authorizeRoles(
  USER_ROLES.ADMIN,
  USER_ROLES.BRANCH_ADMIN,
  USER_ROLES.JUNIOR_ADMIN,
  USER_ROLES.HR
);

const canView = authorizeRoles(
  USER_ROLES.ADMIN,
  USER_ROLES.BRANCH_ADMIN,
  USER_ROLES.JUNIOR_ADMIN,
  USER_ROLES.HR,
  USER_ROLES.EMPLOYEE
);

// ─── Multer error handler (file size / file type) ─────────────────────────────
const multerErrorHandler = (
  err: any,
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  if (err?.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({
      success: false,
      message: `File too large. Maximum allowed size is ${MAX_FILE_SIZE_BYTES / (1024 * 1024)}MB per file.`,
    });
  }
  if (err?.code === "LIMIT_FILE_COUNT") {
    return res.status(400).json({
      success: false,
      message: "Too many files uploaded at once.",
    });
  }
  if (err?.code === "LIMIT_UNEXPECTED_FILE") {
    return res.status(400).json({
      success: false,
      message: `Unexpected file field error: "${err.field}".`,
    });
  }
  if (err?.message?.includes("Invalid file type")) {
    return res.status(400).json({
      success: false,
      message: err.message,
    });
  }
  next(err);
};

// ─── Routes ───────────────────────────────────────────────────────────────────

/**
 * POST /api/documents/:employeeId/upload
 * Upload one or more documents (multipart/form-data).
 * Replaces existing document of same type automatically.
 * Fields: aadhaar | pan | resume | passport_photo | bank_passbook | offer_letter
 */
router.post(
  "/:employeeId/upload",
  canManage,
  (req: Request, res: Response, next: NextFunction) => {
    documentUploadAny(req, res, (err: any) => {
      if (err) return multerErrorHandler(err, req, res, next);
      next();
    });
  },
  uploadDocuments
);

/**
 * GET /api/documents/:employeeId
 * Fetch all uploaded document metadata for an employee.
 */
router.get("/:employeeId", canView, getDocuments);

/**
 * DELETE /api/documents/:employeeId/:fieldName
 * Delete a specific document (removes file from disk + DB).
 * fieldName: aadhaar | pan | resume | passport_photo | bank_passbook | offer_letter
 */
router.delete("/:employeeId/:fieldName", canManage, deleteDocument);

export default router;
