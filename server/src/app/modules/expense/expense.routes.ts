import { Router, Request, Response, NextFunction } from "express";
import { CacheService }          from "core/cache/cache.service";
import { verifyToken }           from "../../middleware/jwtAuth.middleware";
import { authorizeRoles }        from "core/middleware/authorize.middleware";
import { USER_ROLES }            from "shared/constants/roles.constant";
import { ExpenseController }     from "./expense.controller";
import { expenseUpload, EXPENSE_MAX_FILE_SIZE } from "./expense.multer";

/* ============================= */
/*     MULTER ERROR HANDLER      */
/* ============================= */

const multerErrorHandler = (
  err: any,
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  if (err?.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({
      success: false,
      message: `File too large. Maximum allowed size is ${EXPENSE_MAX_FILE_SIZE / (1024 * 1024)}MB.`,
    });
  }
  if (err?.message?.includes("Invalid file type")) {
    return res.status(400).json({ success: false, message: err.message });
  }
  next(err);
};

/* ============================= */
/*           ROUTES              */
/* ============================= */

export function createExpenseRoutes(_cache: CacheService): Router {
  const router = Router();

  // All routes require authentication
  router.use(verifyToken);

  // ─── Roles ───────────────────────────────────────────────────
  const adminOrHR = authorizeRoles(
    USER_ROLES.SUPER_ADMIN,
    USER_ROLES.ADMIN,
    USER_ROLES.JUNIOR_ADMIN,
    USER_ROLES.BRANCH_ADMIN,
    USER_ROLES.HR
  );

  /* ─────────────────────────────────────────
     EMPLOYEE SELF-SERVICE ROUTES
     ───────────────────────────────────────── */

  /**
   * POST /api/expenses/my
   * Employee submits a new expense claim (with optional receipt file)
   */
  router.post(
    "/my",
    (req: Request, res: Response, next: NextFunction) => {
      expenseUpload.single("receipt")(req, res, (err: any) => {
        if (err) return multerErrorHandler(err, req, res, next);
        next();
      });
    },
    ExpenseController.submitClaim
  );

  /**
   * GET /api/expenses/my
   * Employee views their own claims (optionally filtered by ?status=Pending|Approved|Rejected)
   */
  router.get("/my", ExpenseController.getMyClaims);

  /**
   * PATCH /api/expenses/my/:id/resubmit
   * Employee corrects a rejected claim and sends it back for review
   */
  router.patch(
    "/my/:id/resubmit",
    (req: Request, res: Response, next: NextFunction) => {
      expenseUpload.single("receipt")(req, res, (err: any) => {
        if (err) return multerErrorHandler(err, req, res, next);
        next();
      });
    },
    ExpenseController.resubmitClaim
  );

  /* ─────────────────────────────────────────
     ADMIN / HR MANAGEMENT ROUTES
     ───────────────────────────────────────── */

  /**
   * GET /api/expenses/pending/count
   * Badge count for HR dashboard notification
   */
  router.get(
    "/pending/count",
    adminOrHR,
    ExpenseController.getPendingCount
  );

  /**
   * GET /api/expenses
   * Get all claims with filters (?status=Pending&employee=...)
   */
  router.get(
    "/",
    adminOrHR,
    ExpenseController.getAllClaims
  );

  /**
   * GET /api/expenses/:id
   * Get single claim details (with receipt link)
   */
  router.get(
    "/:id",
    adminOrHR,
    ExpenseController.getClaimById
  );

  /**
   * PATCH /api/expenses/:id/approve
   * HR/Admin approves the claim
   */
  router.patch(
    "/:id/approve",
    adminOrHR,
    ExpenseController.approveClaim
  );

  /**
   * PATCH /api/expenses/:id/reject
   * HR/Admin rejects with a mandatory reason note
   * Body: { rejectionReason: "string (min 5 chars)" }
   */
  router.patch(
    "/:id/reject",
    adminOrHR,
    ExpenseController.rejectClaim
  );

  /**
   * PATCH /api/expenses/:id/pay-direct
   * HR/Admin marks the claim as paid directly
   */
  router.patch(
    "/:id/pay-direct",
    adminOrHR,
    ExpenseController.markAsPaidDirectly
  );

  return router;
}
