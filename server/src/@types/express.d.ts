import { ITenantContext } from "../shared/interfaces/tenant-context.interface";
import { IUserDocument } from "../modules/user/user.types";

declare global {
  namespace Express {
    interface Request {
      user?: IUserDocument;
      tenantContext: ITenantContext;
      requestId: string;
      validatedQuery?: Record<string, unknown>;
    }
  }
}

export {};