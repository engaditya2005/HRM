
import User from "../user/user.model";
import Employee from "../employee/employee.model";
import { IEmployeeDocument } from "../employee/employee.types";
import Branch from "../branch/branch.model";
import Department from "../department/department.model";
import { Types } from "mongoose";
import { logger } from "../../../core/utils/logger.util";
import { USER_ROLES, type UserRole } from "../../../shared/constants/roles.constant";
import { IUserDocument } from "../user/user.types";
import LeaveType from "../leave/leaveType.model";
import EmployeeLeaveBalance from "../leave/employeeLeaveBalance.model";

function mapEmploymentType(value: string): IEmployeeDocument["employmentType"] {
  switch (value) {
    case "Full-Time":
    case "Probation":
      return "full-time";
    case "Part-Time":
      return "part-time";
    case "Contract":
      return "contract";
    case "Intern":
      return "intern";
    default:
      throw new Error(`Invalid employmentType: ${value}`);
  }
}

interface IEmployeePayload {
  firstName: string;
  lastName?: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  joiningDate: string;
  basicSalary: number;
  employmentType: string;
  geofenceEnabled?: boolean;
  webAttendanceEnabled?: boolean;
  biometricAttendanceEnabled?: boolean;
  gender?: "Male" | "Female" | "Others";
  ctc?: number;
  address?: {
    street?: string;
    addressLine2?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    country?: string;
  };
  permanentAddress?: {
    street?: string;
    addressLine2?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    country?: string;
  };
  permanentAddressSameAsCurrent?: boolean;
}

interface ICreateStaffPayload {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: UserRole;
  permissions?: string[];
  employee?: IEmployeePayload;
  accessibleDepartments?: string[];
  allDepartmentsAccess?: boolean;
  company?: string | null;
  branch?: string | null;
}

interface IAuthUser {
  _id: Types.ObjectId;
  role: UserRole;
  company?: Types.ObjectId;
  branch?: Types.ObjectId;
}

