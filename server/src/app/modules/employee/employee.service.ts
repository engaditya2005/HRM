import { Types } from "mongoose";
import { EmployeeRepository } from "./employee.repository";
import {
  IEmployeeDocument,
  ICreateEmployeeInput,
  IUpdateEmployeeInput,
  IEmployeeListFilter,
} from "./employee.types";
import { ITenantContext } from "shared/interfaces/tenant-context.interface";
import { IPaginationOptions, IPaginatedResult } from "shared/interfaces/pagination.interface";
import { CacheService } from "core/cache/cache.service";
import { CacheKeys } from "core/cache/cache.keys";
import { CacheInvalidationService } from "core/cache/invalidation.service";
import { eventBus } from "core/events/event.bus";
import { withTransaction } from "core/database/transaction.manager";
import { ConflictError } from "core/errors/conflict.error";
import { NotFoundError } from "core/errors/not-found.error";
import { logger } from "core/utils/logger.util";
import LeaveType from "../leave/leaveType.model";
import EmployeeLeaveBalance from "../leave/employeeLeaveBalance.model";

import User from "../user/user.model";
import { USER_ROLES } from "shared/constants/roles.constant";

export class EmployeeService {
  constructor(
    private readonly employeeRepo: EmployeeRepository,
    private readonly cache: CacheService
  ) { }

