import { catchAsync } from "../../utils/catchAsync";
import { SalaryStructureService } from "./salaryStructure.service";
import sendResponse from "../../utils/sendResponse";
import httpStatus from "http-status";
import AppError from "../../errors/AppError";
import { HttpStatusCode } from "axios";
import Tenant from "../tenant/tenant.model";

export class SalaryStructureController {
  /* =============================
          CREATE
     ============================= */
  static create = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;
    let companyId =
      loggedInUser.role === "SUPER_ADMIN"
        ? req.body.company
        : loggedInUser.company;

    if (!companyId && loggedInUser.role === "SUPER_ADMIN") {
      const firstTenant = await Tenant.findOne().lean();
      if (firstTenant) {
        companyId = firstTenant._id;
      }
    }

    if (!companyId) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Company is required"
      );
    }

    const structure = await SalaryStructureService.create(
      req.body,
      companyId,
      loggedInUser._id
    );

    sendResponse(res, {
      statusCode: httpStatus.CREATED,
      success: true,
      message: "Salary structure created successfully",
      data: structure,
    });
  });

  /* =============================
          GET ALL
     ============================= */
  static getAll = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;
    let companyId =
      loggedInUser.role === "SUPER_ADMIN"
        ? req.query.company
        : loggedInUser.company;

    if (!companyId && loggedInUser.role === "SUPER_ADMIN") {
      const firstTenant = await Tenant.findOne().lean();
      if (firstTenant) {
        companyId = firstTenant._id;
      }
    }

    if (!companyId) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Company is required"
      );
    }

    const structures = await SalaryStructureService.getAll(companyId as any, {
      isActive: req.query.isActive !== undefined
        ? req.query.isActive === "true"
        : undefined,
    });

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Salary structures fetched successfully",
      data: structures,
    });
  });

  /* =============================
          GET BY ID
     ============================= */
  static getById = catchAsync(async (req, res) => {
    const id = req.params.id as string;
    const loggedInUser = res.locals.user;

    const structure = await SalaryStructureService.getById(id);

    // Tenant isolation
    if (
      loggedInUser.role !== "SUPER_ADMIN" &&
      (structure as any).company?.toString() !== loggedInUser.company?.toString()
    ) {
      throw new AppError(HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Salary structure fetched successfully",
      data: structure,
    });
  });

  /* =============================
          UPDATE
     ============================= */
  static update = catchAsync(async (req, res) => {
    const id = req.params.id as string;
    const loggedInUser = res.locals.user;
    let companyId =
      loggedInUser.role === "SUPER_ADMIN"
        ? req.body.company || loggedInUser.company
        : loggedInUser.company;

    if (!companyId && loggedInUser.role === "SUPER_ADMIN") {
      const firstTenant = await Tenant.findOne().lean();
      if (firstTenant) {
        companyId = firstTenant._id;
      }
    }

    const structure = await SalaryStructureService.update(
      id,
      req.body,
      companyId
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Salary structure updated successfully",
      data: structure,
    });
  });

  /* =============================
          DELETE
     ============================= */
  static delete = catchAsync(async (req, res) => {
    const id = req.params.id as string;

    const result = await SalaryStructureService.delete(id);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Salary structure deleted successfully",
      data: result,
    });
  });
}