export class BranchAdminService {
  static async createStaff(payload: ICreateStaffPayload, loggedInUser: IAuthUser) {
    const allowed = new Set<UserRole>([
      USER_ROLES.ADMIN,
      USER_ROLES.BRANCH_ADMIN,
      USER_ROLES.JUNIOR_ADMIN,
      USER_ROLES.HR,
    ]);
    if (!allowed.has(loggedInUser.role)) {
      throw new Error("Permission denied");
    }

    const normalizedEmail = payload.email.toLowerCase().trim();

    const companyId =
      payload.company && Types.ObjectId.isValid(payload.company)
        ? new Types.ObjectId(payload.company)
        : loggedInUser.company;

    const branchId =
      payload.branch && Types.ObjectId.isValid(payload.branch)
        ? new Types.ObjectId(payload.branch)
        : loggedInUser.branch;

    if (!companyId) {
      throw new Error("Company is required");
    }

    if (loggedInUser.role !== "ADMIN" && !branchId) {
      throw new Error("Branch is required for this role");
    }

    const existingUser = await User.findOne({ email: normalizedEmail })
      .select("_id isDeleted employee")
      .lean()
      .exec();

    if (existingUser && !existingUser.isDeleted) {
      throw new Error("User with this email already exists");
    }

    if (existingUser && existingUser.isDeleted) {
      await User.findByIdAndDelete(existingUser._id).exec();
      if (existingUser.employee) {
        await Employee.findByIdAndDelete(existingUser.employee).exec();
      }
    }

    if (payload.role !== "EMPLOYEE") {
      const user = await User.create({
        name: payload.name,
        email: normalizedEmail,
        phone: payload.phone,
        password: payload.password,
        role: payload.role,
        permissions: (payload.permissions || []).filter(Boolean),
        company: companyId,
        branch: branchId,
        accessibleDepartments: (payload.accessibleDepartments || [])
          .filter((id) => Types.ObjectId.isValid(id))
          .map((id) => new Types.ObjectId(id)),
        allDepartmentsAccess: payload.allDepartmentsAccess ?? true,
      });

      return { user: user.toJSON() };
    }

    if (!payload.employee) {
      throw new Error("Employee profile is required when role is EMPLOYEE");
    }

    const createdUser = await User.create({
      name: payload.name,
      email: normalizedEmail,
      phone: payload.phone,
      password: payload.password,
      role: USER_ROLES.EMPLOYEE,
      permissions: [],
      company: companyId,
      ...(branchId ? { branch: branchId } : {}),
    });

    try {
      const joinDate = new Date(payload.employee.joiningDate);

      const employee = await this.createEmployee(
        {
          firstName: payload.employee.firstName,
          lastName: payload.employee.lastName,
          email: payload.employee.email.toLowerCase().trim(),
          phone: payload.employee.phone,
          department: new Types.ObjectId(payload.employee.department),
          designation: new Types.ObjectId(payload.employee.designation),
          dateOfJoining: joinDate,
          joiningDate: joinDate,
          geofenceEnabled: payload.employee.geofenceEnabled ?? false,
          webAttendanceEnabled: payload.employee.webAttendanceEnabled ?? true,
          biometricAttendanceEnabled: payload.employee.biometricAttendanceEnabled ?? true,
          employmentType: mapEmploymentType(payload.employee.employmentType),
          salary: {
            basic: payload.employee.basicSalary,
            hra: 0,
            conveyance: 0,
            medical: 0,
            special: 0,
            gross: payload.employee.basicSalary,
          },
          basicSalary: payload.employee.basicSalary,
          ...(payload.employee.gender ? { gender: payload.employee.gender } : {}),
          ...(payload.employee.ctc !== undefined ? { ctc: payload.employee.ctc } : {}),
          ...(payload.employee.address ? { address: payload.employee.address } : {}),
          ...(payload.employee.permanentAddressSameAsCurrent
            ? { permanentAddress: payload.employee.address, permanentAddressSameAsCurrent: true }
            : payload.employee.permanentAddress
              ? { permanentAddress: payload.employee.permanentAddress, permanentAddressSameAsCurrent: false }
              : {}),
          user: createdUser._id,
        },
        companyId,
        branchId
      );

      await User.findByIdAndUpdate(createdUser._id, {
        $set: { employee: employee._id },
      }).exec();

      return { user: createdUser.toJSON(), employee: employee.toJSON() };
    } catch (err) {
      await User.findByIdAndDelete(createdUser._id).exec();
      throw err;
    }
  }

  static async getBranchStats(branchId: string | Types.ObjectId, companyId: string | Types.ObjectId) {
    const [employeeCount, departmentCount, userCount] = await Promise.all([
      Employee.countDocuments({
        branch: new Types.ObjectId(branchId.toString()),
        company: new Types.ObjectId(companyId.toString()),
        isActive: true,
        isDeleted: false,
      }),
      Department.countDocuments({
        branch: new Types.ObjectId(branchId.toString()),
        company: new Types.ObjectId(companyId.toString()),
        isDeleted: false,
      }),
      User.countDocuments({
        branch: new Types.ObjectId(branchId.toString()),
        company: new Types.ObjectId(companyId.toString()),
        isActive: true,
        isDeleted: false,
      }),
    ]);

    return { employeeCount, departmentCount, userCount };
  }

