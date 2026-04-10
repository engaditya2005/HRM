import { catchAsync } from "../../utils/catchAsync";
import { DepartmentService } from "./department.service";
import sendResponse from "../../utils/sendResponse";
import httpStatus from "http-status";
import AppError from "../../errors/AppError";
import { HttpStatusCode } from "axios";

export class DepartmentController {
  private static getUserBranchId(loggedInUser: any): string | undefined {
    if (!loggedInUser?.branch) return undefined;
    if (typeof loggedInUser.branch === "string") return loggedInUser.branch;
    if (loggedInUser.branch?._id) return loggedInUser.branch._id.toString();
    return loggedInUser.branch.toString?.();
  }

  private static getRequiredBranchId(loggedInUser: any): string {
    const branchId = DepartmentController.getUserBranchId(loggedInUser);
    if (!branchId) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Branch is not assigned to this user"
      );
    }
    return branchId;
  }

  private static getEntityBranchId(entity: any): string | undefined {
    if (!entity?.branch) return undefined;
    if (typeof entity.branch === "string") return entity.branch;
    if (entity.branch?._id) return entity.branch._id.toString();
    return entity.branch.toString?.();
  }

  private static ensureDepartmentScopeAccess(loggedInUser: any, department: any) {
    if (loggedInUser.role === "SUPER_ADMIN") return;

    if (department.company?._id?.toString() !== loggedInUser.company?.toString()) {
      throw new AppError(
        HttpStatusCode.Forbidden,
        "Forbidden",
        "You cannot access this department"
      );
    }

    if (loggedInUser.role !== "ADMIN") {
      const userBranchId = DepartmentController.getRequiredBranchId(loggedInUser);
      const departmentBranchId = DepartmentController.getEntityBranchId(department);

      if (departmentBranchId !== userBranchId) {
        throw new AppError(
          HttpStatusCode.Forbidden,
          "Forbidden",
          "You cannot access this department"
        );
      }
    }
  }

  /* =============================
          CREATE DEPARTMENT
     ============================= */
  static createDepartment = catchAsync(async (req, res) => {
    const payload = req.body;
    const loggedInUser = res.locals.user;

    if (loggedInUser.role !== "SUPER_ADMIN") {
      payload.company = loggedInUser.company;

      if (loggedInUser.role === "ADMIN") {
        payload.branch = null;
      } else {
        payload.branch = DepartmentController.getRequiredBranchId(loggedInUser);
      }
    }

    const department = await DepartmentService.createDepartment(
      payload,
      loggedInUser._id
    );

    sendResponse(res, {
      statusCode: httpStatus.CREATED,
      success: true,
      message: "Department created successfully",
      data: department,
    });
  });

  /* =============================
          GET ALL DEPARTMENTS
     ============================= */
  static getAllDepartments = catchAsync(async (req, res) => {
    const { page, limit, search, company } = req.query;
    const loggedInUser = res.locals.user;

    const filter: Record<string, any> = {};

    if (loggedInUser.role !== "SUPER_ADMIN") {
      filter.company = loggedInUser.company;

      if (loggedInUser.role === "ADMIN") {
        filter.branch = null;
      } else {
        filter.branch = DepartmentController.getRequiredBranchId(loggedInUser);
      }
    } else if (company) {
      filter.company = company;
    }

    if (search) {
      filter["$or"] = [
        { name: { $regex: search, $options: "i" } },
        { code: { $regex: search, $options: "i" } },
      ];
    }

    console.log("GET ALL DEPTS - User Role:", loggedInUser.role, "Branch:", loggedInUser.branch);
    console.log("GET ALL DEPTS - Final Filter:", filter);

    const result = await DepartmentService.getAllDepartments(filter, {
      page: Number(page) || 1,
      limit: Number(limit) || 10,
    });

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Departments fetched successfully",
      data: result,
    });
  });

  /* =============================
          GET DEPARTMENT BY ID
     ============================= */
  static getDepartmentById = catchAsync(async (req, res) => {
    const id = req.params.id as string;
    const loggedInUser = res.locals.user;

    const department = await DepartmentService.getDepartmentById(id as string);

    DepartmentController.ensureDepartmentScopeAccess(loggedInUser, department);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Department fetched successfully",
      data: department,
    });
  });

  /* =============================
          UPDATE DEPARTMENT
     ============================= */
  static updateDepartment = catchAsync(async (req, res) => {
    const id = req.params.id as string;
    const payload = req.body;
    const loggedInUser = res.locals.user;

    const existingDept = await DepartmentService.getDepartmentById(id as string);

    DepartmentController.ensureDepartmentScopeAccess(loggedInUser, existingDept);

    const department = await DepartmentService.updateDepartment(id as string, payload);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Department updated successfully",
      data: department,
    });
  });

  /* =============================
          DELETE DEPARTMENT
     ============================= */
  static deleteDepartment = catchAsync(async (req, res) => {
    const id = req.params.id as string;
    const loggedInUser = res.locals.user;

    const existingDept = await DepartmentService.getDepartmentById(id as string);

    DepartmentController.ensureDepartmentScopeAccess(loggedInUser, existingDept);

    await DepartmentService.deleteDepartment(id as string);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Department deleted successfully",
      data: null,
    });
  });

  /* =============================
          GET DEPARTMENTS DROPDOWN
     ============================= */
  static getDepartmentsDropdown = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;
    const companyId = req.query.company || loggedInUser.company;

    if (
      loggedInUser.role !== "SUPER_ADMIN" &&
      companyId?.toString() !== loggedInUser.company?.toString()
    ) {
      throw new AppError(
        HttpStatusCode.Forbidden,
        "Forbidden",
        "Access denied"
      );
    }

    const filter: Record<string, any> = { company: companyId };
    
    if (loggedInUser.role === "ADMIN") {
      filter.branch = null;
    } else if (loggedInUser.role !== "SUPER_ADMIN") {
      filter.branch = DepartmentController.getRequiredBranchId(loggedInUser);
    } else if (req.query.branch) {
      filter.branch = req.query.branch;
    }

    const departments = await DepartmentService.getDepartmentsDropdown(filter);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Departments fetched successfully",
      data: departments,
    });
  });

  /* =============================
          COUNT DEPARTMENTS
     ============================= */
  static countDepartments = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;

    const filter: Record<string, any> = {};

    if (loggedInUser.role !== "SUPER_ADMIN") {
      filter.company = loggedInUser.company;

      if (loggedInUser.role === "ADMIN") {
        filter.branch = null;
      } else {
        filter.branch = DepartmentController.getRequiredBranchId(loggedInUser);
      }
    }

    const total = await DepartmentService.countDepartments(filter);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Departments count fetched successfully",
      data: { total },
    });
  });
}

