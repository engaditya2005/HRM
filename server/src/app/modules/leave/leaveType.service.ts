import LeaveType, { ILeaveType } from "./leaveType.model";
import EmployeeLeaveBalance from "./employeeLeaveBalance.model";
import Branch from "../branch/branch.model";
import Employee from "../employee/employee.model";
import { Types } from "mongoose";
import { HttpStatusCode } from "axios";
import AppError from "../../errors/AppError";

export class LeaveTypeService {
  /* =============================
          CREATE LEAVE TYPE
     ============================= */
  static async createLeaveType(
    payload: Partial<ILeaveType>,
    createdBy: Types.ObjectId
  ) {
    // Check for duplicate code in the same company + branch scope
    const duplicateFilter: Record<string, any> = {
      company: payload.company,
      code: payload.code?.toUpperCase(),
      isDeleted: false,
    };
    // Branch-level leave type: check within that branch
    // Company-level leave type: check where branch is null
    if (payload.branch) {
      duplicateFilter.branch = payload.branch;
    } else {
      duplicateFilter.branch = null;
    }

    const existing = await LeaveType.findOne(duplicateFilter);

    if (existing) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        `Leave type with code '${payload.code?.toUpperCase()}' already exists!`
      );
    }

    const leaveType = await LeaveType.create({
      ...payload,
      code: payload.code?.toUpperCase(),
      branch: payload.branch || undefined,
      isAllBranches: !payload.branch, // company-level = all branches, branch-level = specific branch
      createdBy,
    } as any);

    // Auto-assign to relevant employees
    await LeaveTypeService.assignLeaveTypeToEmployees(leaveType._id as Types.ObjectId, leaveType);

    return leaveType;
  }

  /* =============================
     ASSIGN LEAVE TYPE TO EMPLOYEES
     when leave type is created/branches updated
     ============================= */
  static async assignLeaveTypeToEmployees(
    leaveTypeId: Types.ObjectId,
    leaveType: ILeaveType
  ) {
    const year = new Date().getFullYear();

    // Build employee filter based on whether this is branch-level or company-level
    const employeeFilter: Record<string, any> = {
      company: leaveType.company,
      isDeleted: false,
      isActive: true,
    };

    if (leaveType.branch) {
      // Branch-level leave type: assign only to employees of that branch
      employeeFilter.branch = leaveType.branch;
    } else {
      // Company-level leave type: assign only to employees without a branch
      employeeFilter.$or = [
        { branch: null },
        { branch: { $exists: false } },
      ];
    }

    const employees = await Employee.find(employeeFilter).select("_id branch company dateOfJoining joiningDate");

    // Upsert a leave balance record for each employee
    for (const emp of employees) {
      let allocatedLeaves = leaveType.totalLeaves;
      if (leaveType.isProRata) {
        const jd = emp.dateOfJoining || emp.joiningDate;
        if (jd) {
          const joiningDate = new Date(jd);
          const joiningYear = joiningDate.getFullYear();
          if (joiningYear === year) {
            const joiningMonth = joiningDate.getMonth(); // 0-indexed: Jan = 0
            const remainingMonths = 12 - joiningMonth;
            const proRated = (leaveType.totalLeaves / 12) * remainingMonths;
            allocatedLeaves = Math.round(proRated * 2) / 2;
          } else if (joiningYear > year) {
            allocatedLeaves = 0;
          }
        }
      }

      const existingBalance = await EmployeeLeaveBalance.findOne({
        employee: emp._id,
        leaveType: leaveTypeId,
        year,
      });

      if (existingBalance) {
        existingBalance.totalLeaves = allocatedLeaves;
        existingBalance.remainingLeaves = Math.max(0, allocatedLeaves - (existingBalance.usedLeaves || 0));
        await existingBalance.save();
      } else {
        await EmployeeLeaveBalance.create({
          employee: emp._id,
          company: emp.company,
          branch: emp.branch,
          leaveType: leaveTypeId,
          year,
          totalLeaves: allocatedLeaves,
          usedLeaves: 0,
          remainingLeaves: allocatedLeaves,
        });
      }
    }

    return employees.length;
  }

  /* =============================
          GET ALL LEAVE TYPES
     ============================= */
  static async getAllLeaveTypes(
    filter: Record<string, any>,
    query: { page?: number; limit?: number } = { page: 1, limit: 100 }
  ) {
    const page = query.page || 1;
    const limit = query.limit || 100;
    const skip = (page - 1) * limit;

    const leaveTypes = await LeaveType.find({ ...filter, isDeleted: false })
      .select("-__v")
      .populate("applicableBranches", "name code")
      .populate("branch", "name code")
      .populate("createdBy", "name email")
      .limit(limit)
      .skip(skip)
      .sort({ createdAt: -1 })
      .lean();

    const total = await LeaveType.countDocuments({ ...filter, isDeleted: false });

    return { leaveTypes, total, page, totalPages: Math.ceil(total / limit) };
  }

  /* =============================
          GET LEAVE TYPE BY ID
     ============================= */
  static async getLeaveTypeById(_id: string | Types.ObjectId) {
    const leaveType = await LeaveType.findById(_id)
      .select("-__v")
      .populate("applicableBranches", "name code")
      .populate("branch", "name code")
      .populate("createdBy", "name email")
      .lean();

    if (!leaveType || leaveType.isDeleted) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Leave type not found!"
      );
    }

    return leaveType;
  }

  /* =============================
          UPDATE LEAVE TYPE
     ============================= */
  static async updateLeaveType(
    _id: string | Types.ObjectId,
    payload: Partial<ILeaveType>
  ) {
    const existingLeaveType = await LeaveType.findById(_id);
    if (!existingLeaveType) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Leave type not found!"
      );
    }

    const leaveType = await LeaveType.findByIdAndUpdate(
      _id,
      {
        ...payload,
        ...(payload.code ? { code: payload.code.toUpperCase() } : {}),
        monthlyAccrual: payload.monthlyAccrual,
        monthlyCap: payload.monthlyCap,
        sandwichRule: payload.sandwichRule,
        allowNegativeBalance: payload.allowNegativeBalance,
        carryForward: payload.carryForward,
        maxCarryForward: payload.maxCarryForward,
        isPaid: payload.isPaid,
        isProRata: payload.isProRata,
        isCompOff: payload.isCompOff,
      },
      { new: true, runValidators: true }
    ).lean();

    if (!leaveType) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Leave type not found!"
      );
    }

    // Sync balances if totalLeaves or isProRata actually changed
    if (
      (payload.totalLeaves !== undefined && payload.totalLeaves !== existingLeaveType.totalLeaves) ||
      (payload.isProRata !== undefined && payload.isProRata !== existingLeaveType.isProRata)
    ) {
      const year = new Date().getFullYear();
      const newTotal = payload.totalLeaves !== undefined ? payload.totalLeaves : existingLeaveType.totalLeaves;
      const newIsProRata = payload.isProRata !== undefined ? payload.isProRata : existingLeaveType.isProRata;

      const balances = await EmployeeLeaveBalance.find({ leaveType: _id, year }).populate("employee");
      
      for (const balance of balances) {
        const emp = balance.employee as any;
        let allocatedLeaves = newTotal;
        if (newIsProRata && emp) {
          const jd = emp.dateOfJoining || emp.joiningDate;
          if (jd) {
            const joiningDate = new Date(jd);
            const joiningYear = joiningDate.getFullYear();
            if (joiningYear === year) {
              const joiningMonth = joiningDate.getMonth(); // 0-indexed: Jan = 0
              const remainingMonths = 12 - joiningMonth;
              const proRated = (newTotal / 12) * remainingMonths;
              allocatedLeaves = Math.round(proRated * 2) / 2;
            } else if (joiningYear > year) {
              allocatedLeaves = 0;
            }
          }
        }

        balance.totalLeaves = allocatedLeaves;
        // recalculate remaining based on known used
        balance.remainingLeaves = Math.max(0, allocatedLeaves - (balance.usedLeaves || 0));
        await balance.save();
      }
    }

    return leaveType;
  }

  /* =============================
          DELETE LEAVE TYPE (SOFT)
     ============================= */
  static async deleteLeaveType(_id: string | Types.ObjectId) {
    const leaveType = await LeaveType.findByIdAndUpdate(
      _id,
      { isDeleted: true },
      { new: true }
    ).lean();

    if (!leaveType) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Leave type not found!"
      );
    }

    return leaveType;
  }

  /* =============================
     MANUALLY ASSIGN TO EMPLOYEES
     (can be re-triggered by admin)
     ============================= */
  static async manualAssign(_id: string | Types.ObjectId) {
    const leaveType = await LeaveType.findOne({ _id, isDeleted: false });

    if (!leaveType) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Leave type not found!"
      );
    }

    const count = await LeaveTypeService.assignLeaveTypeToEmployees(
      leaveType._id as Types.ObjectId,
      leaveType
    );

    return { assignedCount: count };
  }
}