  async createEmployee(
    ctx: ITenantContext,
    input: ICreateEmployeeInput
  ): Promise<IEmployeeDocument> {
    const existingEmail = await this.employeeRepo.findByEmail(ctx, input.email);
    if (existingEmail) {
      throw new ConflictError(`Employee with email '${input.email}' already exists`);
    }

    const employeeId = await this.generateEmployeeId(ctx);

    const gross =
      input.salary.basic +
      input.salary.hra +
      input.salary.conveyance +
      input.salary.medical +
      input.salary.special;

    const result = await withTransaction(async (session) => {
      const employeeData: Partial<IEmployeeDocument> = {
        employeeId,
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        phone: input.phone,
        dateOfBirth: input.dateOfBirth
          ? new Date(input.dateOfBirth)
          : undefined,
        gender: input.gender,
        ...(input.branch
          ? { branch: new Types.ObjectId(input.branch) }
          : {}),
        department: new Types.ObjectId(input.department),
        designation: new Types.ObjectId(input.designation),
        shift: input.shift ? new Types.ObjectId(input.shift) : undefined,
        reportingManager: input.reportingManager
          ? new Types.ObjectId(input.reportingManager)
          : undefined,
        dateOfJoining: new Date(input.dateOfJoining),
        employmentType: input.employmentType,
        salary: { ...input.salary, gross },
        bankDetails: input.bankDetails,
        address: input.address,
        biometricId: input.biometricId?.trim() || null,
        biometricDeviceSN: input.biometricDeviceSN?.trim() || null,
        biometricEnrollmentStatus: input.biometricEnrollmentStatus ?? "NOT_ENROLLED",
        biometricEnrolledAt: input.biometricEnrolledAt
          ? new Date(input.biometricEnrolledAt)
          : null,
        biometricEnrollmentSource: input.biometricEnrollmentSource ?? null,
        biometricEnrollmentNotes: input.biometricEnrollmentNotes?.trim() || null,
        probationPeriod: input.probationPeriod,
      } as Partial<IEmployeeDocument>;

      const employee = await this.employeeRepo.create(ctx, employeeData);

      if (input.createUserAccount && input.userPassword) {
        const user = new User({
          name: `${input.firstName} ${input.lastName}`,
          email: input.email,
          password: input.userPassword,
          phone: input.phone,
          role: USER_ROLES.EMPLOYEE,
          company: ctx.tenantId,
          ...(input.branch
            ? { branch: new Types.ObjectId(input.branch) }
            : {}),
          employee: employee._id,
        });
        await user.save({ session });

        await this.employeeRepo.updateById(ctx, employee._id, {
          user: user._id,
        } as Partial<IEmployeeDocument>);
      }

      return employee;
    });

    if (ctx.tenantId) {
      const invalidation = new CacheInvalidationService(this.cache);
      await Promise.all([
        invalidation.invalidateModule(ctx.tenantId, "employee"),
        invalidation.invalidateModule(ctx.tenantId, "dashboard"),
      ]);
    }

    eventBus.emit("employee:created", {
      employeeId: result._id as Types.ObjectId,
      tenantId: ctx.tenantId!,
      ...(input.branch
        ? { branchId: new Types.ObjectId(input.branch) }
        : {}),
      employeeCode: employeeId,
    });

    logger.info(
      {
        employeeId: result._id.toString(),
        employeeCode: employeeId,
        tenant: ctx.tenantId?.toString(),
      },
      "Employee created"
    );

    // ── Auto-assign existing leave types to new employee ──────────────────
    try {
      const year = new Date().getFullYear();
      const empBranch = input.branch ? new Types.ObjectId(input.branch) : null;

      // Find leave types applicable to this employee:
      // 1. Branch-level leave types (if employee has a branch)
      // 2. Company-level leave types (if employee has no branch)
      const leaveTypeFilter: Record<string, any> = {
        company: ctx.tenantId,
        status: "Active",
        isDeleted: false,
      };

      if (empBranch) {
        leaveTypeFilter.branch = empBranch;
      } else {
        leaveTypeFilter.$or = [
          { branch: null },
          { branch: { $exists: false } },
        ];
      }

      const leaveTypes = await LeaveType.find(leaveTypeFilter).lean();

      for (const lt of leaveTypes) {
        let allocatedLeaves = lt.totalLeaves;
        if (lt.isProRata) {
          const jd = result.dateOfJoining || result.joiningDate;
          if (jd) {
            const joiningDate = new Date(jd);
            const joiningYear = joiningDate.getFullYear();
            if (joiningYear === year) {
              const joiningMonth = joiningDate.getMonth(); // 0-indexed: Jan = 0
              const remainingMonths = 12 - joiningMonth;
              const proRated = (lt.totalLeaves / 12) * remainingMonths;
              allocatedLeaves = Math.round(proRated * 2) / 2;
            } else if (joiningYear > year) {
              allocatedLeaves = 0;
            }
          }
        }

        await EmployeeLeaveBalance.findOneAndUpdate(
          {
            employee: result._id,
            leaveType: lt._id,
            year,
          },
          {
            $setOnInsert: {
              employee: result._id,
              company: ctx.tenantId,
              branch: empBranch,
              leaveType: lt._id,
              year,
              totalLeaves: allocatedLeaves,
              usedLeaves: 0,
              remainingLeaves: allocatedLeaves,
            },
          },
          { upsert: true }
        );
      }

      if (leaveTypes.length > 0) {
        logger.info(
          { employeeCode: employeeId, leaveTypesAssigned: leaveTypes.length },
          "Auto-assigned leave types to new employee"
        );
      }
    } catch (leaveErr: any) {
      // Non-critical — log and continue
      logger.warn(
        { error: leaveErr.message, employeeCode: employeeId },
        "Failed to auto-assign leave types to new employee"
      );
    }

    return result;
  }

  async getEmployeeById(
    ctx: ITenantContext,
    id: string
  ): Promise<IEmployeeDocument> {
    if (ctx.tenantId) {
      const cacheKey = CacheKeys.employee.byId(ctx.tenantId, id);
      const cached = await this.cache.get<IEmployeeDocument>(cacheKey);
      if (cached) return cached;
    }

    const employee = await this.employeeRepo.findByIdOrFail(ctx, id, [
      "branch",
      "department",
      "designation",
      "shift",
      "reportingManager",
    ]);

    if (ctx.tenantId) {
      await this.cache.set(
        CacheKeys.employee.byId(ctx.tenantId, id),
        employee,
        300
      );
    }

    return employee;
  }

  async getMyEmployee(
    ctx: ITenantContext
  ): Promise<IEmployeeDocument> {
    const employee = await this.employeeRepo.findOne(
      ctx,
      { user: ctx.userId } as any,
      ["branch", "department", "designation", "shift", "reportingManager"]
    );

    if (!employee) {
      throw new NotFoundError("Employee profile not found");
    }

    return employee;
  }

  async listEmployees(
    ctx: ITenantContext,
    filters: IEmployeeListFilter,
    pagination: IPaginationOptions
  ): Promise<IPaginatedResult<IEmployeeDocument> & { stats?: any }> {
    return this.employeeRepo.findWithFilters(ctx, filters, pagination);
  }

