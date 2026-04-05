import { catchAsync } from "../../utils/catchAsync";
import { EmployeeService } from "./employee.service";
import sendResponse from "../../utils/sendResponse";
import httpStatus from "http-status";
import AppError from "../../errors/AppError";
import { HttpStatusCode } from "axios";
import { Types } from "mongoose";
import Employee from "./employee.model";

export class EmployeeController {
  static createEmployee = catchAsync(async (req, res) => {
    const payload = req.body;
    const loggedInUser = res.locals.user;

    if (loggedInUser.role !== "SUPER_ADMIN") {
      payload.company = loggedInUser.company;
    }

    if (loggedInUser.role === "JUNIOR_ADMIN") {
      payload.branch = loggedInUser.branch;
    }

    if (!payload.employeeId) {
      payload.employeeId = await EmployeeService.generateEmployeeId(payload.company);
    }

    const employee = await EmployeeService.createEmployee(payload, loggedInUser._id);

    sendResponse(res, {
      statusCode: httpStatus.CREATED,
      success: true,
      message: "Employee created successfully",
      data: employee,
    });
  });

  static getAllEmployees = catchAsync(async (req, res) => {
    const {
      page,
      limit,
      search,
      company,
      branch,
      department,
      employmentStatus,
      employmentType,
    } = req.query;
    const loggedInUser = res.locals.user;

    const filter: Record<string, any> = {};

    if (loggedInUser.role !== "SUPER_ADMIN") {
      filter.company = loggedInUser.company;
    } else if (company) {
      filter.company = company;
    }

    if (
      loggedInUser.role === "JUNIOR_ADMIN" ||
      loggedInUser.role === "BRANCH_ADMIN" ||
      (loggedInUser.role === "HR" && loggedInUser.branch)
    ) {
      filter.branch = loggedInUser.branch;
    } else if (loggedInUser.role === "ADMIN") {
      if (branch) {
        filter.branch = branch;
      } else {
        filter.branch = { $in: [null, undefined] };
      }
    } else if (branch) {
      filter.branch = branch;
    }

    // Role-based department restriction for sub-accounts
    if (!loggedInUser.allDepartmentsAccess && loggedInUser.accessibleDepartments?.length > 0) {
      const allowedDepts = loggedInUser.accessibleDepartments.map((id: any) => id.toString());
      if (department) {
        if (!allowedDepts.includes(department.toString())) {
          filter.department = { $in: [] };
        } else {
          filter.department = department;
        }
      } else {
        filter.department = { $in: loggedInUser.accessibleDepartments };
      }
    } else if (department) {
      filter.department = department;
    }

    if (employmentStatus) filter.employmentStatus = employmentStatus;
    if (employmentType) filter.employmentType = employmentType;

    if (search) {
      filter["$or"] = [
        { firstName: { $regex: search, $options: "i" } },
        { lastName: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
        { employeeId: { $regex: search, $options: "i" } },
        { phone: { $regex: search, $options: "i" } },
      ];
    }

    const result = await EmployeeService.getAllEmployees(filter, {
      page: Number(page) || 1,
      limit: Number(limit) || 10,
    });

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Employees fetched successfully",
      data: result,
    });
  });

  static getEmployeeById = catchAsync(async (req, res) => {
    const { id } = req.params;
    const employee = await EmployeeService.getEmployeeById(id as string);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Employee fetched successfully",
      data: employee,
    });
  });

  static getMyProfile = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;
    const employee = await EmployeeService.getEmployeeByUserId(loggedInUser._id);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Profile fetched successfully",
      data: employee,
    });
  });

  static updateMyProfile = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;
    const payload = req.body;
    const employee = await EmployeeService.updateEmployeeByUserId(loggedInUser._id, payload);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Profile updated successfully",
      data: employee,
    });
  });

  static updateEmployee = catchAsync(async (req, res) => {
    const { id } = req.params;
    const payload = req.body;
    const employee = await EmployeeService.updateEmployee(id as string, payload);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Employee updated successfully",
      data: employee,
    });
  });

  static deleteEmployee = catchAsync(async (req, res) => {
    const { id } = req.params;
    await EmployeeService.deleteEmployee(id as string);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Employee deleted successfully",
      data: null,
    });
  });

  static getEmployeeStats = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;
    const companyId = loggedInUser.role === "SUPER_ADMIN" ? req.query.company : loggedInUser.company;

    const stats = await EmployeeService.getEmployeeStats(companyId as string);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Employee stats fetched successfully",
      data: stats,
    });
  });

  static countEmployees = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;
    const filter: Record<string, any> = {};

    if (loggedInUser.role !== "SUPER_ADMIN") {
      filter.company = loggedInUser.company;
    }

    const count = await EmployeeService.countEmployees(filter);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Employee count fetched successfully",
      data: { count },
    });
  });

  static toggleEmployeeStatus = catchAsync(async (req, res) => {
    const { id } = req.params;
    const { isActive } = req.body;
    const employee = await EmployeeService.toggleEmployeeStatus(id as string, isActive);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Employee status updated successfully",
      data: employee,
    });
  });

  static getEmployeesDropdown = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;
    const companyId = loggedInUser.role === "SUPER_ADMIN" ? req.query.company : loggedInUser.company;
    const { department, branch } = req.query;

    const result = await EmployeeService.getEmployeesDropdown(
      companyId as string,
      department as string,
      branch as string
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Employees fetched successfully",
      data: result,
    });
  });

  static generateEmployeeId = catchAsync(async (req, res) => {
    const companyId = req.query.company || res.locals.user.company;
    const employeeId = await EmployeeService.generateEmployeeId(companyId as string);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Employee ID generated successfully",
      data: { employeeId },
    });
  });
}
