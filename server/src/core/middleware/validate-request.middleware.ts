import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { ValidationError, ValidationIssue } from "../errors/validation.error";

interface ValidationSchemas {
  body?: z.ZodType;
  query?: z.ZodType;
  params?: z.ZodType;
}

export function validateRequest(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const issues: ValidationIssue[] = [];

    for (const [source, schema] of Object.entries(schemas) as [
      keyof ValidationSchemas,
      z.ZodType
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
        if (source === "query") {
          req.validatedQuery = result.data as Record<string, unknown>;
        } else if (source === "body") {
          req.body = result.data;
        } else {
          req.params = result.data as Request["params"];
        }
      }
    }

    if (issues.length > 0) {
      throw new ValidationError(issues);
    }

    next();
  };
}