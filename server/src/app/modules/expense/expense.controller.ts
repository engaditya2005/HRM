import { catchAsync }       from "../../utils/catchAsync";
import sendResponse         from "../../utils/sendResponse";
import AppError             from "../../errors/AppError";
import { HttpStatusCode }   from "axios";
import httpStatus           from "http-status";
import Employee             from "../employee/employee.model";
import { ExpenseService }   from "./expense.service";

export class ExpenseController {
  /* =============================
     EMPLOYEE: Submit New Claim
     ============================= */
  static submitClaim = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;

    const employee = await Employee.findOne({ user: loggedInUser._id });
    if (!employee) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Not Found",
        "Employee profile not found"
      );
    }

    // Handle uploaded receipt file
    let receiptUrl: string | undefined;
    let receiptOriginalName: string | undefined;
    if (req.file) {
      receiptUrl          = `/uploads/expenses/${req.file.filename}`;
      receiptOriginalName = req.file.originalname;
    }

    const claim = await ExpenseService.submitClaim(
      { ...req.body, receiptUrl, receiptOriginalName },
      employee._id,
      employee.company as any,
      employee.branch  as any
    );

    sendResponse(res, {
      statusCode: httpStatus.CREATED,
      success: true,
      message: "Expense claim submitted successfully",
      data: claim,
    });
  });

  /* =============================
   EMPLOYEE: Resubmit Rejected Claim
     ============================= */
  static resubmitClaim = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;

    const employee = await Employee.findOne({ user: loggedInUser._id });
    if (!employee) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Not Found",
        "Employee profile not found"
      );
    }

    const payload: any = { ...req.body };

    // Update receipt if new file uploaded
    if (req.file) {
      payload.receiptUrl          = `/uploads/expenses/${req.file.filename}`;
      payload.receiptOriginalName = req.file.originalname;
    }

    const claim = await ExpenseService.resubmitClaim(
      req.params.id as string,
      employee._id,
      payload
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Claim resubmitted successfully. Awaiting HR review.",
      data: claim,
    });
  });

  /* =============================
     EMPLOYEE: Get My Claims
     ============================= */
  static getMyClaims = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;

    const employee = await Employee.findOne({ user: loggedInUser._id });
    if (!employee) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Not Found",
        "Employee profile not found"
      );
    }

    const claims = await ExpenseService.getMyClaims(
      employee._id,
      req.query.status as string | undefined
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Claims fetched successfully",
      data: claims,
    });
  });

  /* =============================
    ADMIN/HR: Get All Company Claims
     ============================= */
  static getAllClaims = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;
    const filter: Record<string, any> = {};

    // Tenant isolation
    if (loggedInUser.role !== "SUPER_ADMIN") {
      filter.company = loggedInUser.company;
    }

    // Branch isolation for branch-level admins
    if (
      ["JUNIOR_ADMIN", "BRANCH_ADMIN"].includes(loggedInUser.role) ||
      (loggedInUser.role === "HR" && loggedInUser.branch)
    ) {
      filter.branch = loggedInUser.branch;
    }

    if (req.query.status)   filter.status   = req.query.status;
    if (req.query.employee) filter.employee = req.query.employee;

    const result = await ExpenseService.getAllClaims(filter, {
      page:  Number(req.query.page)  || 1,
      limit: Number(req.query.limit) || 10,
    });

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Claims fetched successfully",
      data: result,
    });
  });

  /* =============================
        GET CLAIM BY ID
     ============================= */
  static getClaimById = catchAsync(async (req, res) => {
    const claim = await ExpenseService.getClaimById(req.params.id as string);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Claim fetched successfully",
      data: claim,
    });
  });

  /* =============================
      ADMIN/HR: Approve Claim
     ============================= */
  static approveClaim = catchAsync(async (req, res) => {
    const claim = await ExpenseService.approveClaim(
      req.params.id as string,
      res.locals.user._id,
      req.body?.includeInPayroll
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Expense claim approved successfully",
      data: claim,
    });
  });

  /* =============================
   ADMIN/HR: Reject Claim with Reason
     ============================= */
  static rejectClaim = catchAsync(async (req, res) => {
    const { rejectionReason } = req.body;

    if (!rejectionReason || rejectionReason.trim().length < 5) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Bad Request",
        "Rejection reason is required (minimum 5 characters)"
      );
    }

    const claim = await ExpenseService.rejectClaim(
      req.params.id as string,
      res.locals.user._id,
      rejectionReason
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Expense claim rejected",
      data: claim,
    });
  });

  /* =============================
       GET PENDING COUNT (Badge)
     ============================= */
  static getPendingCount = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;
    const count = await ExpenseService.getPendingCount(loggedInUser.company);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Pending expense count fetched",
      data: { count },
    });
  });

  /* =============================
     ADMIN/HR: Mark Claim as Paid Directly
     ============================= */
  static markAsPaidDirectly = catchAsync(async (req, res) => {
    const claim = await ExpenseService.markAsPaidDirectly(
      req.params.id as string,
      res.locals.user._id
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Expense claim marked as paid directly",
      data: claim,
    });
  });
}