  static async listBranchEmployees(
    branchId: string | Types.ObjectId,
    companyId: string | Types.ObjectId,
    filters: {
      department?: string;
      isActive?: boolean;
      search?: string;
      page?: number;
      limit?: number;
    } = {}
  ) {
    const {
      department,
      isActive = true,
      search,
      page = 1,
      limit = 20,
    } = filters;

    const query: Record<string, any> = {
      branch: new Types.ObjectId(branchId.toString()),
      company: new Types.ObjectId(companyId.toString()),
      isDeleted: false,
    };

    if (isActive !== undefined) query.isActive = isActive;
    if (department) query.department = new Types.ObjectId(department);

    if (search) {
      query.$or = [
        { firstName: new RegExp(search, "i") },
        { lastName: new RegExp(search, "i") },
        { employeeId: new RegExp(search, "i") },
        { email: new RegExp(search, "i") },
      ];
    }

    const skip = (page - 1) * limit;

    const [employees, total] = await Promise.all([
      Employee.find(query)
        .populate("department", "name")
        .populate("designation", "name")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      Employee.countDocuments(query),
    ]);

    return {
      employees,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  static async createEmployee(
    data: Partial<IEmployeeDocument>,
    companyId: string | Types.ObjectId,
    branchId?: string | Types.ObjectId | null
  ): Promise<IEmployeeDocument> {
    const year = new Date().getFullYear().toString().slice(-2);
    const prefix = `EMP${year}`;

    // Get highest existing ID (including deleted) to avoid duplicates
    const allIds = await Employee.find({
      company: new Types.ObjectId(companyId.toString()),
      employeeId: new RegExp(`^${prefix}`),
    })
      .select("employeeId")
      .lean()
      .exec();

    let nextNum = 1;
    if (allIds.length > 0) {
      const nums = allIds
        .map((e) => parseInt((e.employeeId || "").replace(prefix, ""), 10))
        .filter((n) => !isNaN(n));
      if (nums.length > 0) nextNum = Math.max(...nums) + 1;
    }

    const salary = data.salary;
    if (salary && !salary.gross) {
      salary.gross =
        (salary.basic || 0) +
        (salary.hra || 0) +
        (salary.conveyance || 0) +
        (salary.medical || 0) +
        (salary.special || 0);
    }

    // Retry loop — in case of duplicate key, try next number
    for (let attempt = 0; attempt < 10; attempt++) {
      const employeeId = `${prefix}${(nextNum + attempt).toString().padStart(4, "0")}`;
      try {
        const employee = new Employee({
          ...data,
          employeeId,
          company: new Types.ObjectId(companyId.toString()),
          ...(branchId
            ? { branch: new Types.ObjectId(branchId.toString()) }
            : {}),
          basicSalary: salary?.basic || data.basicSalary || 0,
          joiningDate: data.dateOfJoining || data.joiningDate || new Date(),
        });

        const saved = await employee.save();

        logger.info(
          {
            employeeId: saved._id.toString(),
            employeeCode: employeeId,
            ...(branchId ? { branch: branchId.toString() } : {}),
          },
          "Employee created by branch admin"
        );

        // ── Auto-assign existing leave types to new employee ──────────────
        try {
          const year = new Date().getFullYear();
          const empBranch = branchId ? new Types.ObjectId(branchId.toString()) : null;

          const leaveTypeFilter: Record<string, any> = {
            company: new Types.ObjectId(companyId.toString()),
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
            await EmployeeLeaveBalance.findOneAndUpdate(
              {
                employee: saved._id,
                leaveType: lt._id,
                year,
              },
              {
                $setOnInsert: {
                  employee: saved._id,
                  company: new Types.ObjectId(companyId.toString()),
                  branch: empBranch,
                  leaveType: lt._id,
                  year,
                  totalLeaves: lt.totalLeaves,
                  usedLeaves: 0,
                  remainingLeaves: lt.totalLeaves,
                },
              },
              { upsert: true }
            );
          }

          if (leaveTypes.length > 0) {
            logger.info(
              { employeeCode: employeeId, leaveTypesAssigned: leaveTypes.length },
              "Auto-assigned leave types to new employee (branch admin)"
            );
          }
        } catch (leaveErr: any) {
          logger.warn(
            { error: leaveErr.message, employeeCode: employeeId },
            "Failed to auto-assign leave types to new employee (branch admin)"
          );
        }

        return saved;
      } catch (err: any) {
        if (err?.code === 11000 && attempt < 9) {
          // Duplicate key — try next number
          continue;
        }
        throw err;
      }
    }

    throw new Error("Could not generate a unique employee ID after 10 attempts");
  }




  static async listBranchUsers(
    branchId: string | Types.ObjectId,
    companyId: string | Types.ObjectId
  ): Promise<IUserDocument[]> {
    const users = await User.find({
      branch: new Types.ObjectId(branchId.toString()),
      company: new Types.ObjectId(companyId.toString()),
      isActive: true,
      isDeleted: false,
    })
      .select("-password")
      .populate("employee", "firstName lastName employeeId")
      .lean<IUserDocument[]>()
      .exec();

    return users;
  }
}