  async updateEmployee(
    ctx: ITenantContext,
    id: string,
    input: IUpdateEmployeeInput
  ): Promise<IEmployeeDocument> {
    await this.employeeRepo.findByIdOrFail(ctx, id);

    const updateData: Record<string, any> = {};

    const flatFields = [
      "firstName",
      "lastName",
      "email",
      "phone",
      "gender",
      "employmentType",
      "isActive",
      "geofenceEnabled",
      "webAttendanceEnabled",
      "biometricAttendanceEnabled",
      "isOfferAccepted",
      "ctc",
      "basicSalary",
      "salaryType",
      "employerPF",
      "employerPFIncluded",
      "employerESI",
      "employerESIIncluded",
      "employerEDLI",
      "employerLWF",
      "employeePF",
      "employeeESI",
      "employeePT",
      "employeeLWF",
      "employeeTDS",
      "joiningDate",
      "dateOfJoining",
      "permanentAddressSameAsCurrent",
      "customDeductions",
      "customEarnings",
      "salaryEffectiveDate",
      "uanNumber",
      "esicNumber",
      "probationPeriod",
      "showOfferLetter",
      "showJoiningLetter",
      "customOfferLetterText",
      "customJoiningLetterText"
    ] as const;
    for (const field of flatFields) {
      if (input[field] !== undefined) {
        updateData[field] = input[field];
      }
    }

    if (input.department)
      updateData.department = new Types.ObjectId(input.department);
    if (input.designation)
      updateData.designation = new Types.ObjectId(input.designation);
    if (input.salaryStructureId !== undefined) {
      if (input.salaryStructureId === 'custom' || !input.salaryStructureId) {
        updateData.salaryStructureId = null as any;
      } else {
        updateData.salaryStructureId = new Types.ObjectId(input.salaryStructureId);
      }
    }
    if (input.shift) updateData.shift = new Types.ObjectId(input.shift);
    if (input.reportingManager)
      updateData.reportingManager = new Types.ObjectId(input.reportingManager);
    if (input.dateOfBirth)
      updateData.dateOfBirth = new Date(input.dateOfBirth);
    if (input.biometricId !== undefined) {
      updateData.biometricId = input.biometricId?.trim() || null;
    }
    if (input.biometricDeviceSN !== undefined) {
      updateData.biometricDeviceSN = input.biometricDeviceSN?.trim() || null;
    }
    if (input.biometricEnrollmentStatus !== undefined) {
      updateData.biometricEnrollmentStatus = input.biometricEnrollmentStatus;
    }
    if (input.biometricEnrolledAt !== undefined) {
      updateData.biometricEnrolledAt = input.biometricEnrolledAt
        ? new Date(input.biometricEnrolledAt)
        : null;
    }
    if (input.biometricEnrollmentSource !== undefined) {
      updateData.biometricEnrollmentSource = input.biometricEnrollmentSource;
    }
    if (input.biometricEnrollmentNotes !== undefined) {
      updateData.biometricEnrollmentNotes =
        input.biometricEnrollmentNotes?.trim() || null;
    }

    if (input.salary || input.customEarnings !== undefined) {
      const current = await this.employeeRepo.findByIdOrFail(ctx, id);
      const mergedSalary = { ...current.salary, ...input.salary };
      const customEarningsList = input.customEarnings !== undefined ? input.customEarnings : current.customEarnings || [];
      const customEarningsSum = customEarningsList.reduce((acc: number, curr: any) => acc + (curr.amount || 0), 0);

      if (input.salary) {
        for (const [key, value] of Object.entries(input.salary)) {
          if (value !== undefined) {
            updateData[`salary.${key}`] = value;
          }
        }
      }

      updateData["salary.gross"] =
        (mergedSalary.basic ?? 0) +
        (mergedSalary.hra ?? 0) +
        (mergedSalary.conveyance ?? 0) +
        (mergedSalary.medical ?? 0) +
        (mergedSalary.special ?? 0) +
        customEarningsSum;

      if (input.salary && input.salary.basic !== undefined) {
        updateData.basicSalary = input.salary.basic;
      }
    } else if (input.basicSalary !== undefined) {
      updateData["salary.basic"] = input.basicSalary;
    }

    if (input.bankDetails) {
      for (const [key, value] of Object.entries(input.bankDetails)) {
        if (value !== undefined) {
          updateData[`bankDetails.${key}`] = value;
        }
      }
    }

    if (input.address) {
      for (const [key, value] of Object.entries(input.address)) {
        if (value !== undefined) {
          updateData[`address.${key}`] = value;
        }
      }
    }

    if (input.permanentAddress) {
      for (const [key, value] of Object.entries(input.permanentAddress)) {
        if (value !== undefined) {
          updateData[`permanentAddress.${key}`] = value;
        }
      }
    }

    const updated = await this.employeeRepo.updateById(
      ctx,
      id,
      updateData as Partial<IEmployeeDocument>
    );

    if (!updated) {
      throw new NotFoundError("Employee not found after update");
    }

    if (ctx.tenantId) {
      const invalidation = new CacheInvalidationService(this.cache);
      await Promise.all([
        this.cache.del(CacheKeys.employee.byId(ctx.tenantId, id)),
        invalidation.invalidateModule(ctx.tenantId, "dashboard"),
      ]);
    }

    return updated;
  }

