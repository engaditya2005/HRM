import { Request, Response } from "express";
import { DocumentService } from "./document.service";
import { asyncHandler } from "core/middleware/async-handler.middleware";
import { ApiResponse } from "core/utils/api-response.util";
import AppError from "../../errors/AppError";

const documentService = new DocumentService();

// Helper: safely extract string param
const getParam = (val: string | string[]): string =>
  Array.isArray(val) ? val[0] : val;

// ─── Upload / Replace Documents ───────────────────────────────────────────────
export const uploadDocuments = asyncHandler(async (req: Request, res: Response) => {
  const employeeId = getParam(req.params.employeeId);
  if (!employeeId) throw new AppError(400, "employeeId is required.", "employeeId is required.");

  const uploaded = await documentService.uploadDocuments(req, employeeId);
  return ApiResponse.created(res, { uploaded }, "Documents uploaded successfully.");
});

// ─── Get All Documents ────────────────────────────────────────────────────────
export const getDocuments = asyncHandler(async (req: Request, res: Response) => {
  const employeeId = getParam(req.params.employeeId);
  if (!employeeId) throw new AppError(400, "employeeId is required.", "employeeId is required.");

  const result = await documentService.getDocuments(req, employeeId);
  return ApiResponse.ok(res, result, "Documents fetched successfully.");
});

// ─── Delete a Single Document ─────────────────────────────────────────────────
export const deleteDocument = asyncHandler(async (req: Request, res: Response) => {
  const employeeId = getParam(req.params.employeeId);
  const fieldName  = getParam(req.params.fieldName);

  if (!employeeId) throw new AppError(400, "employeeId is required.", "employeeId is required.");
  if (!fieldName) throw new AppError(400, "fieldName is required.", "fieldName is required.");

  await documentService.deleteDocument(req, employeeId, fieldName);
  return ApiResponse.ok(res, null, `Document "${fieldName}" deleted successfully.`);
});
