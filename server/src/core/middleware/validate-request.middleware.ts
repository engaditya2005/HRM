import { Request, Response, NextFunction } from "express";
import { ZodSchema, ZodError } from "zod";
import { ValidationError, ValidationIssue } from "../errors/validation.error";

interface ValidationSchemas {
  body?: ZodSchema;
  query?: ZodSchema;
  params?: ZodSchema;
}

export function validateRequest(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const issues: ValidationIssue[] = [];

    for (const [source, schema] of Object.entries(schemas) as [
      keyof ValidationSchemas,
      ZodSchema
    ][]) {
      if (!schema) continue;

      const result = schema.safeParse(req[source]);

      if (!result.success) {
        for (const issue of result.error.issues) {
          issues.push({
            field: `${source}.${issue.path.join(".")}`,
            message: issue.message,
          });
        }
      } else {
        (req as any)[source] = result.data;
      }
    }

    if (issues.length > 0) {
      throw new ValidationError(issues);
    }

    next();
  };
}