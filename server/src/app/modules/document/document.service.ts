import path from "path";
import { Request } from "express";
import mongoose from "mongoose";
import { EmployeeDocumentModel, DocumentType, IDocumentFile } from "./document.model";
import { deleteFileFromDisk, buildFileUrl } from "./document.multer";
import AppError from "../../errors/AppError";
import Employee from "../employee/employee.model";

export class DocumentService {
  // ─── Upload / Replace Documents ──────────────────────────────────────────────
  async uploadDocuments(req: Request, employeeId: string): Promise<IDocumentFile[]> {
    const files = (req as any).files as any[] | undefined;

    if (!files || files.length === 0) {
      throw new AppError(400, "No files uploaded.", "No files uploaded.");
    }

    const companyId = (req as any).tenantContext?.tenantId?.toString();
    if (!companyId) throw new AppError(400, "Company context missing.", "Company context missing.");

    // Verify employee belongs to this company
    const employee = await Employee.findOne({
      _id: employeeId,
      company: companyId,
      isDeleted: { $ne: true },
    });
    if (!employee) throw new AppError(404, "Employee not found.", "Employee not found.");

    // Fetch or create the document record
    let docRecord = await EmployeeDocumentModel.findOne({
      employee: new mongoose.Types.ObjectId(employeeId),
      company:  new mongoose.Types.ObjectId(companyId),
    });

    if (!docRecord) {
      docRecord = new EmployeeDocumentModel({
        company:   new mongoose.Types.ObjectId(companyId),
        branch:    employee.branch ? new mongoose.Types.ObjectId(employee.branch as any) : null,
        employee:  new mongoose.Types.ObjectId(employeeId),
        documents: [],
      });
    }

    const uploadedFiles: IDocumentFile[] = [];

    for (const file of files) {
      if (!file) continue;

      const fieldName = file.fieldname;
      const docType = fieldName as any; // removed DocumentType enum constraint

      // Relative path for DB storage
      const relativePath = path
        .join("uploads", companyId, employeeId, file.filename)
        .replace(/\\/g, "/");

      const fileUrl = buildFileUrl(req, relativePath);

      // If a document of this type already exists → delete old file, replace record
      const existingIdx = docRecord.documents.findIndex((d) => d.fieldName === docType);
      if (existingIdx !== -1) {
        const old = docRecord.documents[existingIdx];
        deleteFileFromDisk(old.filePath);
        docRecord.documents.splice(existingIdx, 1);
      }

      const newDoc: IDocumentFile = {
        fieldName:    docType,
        originalName: file.originalname,
        storedName:   file.filename,
        filePath:     relativePath,
        fileUrl:      fileUrl,
        mimeType:     file.mimetype,
        sizeBytes:    file.size,
        uploadedAt:   new Date(),
      };

      docRecord.documents.push(newDoc);
      uploadedFiles.push(newDoc);
    }

    await docRecord.save();
    return uploadedFiles;
  }

  // ─── Get All Documents for an Employee ───────────────────────────────────────
  async getDocuments(req: Request, employeeId: string) {
    const companyId = (req as any).tenantContext?.tenantId?.toString();
    if (!companyId) throw new AppError(400, "Company context missing.", "Company context missing.");

    const docRecord = await EmployeeDocumentModel.findOne({
      employee: new mongoose.Types.ObjectId(employeeId),
      company:  new mongoose.Types.ObjectId(companyId),
    });

    if (!docRecord) return { employeeId, documents: [] };

    // Re-build URLs in case server host/port changed
    const documents = docRecord.documents.map((doc) => ({
      fieldName:    doc.fieldName,
      originalName: doc.originalName,
      storedName:   doc.storedName,
      filePath:     doc.filePath,
      fileUrl:      buildFileUrl(req, doc.filePath),
      mimeType:     doc.mimeType,
      sizeBytes:    doc.sizeBytes,
      uploadedAt:   doc.uploadedAt,
    }));

    return { employeeId, documents };
  }

  // ─── Delete a Specific Document ───────────────────────────────────────────────
  async deleteDocument(req: Request, employeeId: string, fieldName: string): Promise<void> {
    const companyId = (req as any).tenantContext?.tenantId?.toString();
    if (!companyId) throw new AppError(400, "Company context missing.", "Company context missing.");

    const docRecord = await EmployeeDocumentModel.findOne({
      employee: new mongoose.Types.ObjectId(employeeId),
      company:  new mongoose.Types.ObjectId(companyId),
    });

    if (!docRecord) throw new AppError(404, "No documents found for this employee.", "No documents found.");

    const idx = docRecord.documents.findIndex((d) => d.fieldName === fieldName);
    if (idx === -1) throw new AppError(404, `Document "${fieldName}" not found.`, "Document not found.");

    const doc = docRecord.documents[idx];
    deleteFileFromDisk(doc.filePath);
    docRecord.documents.splice(idx, 1);
    await docRecord.save();
  }
}
