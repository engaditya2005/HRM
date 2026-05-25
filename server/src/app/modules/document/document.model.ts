import mongoose, { Schema, Document, Model } from "mongoose";

// ─── Document Types ────────────────────────────────────────────────────────────
export type DocumentType =
  | "aadhaar"
  | "pan"
  | "resume"
  | "passport_photo"
  | "bank_passbook"
  | "offer_letter"
  | "other";

export interface IDocumentFile {
  fieldName: DocumentType;
  originalName: string;
  storedName: string;
  filePath: string;        // relative path: uploads/companyId/employeeId/filename
  fileUrl: string;         // served URL: /uploads/companyId/employeeId/filename
  mimeType: string;
  sizeBytes: number;
  uploadedAt: Date;
}

export interface IEmployeeDocument extends Document {
  company: mongoose.Types.ObjectId;
  branch?: mongoose.Types.ObjectId;
  employee: mongoose.Types.ObjectId;
  documents: IDocumentFile[];
  createdAt: Date;
  updatedAt: Date;
}

export interface IEmployeeDocumentModel extends Model<IEmployeeDocument> {}

// ─── Sub-schema ────────────────────────────────────────────────────────────────
const documentFileSchema = new Schema<IDocumentFile>(
  {
    fieldName: {
      type: String,
      required: true,
    },
    originalName: { type: String, required: true, trim: true },
    storedName:   { type: String, required: true, trim: true },
    filePath:     { type: String, required: true, trim: true },
    fileUrl:      { type: String, required: true, trim: true },
    mimeType:     { type: String, required: true, trim: true },
    sizeBytes:    { type: Number, required: true, min: 0 },
    uploadedAt:   { type: Date, default: Date.now },
  },
  { _id: false }
);

// ─── Main schema ───────────────────────────────────────────────────────────────
const employeeDocumentSchema = new Schema<IEmployeeDocument, IEmployeeDocumentModel>(
  {
    company:  { type: Schema.Types.ObjectId, ref: "Tenant",   required: true, index: true },
    branch:   { type: Schema.Types.ObjectId, ref: "Branch",   default: null },
    employee: { type: Schema.Types.ObjectId, ref: "Employee", required: true, index: true, unique: true },
    documents: { type: [documentFileSchema], default: [] },
  },
  { timestamps: true }
);

// Compound index for fast lookups
employeeDocumentSchema.index({ company: 1, employee: 1 });

export const EmployeeDocumentModel = mongoose.model<IEmployeeDocument, IEmployeeDocumentModel>(
  "EmployeeDocument",
  employeeDocumentSchema
);
