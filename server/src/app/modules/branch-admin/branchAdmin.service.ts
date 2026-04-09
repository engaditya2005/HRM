import mongoose from "mongoose";
import { HttpStatusCode } from "axios";
import AppError from "../../errors/AppError";
import User, { IUser } from "../user/user.model";
import Employee from "../employee/employee.model";
import { EmployeeService } from "../employee/employee.service";

type CreateStaffRole = "HR" | "JUNIOR_ADMIN" | "EMPLOYEE" | "ADMIN" | "MANAGER";

interface IEmployeePayload {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  joiningDate: string;
  basicSalary: number;
  employmentType: "Full-Time" | "Part-Time" | "Contract" | "Intern" | "Probation";
  geofenceEnabled?: boolean;
}

interface ICreateStaffPayload {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: CreateStaffRole;
  permissions?: string[];
  employee?: IEmployeePayload;
  accessibleDepartments?: string[];
  allDepartmentsAccess?: boolean;
}

interface IAuthUser {
  _id: mongoose.Types.ObjectId;
  role: string;
  company?: mongoose.Types.ObjectId;
  branch?: mongoose.Types.ObjectId;
}

const sanitizeUser = (user: IUser) => {
  const userObj = user.toObject();
  delete (userObj as Record<string, unknown>).password;
  return userObj;
};

const toObjectId = (value: string, fieldName: string) => {
  if (!mongoose.Types.ObjectId.isValid(value)) {
    throw new AppError(
      HttpStatusCode.BadRequest,
      "Request Failed",
      `Invalid ${fieldName} id`
    );
  }
  return new mongoose.Types.ObjectId(value);
};

export class BranchAdminService {
  static async createStaff(payload: ICreateStaffPayload, loggedInUser: IAuthUser) {
    if (
      loggedInUser.role !== "BRANCH_ADMIN" &&
      loggedInUser.role !== "JUNIOR_ADMIN" &&
      loggedInUser.role !== "HR" &&
      loggedInUser.role !== "ADMIN"
    ) {
      throw new AppError(
        HttpStatusCode.Forbidden,
        "Permission Denied",
        "Only ADMIN/BRANCH_ADMIN/JUNIOR_ADMIN/HR can create staff"
      );
    }

    if (!loggedInUser.company) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Logged in admin must belong to a company"
      );
    }

    if (loggedInUser.role !== "ADMIN" && !loggedInUser.branch) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Staff creation requires a branch for this role"
      );
    }

    const normalizedEmail = payload.email.toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail })
      .select("_id isDeleted employee")
      .lean();

    if (existingUser) {
      if (!existingUser.isDeleted) {
        throw new AppError(
          HttpStatusCode.BadRequest,
          "Request Failed",
          "User with this email already exists!"
        );
      }

      // Cleanup stale soft-deleted account so same email can be reused.
      await User.findByIdAndDelete(existingUser._id);
      if (existingUser.employee) {
        await Employee.findByIdAndDelete(existingUser.employee);
      }
    }

    if (payload.role !== "EMPLOYEE") {
      const sanitizedPermissions = (payload.permissions || []).filter(Boolean);

      const user = await User.create({
        name: payload.name,
        email: normalizedEmail,
        phone: payload.phone,
        password: payload.password,
        role: payload.role,
        permissions: sanitizedPermissions,
        company: (payload as any).company || loggedInUser.company,
        branch: (payload as any).branch || loggedInUser.branch,
        accessibleDepartments: (payload as any).accessibleDepartments || [],
        allDepartmentsAccess: (payload as any).allDepartmentsAccess ?? true,
      });

      return {
        user: sanitizeUser(user),
      };
    }

    if (!payload.employee) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Employee profile is required when role is EMPLOYEE"
      );
    }

    const existingEmployeeEmail = await Employee.findOne({
      email: payload.employee.email.toLowerCase(),
      isDeleted: false,
      branch: loggedInUser.branch,
    })
      .select("_id")
      .lean();

    if (existingEmployeeEmail) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Employee with this email already exists in this branch!"
      );
    }

    // Step 1: Create the User first
    const createdUser = await User.create({
      name: payload.name,
      email: normalizedEmail,
      phone: payload.phone,
      password: payload.password,
      role: "EMPLOYEE",
      permissions: [],
      company: loggedInUser.company,
      branch: loggedInUser.branch,
    });

    let createdEmployee;
    try {
      // Step 2: Create the Employee record linked to the User.
      // EmployeeService handles safe employeeId generation and duplicate retries.
      createdEmployee = await EmployeeService.createEmployee(
        {
          firstName: payload.employee.firstName,
          lastName: payload.employee.lastName,
          email: payload.employee.email.toLowerCase(),
          phone: payload.employee.phone,
          gender: "Other",
          department: toObjectId(payload.employee.department, "department"),
          designation: toObjectId(payload.employee.designation, "designation"),
          joiningDate: new Date(payload.employee.joiningDate),
          basicSalary: payload.employee.basicSalary,
          employmentType: payload.employee.employmentType,
          geofenceEnabled: payload.employee.geofenceEnabled,
          company: loggedInUser.company,
          branch: loggedInUser.branch,
          user: createdUser._id,
        },
        loggedInUser._id
      );

      // Step 3: Link the Employee back to the User
      createdUser.employee = createdEmployee._id as mongoose.Types.ObjectId;
      await createdUser.save();

    } catch (error) {
      // Manual rollback: if employee creation or linking fails, delete the created user
      await User.findByIdAndDelete(createdUser._id);
      throw error;
    }

    return {
      user: sanitizeUser(createdUser),
      employee: createdEmployee.toObject(),
    };
  }
}
