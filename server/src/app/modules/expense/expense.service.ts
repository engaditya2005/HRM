import ExpenseClaim, { IExpenseClaim } from "./expense.model";
import { Types } from "mongoose";
import AppError from "../../errors/AppError";
import { HttpStatusCode } from "axios";

export class ExpenseService {
  /* =============================
          SUBMIT NEW CLAIM
     ============================= */
  static async submitClaim(
    payload: Partial<IExpenseClaim>,
    employeeId: Types.ObjectId,
    companyId: Types.ObjectId,
    branchId?: Types.ObjectId
  ) {
    const claim = await ExpenseClaim.create({
      ...payload,
      employee: employeeId,
      company: companyId,
      branch: branchId,
      status: "Pending",
      submittedAt: new Date(),
    });
    return claim;
  }

  /* =============================
     RESUBMIT A REJECTED CLAIM
     (Employee corrects & sends again)
     ============================= */
  static async resubmitClaim(
    claimId: string,
    employeeId: Types.ObjectId,
    payload: Partial<IExpenseClaim>
  ) {
    const claim = await ExpenseClaim.findOne({
      _id: claimId,
      employee: employeeId,
    });

    if (!claim) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Not Found",
        "Expense claim not found or does not belong to you"
      );
    }

    if (claim.status !== "Rejected") {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Bad Request",
        "Only rejected claims can be resubmitted"
      );
    }

    // Save revision history before resetting
    if (!claim.revisionHistory) claim.revisionHistory = [];
    claim.revisionHistory.push({
      changedAt: new Date(),
      oldStatus: "Rejected",
      note: "Resubmitted by employee after correction",
    });

    // Apply updated fields from employee
    if (payload.title)               claim.title               = payload.title;
    if (payload.amount)              claim.amount              = payload.amount;
    if (payload.description)         claim.description         = payload.description;
    if (payload.receiptUrl)          claim.receiptUrl          = payload.receiptUrl;
    if (payload.receiptOriginalName) claim.receiptOriginalName = payload.receiptOriginalName;
    if (payload.expenseDate)         claim.expenseDate         = payload.expenseDate;
    if (payload.category)            claim.category            = payload.category;
    if (payload.includeInPayroll !== undefined) {
      claim.includeInPayroll = payload.includeInPayroll;
    }

    // Reset for re-review
    claim.status          = "Pending";
    claim.rejectionReason = undefined;
    claim.submittedAt     = new Date();

    await claim.save();
    return claim;
  }

  /* =============================
       GET MY CLAIMS (Employee)
     ============================= */
  static async getMyClaims(employeeId: Types.ObjectId, status?: string) {
    const filter: Record<string, any> = { employee: employeeId };
    if (status) filter.status = status;

    return ExpenseClaim.find(filter)
      .sort({ createdAt: -1 })
      .lean();
  }

  /* =============================
      GET ALL CLAIMS (Admin/HR)
     ============================= */
  static async getAllClaims(
    filter: Record<string, any>,
    query: { page?: number; limit?: number } = {}
  ) {
    const page  = query.page  || 1;
    const limit = query.limit || 10;
    const skip  = (page - 1) * limit;

    const claims = await ExpenseClaim.find(filter)
      .populate({
        path: "employee",
        select: "employeeId firstName lastName department branch",
        populate: [
          { path: "department", select: "name" },
          { path: "branch",     select: "name" },
        ],
      })
      .populate("approvedBy", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await ExpenseClaim.countDocuments(filter);

    return {
      claims,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  /* =============================
         GET CLAIM BY ID
     ============================= */
  static async getClaimById(claimId: string) {
    const claim = await ExpenseClaim.findById(claimId)
      .populate({
        path: "employee",
        select: "employeeId firstName lastName email",
      })
      .populate("approvedBy", "name email")
      .lean();

    if (!claim) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Not Found",
        "Expense claim not found"
      );
    }
    return claim;
  }

  /* =============================
          APPROVE CLAIM
     ============================= */
  static async approveClaim(claimId: string, approvedBy: Types.ObjectId, includeInPayroll?: boolean) {
    const claim = await ExpenseClaim.findById(claimId);

    if (!claim) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Not Found",
        "Expense claim not found"
      );
    }
    if (claim.status !== "Pending") {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Bad Request",
        "Only pending claims can be approved"
      );
    }

    claim.status     = "Approved";
    claim.approvedBy = approvedBy;
    claim.approvedAt = new Date();
    if (includeInPayroll !== undefined) {
      claim.includeInPayroll = includeInPayroll;
    }

    await claim.save();
    return claim;
  }

  /* =============================
     REJECT CLAIM (with reason)
     ============================= */
  static async rejectClaim(
    claimId: string,
    rejectedBy: Types.ObjectId,
    rejectionReason: string
  ) {
    const claim = await ExpenseClaim.findById(claimId);

    if (!claim) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Not Found",
        "Expense claim not found"
      );
    }
    if (claim.status !== "Pending") {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Bad Request",
        "Only pending claims can be rejected"
      );
    }

    // Track rejection in history
    if (!claim.revisionHistory) claim.revisionHistory = [];
    claim.revisionHistory.push({
      changedAt: new Date(),
      oldStatus: "Pending",
      note: `Rejected: ${rejectionReason}`,
    });

    claim.status          = "Rejected";
    claim.rejectionReason = rejectionReason;
    claim.approvedBy      = rejectedBy; // stores who acted on it
    await claim.save();
    return claim;
  }

  /* =============================
       GET PENDING COUNT (Badge)
     ============================= */
  static async getPendingCount(companyId: Types.ObjectId) {
    return ExpenseClaim.countDocuments({
      company: companyId,
      status: "Pending",
    });
  }

  /* =============================
   GET APPROVED UNREIMBURSED
   (Used by payroll at month close)
     ============================= */
  static async getApprovedUnreimbursed(
    employeeId: Types.ObjectId,
    companyId: Types.ObjectId
  ) {
    return ExpenseClaim.find({
      employee: employeeId,
      company: companyId,
      status: "Approved",
      isReimbursed: false,
    }).lean();
  }

  /* =============================
    MARK CLAIMS AS REIMBURSED
    (Called after payroll is paid)
     ============================= */
  static async markAsReimbursed(
    claimIds: Types.ObjectId[],
    payrollId: Types.ObjectId
  ) {
    await ExpenseClaim.updateMany(
      { _id: { $in: claimIds } },
      {
        isReimbursed: true,
        reimbursementPayroll: payrollId,
      }
    );
  }

  /* =============================
     MARK CLAIM AS PAID DIRECTLY
     (Outside payroll)
     ============================= */
  static async markAsPaidDirectly(claimId: string, approvedBy: Types.ObjectId) {
    const claim = await ExpenseClaim.findById(claimId);

    if (!claim) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Not Found",
        "Expense claim not found"
      );
    }

    if (claim.status !== "Approved") {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Bad Request",
        "Only approved claims can be marked as paid"
      );
    }

    if (claim.isReimbursed) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Bad Request",
        "Expense claim is already reimbursed"
      );
    }

    claim.isReimbursed = true;
    claim.includeInPayroll = false;
    await claim.save();
    return claim;
  }
}
