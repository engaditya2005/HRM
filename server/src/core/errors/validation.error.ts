import { AppError } from "./app.error";

export interface ValidationIssue {
  field: string;
  message: string;
}

export class ValidationError extends AppError {
  public readonly issues: ValidationIssue[];

  constructor(issues: ValidationIssue[]) {
    super("Validation failed", 422, "VALIDATION_ERROR");
    this.issues = issues;
  }
}