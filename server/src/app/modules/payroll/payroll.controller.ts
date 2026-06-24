import { catchAsync } from "../../utils/catchAsync";
import { PayrollService } from "./payroll.service";
import sendResponse from "../../utils/sendResponse";
import httpStatus from "http-status";
import AppError from "../../errors/AppError";
import { HttpStatusCode } from "axios";
import Employee from "../employee/employee.model";
import { generatePayslipPDF } from "./payslip.generator";
import { MonthClosingService } from "../monthClosing/monthClosing.service";
import { Types } from "mongoose";
import Payroll from "./payroll.model";

export class PayrollController {
  /* =============================
          GENERATE PAYROLL
     ============================= */
  static generatePayroll = catchAsync(async (req, res) => {
    const { employee, month, year, salaryStructureId } = req.body;
    const loggedInUser = res.locals.user;

    const emp = await Employee.findById(employee);
    if (!emp) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Employee not found!"
      );
    }

    if (!emp.isOfferAccepted) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Payroll cannot be generated for an employee whose offer is not accepted and approved."
      );
    }

    // Tenant isolation
    if (
      loggedInUser.role !== "SUPER_ADMIN" &&
      emp.company.toString() !== loggedInUser.company?.toString()
    ) {
      throw new AppError(
        HttpStatusCode.Forbidden,
        "Forbidden",
        "Access denied"
      );
    }

    // Month closing check
    const isLocked = await MonthClosingService.isLocked(
      new Types.ObjectId(emp.company.toString()),
      Number(month),
      Number(year)
    );
    if (isLocked) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        `Cannot generate payroll because the month of ${month}/${year} is closed/locked.`
      );
    }

    const payroll = await PayrollService.generatePayroll(
      employee,
      month,
      year,
      loggedInUser._id,
      salaryStructureId
    );

    sendResponse(res, {
      statusCode: httpStatus.CREATED,
      success: true,
      message: "Payroll generated successfully",
      data: payroll,
    });
  });

  /* =============================
          BULK GENERATE PAYROLL
     ============================= */
  static bulkGeneratePayroll = catchAsync(async (req, res) => {
    const { month, year, salaryStructureId, employeeIds } = req.body;
    const loggedInUser = res.locals.user;

    const companyId =
      loggedInUser.role === "SUPER_ADMIN"
        ? req.body.company
        : loggedInUser.company;

    if (!companyId) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Company is required"
      );
    }

    // Month closing check
    const isLocked = await MonthClosingService.isLocked(
      new Types.ObjectId(companyId.toString()),
      Number(month),
      Number(year)
    );
    if (isLocked) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        `Cannot bulk generate payroll because the month of ${month}/${year} is closed/locked.`
      );
    }

    const result = await PayrollService.bulkGeneratePayroll(
      companyId,
      month,
      year,
      loggedInUser._id,
      loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)
        ? loggedInUser.branch
        : undefined,
      salaryStructureId,
      employeeIds
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Bulk payroll generation completed",
      data: result,
    });
  });

  /* =============================
          GET ALL PAYROLLS
     ============================= */
  static getAllPayrolls = catchAsync(async (req, res) => {
    const { page, limit, month, year, paymentStatus, employee } = req.query;
    const loggedInUser = res.locals.user;

    const filter: Record<string, any> = {};

    // Tenant isolation
    if (loggedInUser.role !== "SUPER_ADMIN") {
      filter.company = loggedInUser.company;
    }

    if (
      loggedInUser.role === "JUNIOR_ADMIN" ||
      loggedInUser.role === "BRANCH_ADMIN" ||
      (loggedInUser.role === "HR" && loggedInUser.branch)
    ) {
      filter.branch = loggedInUser.branch;
    }

    // Role-based department restriction for sub-accounts
    if (!loggedInUser.allDepartmentsAccess && loggedInUser.accessibleDepartments?.length > 0) {
      const deptEmployees = await Employee.find({
        company: loggedInUser.company,
        department: { $in: loggedInUser.accessibleDepartments },
        isDeleted: false,
      })
        .select("_id")
        .lean();

      const empIds = deptEmployees.map((e) => e._id);
      if (employee) {
        if (!empIds.map((id) => id.toString()).includes(employee.toString())) {
          filter.employee = { $in: [] };
        } else {
          filter.employee = employee;
        }
      } else {
        filter.employee = { $in: empIds };
      }
    } else if (employee) {
      filter.employee = employee;
    }

    if (month) filter.month = Number(month);
    if (year) filter.year = Number(year);
    if (paymentStatus) filter.paymentStatus = paymentStatus;

    const result = await PayrollService.getAllPayrolls(filter, {
      page: Number(page) || 1,
      limit: Number(limit) || 10,
    });

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Payrolls fetched successfully",
      data: result,
    });
  });

  /* =============================
          GET PAYROLL BY ID
     ============================= */
  static getPayrollById = catchAsync(async (req, res) => {
    const { id } = req.params;
    const loggedInUser = res.locals.user;

    const payroll = await PayrollService.getPayrollById(id as any);

    // Tenant isolation
    if (
      loggedInUser.role !== "SUPER_ADMIN" &&
      payroll.company?._id?.toString() !== loggedInUser.company?.toString()
    ) {
      throw new AppError(
        HttpStatusCode.Forbidden,
        "Forbidden",
        "Access denied"
      );
    }

    if (
      (loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)) &&
      payroll.branch?.toString() !== loggedInUser.branch?.toString()
    ) {
      throw new AppError(
        HttpStatusCode.Forbidden,
        "Forbidden",
        "You can only access payrolls from your branch"
      );
    }

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Payroll fetched successfully",
      data: payroll,
    });
  });

  /* =============================
          UPDATE PAYROLL
     ============================= */
  static updatePayroll = catchAsync(async (req, res) => {
    const { id } = req.params;
    const payload = req.body;
    const loggedInUser = res.locals.user;

    const existingPayroll = await PayrollService.getPayrollById(id as any);

    // Tenant isolation
    if (
      loggedInUser.role !== "SUPER_ADMIN" &&
      existingPayroll.company?._id?.toString() !== loggedInUser.company?.toString()
    ) {
      throw new AppError(
        HttpStatusCode.Forbidden,
        "Forbidden",
        "Access denied"
      );
    }

    // Month closing check
    const isLocked = await MonthClosingService.isLocked(
      new Types.ObjectId(existingPayroll.company?._id?.toString() || existingPayroll.company?.toString()),
      existingPayroll.month,
      existingPayroll.year
    );
    if (isLocked) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        `Cannot update payroll because the month of ${existingPayroll.month}/${existingPayroll.year} is closed/locked.`
      );
    }

    if (existingPayroll.paymentStatus === "Paid") {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Cannot update paid payroll!"
      );
    }

    const payroll = await PayrollService.updatePayroll(id as any, payload);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Payroll updated successfully",
      data: payroll,
    });
  });

  /* =============================
          APPROVE PAYROLL
     ============================= */
  static approvePayroll = catchAsync(async (req, res) => {
    const { id } = req.params;
    const loggedInUser = res.locals.user;

    const existingPayroll = await PayrollService.getPayrollById(id as any);

    // Month closing check
    const isLocked = await MonthClosingService.isLocked(
      new Types.ObjectId(existingPayroll.company?._id?.toString() || existingPayroll.company?.toString()),
      existingPayroll.month,
      existingPayroll.year
    );
    if (isLocked) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        `Cannot approve payroll because the month of ${existingPayroll.month}/${existingPayroll.year} is closed/locked.`
      );
    }

    const payroll = await PayrollService.approvePayroll(id as any, loggedInUser._id);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Payroll approved successfully",
      data: payroll,
    });
  });

  /* =============================
          MARK AS PAID
     ============================= */
  static markAsPaid = catchAsync(async (req, res) => {
    const { id } = req.params;
    const { paymentMethod, transactionId } = req.body;

    const existingPayroll = await PayrollService.getPayrollById(id as any);

    // Month closing check
    const isLocked = await MonthClosingService.isLocked(
      new Types.ObjectId(existingPayroll.company?._id?.toString() || existingPayroll.company?.toString()),
      existingPayroll.month,
      existingPayroll.year
    );
    if (isLocked) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        `Cannot mark payroll as paid because the month of ${existingPayroll.month}/${existingPayroll.year} is closed/locked.`
      );
    }

    const payroll = await PayrollService.markAsPaid(id as any, {
      paymentMethod,
      transactionId,
    });

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Payroll marked as paid successfully",
      data: payroll,
    });
  });

  /* =============================
          GET MY PAYSLIPS
     ============================= */
  static getMyPayslips = catchAsync(async (req, res) => {
    const { year } = req.query;
    const loggedInUser = res.locals.user;

    const employee = await Employee.findOne({ user: loggedInUser._id });
    if (!employee) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Employee profile not found!"
      );
    }

    const payslips = await PayrollService.getEmployeePayslips(
      employee._id,
      year ? Number(year) : undefined
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Payslips fetched successfully",
      data: payslips,
    });
  });

  /* =============================
          GET PAYROLL SUMMARY
     ============================= */
  static getPayrollSummary = catchAsync(async (req, res) => {
    const { month, year } = req.query;
    const loggedInUser = res.locals.user;

    const companyId =
      loggedInUser.role === "SUPER_ADMIN"
        ? req.query.company
        : loggedInUser.company;

    if (!companyId) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Company is required"
      );
    }

    const currentDate = new Date();
    const monthNum = month ? Number(month) : currentDate.getMonth() + 1;
    const yearNum = year ? Number(year) : currentDate.getFullYear();

    const summary = await PayrollService.getPayrollSummary(
      companyId as any,
      monthNum,
      yearNum,
      loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)
        ? loggedInUser.branch
        : undefined
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Payroll summary fetched successfully",
      data: summary,
    });
  });

  /* =============================
          DOWNLOAD PAYSLIP (PDF)
     ============================= */
  static downloadPayslip = catchAsync(async (req, res) => {
    const { id } = req.params;
    const loggedInUser = res.locals.user;

    const payroll = await PayrollService.getPayrollById(id as any);

    // Tenant isolation — employees can only download their own payslip
    if (loggedInUser.role === "EMPLOYEE") {
      const employee = await Employee.findOne({ user: loggedInUser._id });
      if (!employee || payroll.employee?._id?.toString() !== employee._id.toString()) {
        throw new AppError(HttpStatusCode.Forbidden, "Forbidden", "Access denied");
      }
    } else if (loggedInUser.role !== "SUPER_ADMIN") {
      if (payroll.company?._id?.toString() !== loggedInUser.company?.toString()) {
        throw new AppError(HttpStatusCode.Forbidden, "Forbidden", "Access denied");
      }
    }

    generatePayslipPDF(payroll, res);
  });

  /* =============================
          DELETE PAYROLL
     ============================= */
  static deletePayroll = catchAsync(async (req, res) => {
    const { id } = req.params;
    const loggedInUser = res.locals.user;

    const companyId =
      loggedInUser.role === "SUPER_ADMIN"
        ? req.body.company
        : loggedInUser.company;

    if (!companyId) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Company context is required"
      );
    }

    const existingPayroll = await PayrollService.getPayrollById(id as any);

    // Month closing check
    const isLocked = await MonthClosingService.isLocked(
      new Types.ObjectId(existingPayroll.company?._id?.toString() || existingPayroll.company?.toString()),
      existingPayroll.month,
      existingPayroll.year
    );
    if (isLocked) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        `Cannot delete payroll because the month of ${existingPayroll.month}/${existingPayroll.year} is closed/locked.`
      );
    }

    const result = await PayrollService.deletePayroll(id as string, companyId as any);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Payroll deleted successfully",
      data: result,
    });
  });

  /* =============================
          EXPORT PAYROLL TO CSV
     ============================= */
  static exportPayrollToCSV = catchAsync(async (req, res) => {
    const { month, year, paymentStatus, employee, bank } = req.query;
    const loggedInUser = res.locals.user;

    const filter: Record<string, any> = {};

    // Tenant isolation
    if (loggedInUser.role !== "SUPER_ADMIN") {
      filter.company = loggedInUser.company;
    }

    if (
      loggedInUser.role === "JUNIOR_ADMIN" ||
      loggedInUser.role === "BRANCH_ADMIN" ||
      (loggedInUser.role === "HR" && loggedInUser.branch)
    ) {
      filter.branch = loggedInUser.branch;
    }

    // Role-based department restriction for sub-accounts
    if (!loggedInUser.allDepartmentsAccess && loggedInUser.accessibleDepartments?.length > 0) {
      const deptEmployees = await Employee.find({
        company: loggedInUser.company,
        department: { $in: loggedInUser.accessibleDepartments },
        isDeleted: false,
      })
        .select("_id")
        .lean();

      const empIds = deptEmployees.map((e) => e._id);
      if (employee) {
        if (!empIds.map((id) => id.toString()).includes(employee.toString())) {
          filter.employee = { $in: [] };
        } else {
          filter.employee = employee;
        }
      } else {
        filter.employee = { $in: empIds };
      }
    } else if (employee) {
      filter.employee = employee;
    }

    if (month) filter.month = Number(month);
    if (year) filter.year = Number(year);
    if (paymentStatus) filter.paymentStatus = paymentStatus;

    const csvData = await PayrollService.exportPayrollsToCSV(filter, bank as string);

    const bankSuffix = bank ? `_${bank}` : "";
    const filename = `Payroll_Report${bankSuffix}_${month || "All"}_${year || "All"}.csv`;
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename=${filename}`);
    res.status(HttpStatusCode.Ok).send(csvData);
  });

  /* =============================
          EXPORT PF ECR REPORT
     ============================= */
  static exportPfEcrReport = catchAsync(async (req, res) => {
    const { month, year } = req.query;
    const loggedInUser = res.locals.user;

    const filter: Record<string, any> = {
      month: Number(month),
      year: Number(year),
    };

    // Tenant isolation
    if (loggedInUser.role !== "SUPER_ADMIN") {
      filter.company = loggedInUser.company;
    }

    if (
      loggedInUser.role === "JUNIOR_ADMIN" ||
      loggedInUser.role === "BRANCH_ADMIN" ||
      (loggedInUser.role === "HR" && loggedInUser.branch)
    ) {
      filter.branch = loggedInUser.branch;
    }

    const txtData = await PayrollService.exportPfEcrReport(filter);

    const filename = `PF_ECR_Report_${month}_${year}.txt`;
    res.setHeader("Content-Type", "text/plain");
    res.setHeader("Content-Disposition", `attachment; filename=${filename}`);
    res.status(HttpStatusCode.Ok).send(txtData);
  });

  /* =============================
          EXPORT ESIC REPORT
     ============================= */
  static exportEsicReport = catchAsync(async (req, res) => {
    const { month, year } = req.query;
    const loggedInUser = res.locals.user;

    const filter: Record<string, any> = {
      month: Number(month),
      year: Number(year),
    };

    // Tenant isolation
    if (loggedInUser.role !== "SUPER_ADMIN") {
      filter.company = loggedInUser.company;
    }

    if (
      loggedInUser.role === "JUNIOR_ADMIN" ||
      loggedInUser.role === "BRANCH_ADMIN" ||
      (loggedInUser.role === "HR" && loggedInUser.branch)
    ) {
      filter.branch = loggedInUser.branch;
    }

    const csvData = await PayrollService.exportEsicReport(filter);

    const filename = `ESIC_Report_${month}_${year}.csv`;
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename=${filename}`);
    res.status(HttpStatusCode.Ok).send(csvData);
  });

  /* =============================
        GET COMPLIANCE STATUS
     ============================= */
  static getComplianceStatus = catchAsync(async (req, res) => {
    const { month, year } = req.query;
    const loggedInUser = res.locals.user;

    const companyId = loggedInUser.role === "SUPER_ADMIN" 
      ? (req.headers["x-company-id"] as string) 
      : loggedInUser.company;

    if (!companyId) {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "Company context is required");
    }

    const result = await PayrollService.getComplianceStatus(
      companyId as any,
      Number(month),
      Number(year)
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Compliance status fetched successfully",
      data: result,
    });
  });

  /* =============================
        MARK COMPLIANCE FILED
     ============================= */
  static markComplianceFiled = catchAsync(async (req, res) => {
    const { month, year, type, status } = req.body;
    const loggedInUser = res.locals.user;

    const companyId = loggedInUser.role === "SUPER_ADMIN" 
      ? (req.headers["x-company-id"] as string || req.body.company) 
      : loggedInUser.company;

    if (!companyId) {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "Company context is required");
    }

    const result = await PayrollService.markComplianceFiled(
      companyId as any,
      Number(month),
      Number(year),
      type,
      status,
      loggedInUser._id
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: `${type} status updated successfully`,
      data: result,
    });
  });

  /* =============================
        GET COMPLIANCE ALERTS
     ============================= */
  static getComplianceAlerts = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;

    const companyId = loggedInUser.role === "SUPER_ADMIN" 
      ? (req.headers["x-company-id"] as string) 
      : loggedInUser.company;

    if (!companyId) {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "Company context is required");
    }

    const result = await PayrollService.getComplianceAlerts(
      companyId as any,
      loggedInUser.branch as any
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Compliance alerts fetched successfully",
      data: result,
    });
  });

  /* =============================
          BULK APPROVE PAYROLLS
     ============================= */
  static bulkApprovePayrolls = catchAsync(async (req, res) => {
    const { ids } = req.body;
    const loggedInUser = res.locals.user;

    if (!Array.isArray(ids) || ids.length === 0) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "List of payroll IDs is required"
      );
    }

    const objectIds = ids.map(id => new Types.ObjectId(id.toString()));
    const payrolls = await Payroll.find({ _id: { $in: objectIds } });
    if (payrolls.length === 0) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "No payrolls found for the provided IDs"
      );
    }

    const companyId =
      loggedInUser.role === "SUPER_ADMIN"
        ? (req.headers["x-company-id"] || req.body.company || req.query.company)
        : loggedInUser.company;

    if (!companyId) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Company context is required"
      );
    }
    const finalCompanyId = new Types.ObjectId((companyId?._id || companyId).toString());

    if (loggedInUser.role !== "SUPER_ADMIN") {
      const isAuthorized = payrolls.every(
        (p) => p.company?.toString() === finalCompanyId.toString()
      );
      if (!isAuthorized) {
        throw new AppError(
          HttpStatusCode.Forbidden,
          "Forbidden",
          "Access denied"
        );
      }
    }

    const uniquePeriods = Array.from(new Set(payrolls.map(p => `${p.month}-${p.year}`)));
    for (const period of uniquePeriods) {
      const [m, y] = period.split('-').map(Number);
      const isLocked = await MonthClosingService.isLocked(
        finalCompanyId,
        m,
        y
      );
      if (isLocked) {
        throw new AppError(
          HttpStatusCode.BadRequest,
          "Request Failed",
          `Cannot approve payrolls because the month of ${m}/${y} is closed/locked.`
        );
      }
    }

    const result = await PayrollService.bulkApprovePayrolls(ids, loggedInUser._id, finalCompanyId);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Payrolls approved successfully",
      data: result,
    });
  });

  /* =============================
          BULK DELETE PAYROLLS
     ============================= */
  static bulkDeletePayrolls = catchAsync(async (req, res) => {
    const { ids } = req.body;
    const loggedInUser = res.locals.user;

    if (!Array.isArray(ids) || ids.length === 0) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "List of payroll IDs is required"
      );
    }

    const objectIds = ids.map(id => new Types.ObjectId(id.toString()));
    const payrolls = await Payroll.find({ _id: { $in: objectIds } });
    if (payrolls.length === 0) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "No payrolls found for the provided IDs"
      );
    }

    const companyId =
      loggedInUser.role === "SUPER_ADMIN"
        ? (req.headers["x-company-id"] || req.body.company || req.query.company)
        : loggedInUser.company;

    if (!companyId) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Company context is required"
      );
    }
    const finalCompanyId = new Types.ObjectId((companyId?._id || companyId).toString());

    if (loggedInUser.role !== "SUPER_ADMIN") {
      const isAuthorized = payrolls.every(
        (p) => p.company?.toString() === finalCompanyId.toString()
      );
      if (!isAuthorized) {
        throw new AppError(
          HttpStatusCode.Forbidden,
          "Forbidden",
          "Access denied"
        );
      }
    }

    const uniquePeriods = Array.from(new Set(payrolls.map(p => `${p.month}-${p.year}`)));
    for (const period of uniquePeriods) {
      const [m, y] = period.split('-').map(Number);
      const isLocked = await MonthClosingService.isLocked(
        finalCompanyId,
        m,
        y
      );
      if (isLocked) {
        throw new AppError(
          HttpStatusCode.BadRequest,
          "Request Failed",
          `Cannot delete payrolls because the month of ${m}/${y} is closed/locked.`
        );
      }
    }

    const result = await PayrollService.bulkDeletePayrolls(ids, finalCompanyId);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Payrolls deleted successfully",
      data: result,
    });
  });

  /* =============================
          BULK MARK AS PAID
     ============================= */
  static bulkMarkAsPaid = catchAsync(async (req, res) => {
    const { ids, paymentMethod, transactionId } = req.body;
    const loggedInUser = res.locals.user;

    if (!Array.isArray(ids) || ids.length === 0) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "List of payroll IDs is required"
      );
    }

    const objectIds = ids.map(id => new Types.ObjectId(id.toString()));
    const payrolls = await Payroll.find({ _id: { $in: objectIds } });
    if (payrolls.length === 0) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "No payrolls found for the provided IDs"
      );
    }

    const companyId =
      loggedInUser.role === "SUPER_ADMIN"
        ? (req.headers["x-company-id"] || req.body.company || req.query.company)
        : loggedInUser.company;

    if (!companyId) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Company context is required"
      );
    }
    const finalCompanyId = new Types.ObjectId((companyId?._id || companyId).toString());

    if (loggedInUser.role !== "SUPER_ADMIN") {
      const isAuthorized = payrolls.every(
        (p) => p.company?.toString() === finalCompanyId.toString()
      );
      if (!isAuthorized) {
        throw new AppError(
          HttpStatusCode.Forbidden,
          "Forbidden",
          "Access denied"
        );
      }
    }

    const uniquePeriods = Array.from(new Set(payrolls.map(p => `${p.month}-${p.year}`)));
    for (const period of uniquePeriods) {
      const [m, y] = period.split('-').map(Number);
      const isLocked = await MonthClosingService.isLocked(
        finalCompanyId,
        m,
        y
      );
      if (isLocked) {
        throw new AppError(
          HttpStatusCode.BadRequest,
          "Request Failed",
          `Cannot mark payrolls as paid because the month of ${m}/${y} is closed/locked.`
        );
      }
    }

    const result = await PayrollService.bulkMarkAsPaid(
      ids,
      { paymentMethod, transactionId },
      finalCompanyId
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Payrolls marked as paid successfully",
      data: result,
    });
  });
}