  async deleteEmployee(
    ctx: ITenantContext,
    id: string
  ): Promise<void> {
    // Find employee by _id + company only (bypass branch scoping for delete)
    const employeeFilter: any = { _id: new Types.ObjectId(id), isDeleted: false };
    if (ctx.tenantId) employeeFilter.company = ctx.tenantId;

    const EmployeeModel = (await import("./employee.model")).default;
    const employee = await EmployeeModel.findOne(employeeFilter).lean();
    if (!employee) {
      throw new NotFoundError(`Employee with id '${id}' not found`);
    }

    // Soft-delete employee (no replica set = no transactions, run directly)
    await EmployeeModel.findByIdAndUpdate(
      id,
      { $set: { isDeleted: true, deletedAt: new Date(), isActive: false, deletedBy: ctx.userId } }
    );

    if (employee.user) {
      await User.findByIdAndUpdate(
        employee.user,
        { isActive: false, isDeleted: true, deletedAt: new Date() }
      );
    }

    if (ctx.tenantId) {
      const invalidation = new CacheInvalidationService(this.cache);
      await Promise.all([
        invalidation.invalidateModule(ctx.tenantId, "employee"),
        invalidation.invalidateModule(ctx.tenantId, "dashboard"),
      ]);
      if (employee.user) {
        await this.cache.del(
          CacheKeys.user.byId(ctx.tenantId, employee.user.toString())
        );
      }
    }

    eventBus.emit("employee:deactivated", {
      employeeId: employee._id as Types.ObjectId,
      tenantId: ctx.tenantId!,
      deactivatedBy: ctx.userId,
    });
  }

  private async generateEmployeeId(ctx: ITenantContext): Promise<string> {
    const year = new Date().getFullYear().toString().slice(-2);
    const prefix = `EMP${year}`;

    const latestId = await this.employeeRepo.findLatestEmployeeId(ctx);

    let nextNum = 1;
    if (latestId && latestId.startsWith(prefix)) {
      const currentNum = parseInt(latestId.replace(prefix, ""), 10);
      if (!isNaN(currentNum)) {
        nextNum = currentNum + 1;
      }
    }

    const padded = nextNum.toString().padStart(4, "0");
    const candidateId = `${prefix}${padded}`;

    const exists = await this.employeeRepo.exists(ctx, {
      employeeId: candidateId,
    } as any);

    if (exists) {
      const retryPadded = (nextNum + 1).toString().padStart(4, "0");
      return `${prefix}${retryPadded}`;
    }

    return candidateId;
  }

  async getEmployeeCount(ctx: ITenantContext): Promise<number> {
    if (!ctx.tenantId) {
      return this.employeeRepo.count(ctx, { isActive: true } as any);
    }

    const countFilter =
      ctx.role === USER_ROLES.ADMIN
        ? ({ isActive: true, branch: null } as any)
        : ({ isActive: true } as any);

    return this.cache.getOrSet(
      CacheKeys.employee.count(ctx.tenantId),
      () => this.employeeRepo.count(ctx, countFilter),
      600
    );
  }
}
