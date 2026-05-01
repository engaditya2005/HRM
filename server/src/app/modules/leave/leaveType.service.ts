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
    // Check for duplicate code in the same company
    const existing = await LeaveType.findOne({
      company: payload.company,
      code: payload.code?.toUpperCase(),
      isDeleted: false,
    });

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
      isAllBranches: payload.isAllBranches !== false, // default true
      createdBy,
    });

    // Auto-assign to all branches and employees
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

    let branchIds: Types.ObjectId[] = [];

    if (leaveType.isAllBranches) {
      // Get all branches of the company
      const branches = await Branch.find({
        company: leaveType.company,
        isDeleted: false,
        isActive: true,
      }).select("_id");
      branchIds = branches.map((b) => b._id as Types.ObjectId);
    } else {
      branchIds = leaveType.applicableBranches as Types.ObjectId[];
    }

    // Get all active employees in those branches (or all company employees if isAllBranches)
    const employeeFilter: Record<string, any> = {
      company: leaveType.company,
      isDeleted: false,
      isActive: true,
    };

    if (!leaveType.isAllBranches && branchIds.length > 0) {
      employeeFilter.branch = { $in: branchIds };
    }

    const employees = await Employee.find(employeeFilter).select("_id branch company");

    // Upsert a leave balance record for each employee
    for (const emp of employees) {
      await EmployeeLeaveBalance.findOneAndUpdate(
        {
          employee: emp._id,
          leaveType: leaveTypeId,
          year,
        },
        {
          $setOnInsert: {
            employee: emp._id,
            company: emp.company,
            branch: emp.branch,
            leaveType: leaveTypeId,
            year,
            totalLeaves: leaveType.totalLeaves,
            usedLeaves: 0,
            remainingLeaves: leaveType.totalLeaves,
          },
        },
        { upsert: true, new: true }
      );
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

    // Only sync balances if totalLeaves actually changed
    if (payload.totalLeaves !== undefined && payload.totalLeaves !== existingLeaveType.totalLeaves) {
      const year = new Date().getFullYear();
      
      // Fetch and update each balance to avoid pipeline update errors in some environments
      // and to ensure all hooks/logic are applied correctly.
      const balances = await EmployeeLeaveBalance.find({ leaveType: _id, year });
      
      for (const balance of balances) {
        balance.totalLeaves = payload.totalLeaves;
        // recalculate remaining based on known used
        balance.remainingLeaves = Math.max(0, payload.totalLeaves - (balance.usedLeaves || 0));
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
