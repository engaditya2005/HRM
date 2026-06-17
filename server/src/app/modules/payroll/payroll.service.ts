import Payroll, { IPayroll } from "./payroll.model";
import Employee from "../employee/employee.model";
import Attendance from "../attendence/attendance.model";
import Leave from "../leave/leave.model";
import ExpenseClaim from "../expense/expense.model";
import { Types } from "mongoose";
import { HttpStatusCode } from "axios";
import AppError from "../../errors/AppError";
import SalaryStructure from "./salaryStructure.model";
import { SalaryStructureService } from "./salaryStructure.service";

export class PayrollService {
  /* =============================
          GENERATE PAYROLL
     ============================= */
  static async generatePayroll(
    employeeId: Types.ObjectId,
    month: number,
    year: number,
    generatedBy: Types.ObjectId,
    salaryStructureId?: string
  ) {
    const employee = await Employee.findById(employeeId);
    if (!employee) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Employee not found!"
      );
    }

    // Check if payroll already exists
    const existingPayroll = await Payroll.findOne({
      employee: employeeId,
      month,
      year,
    });

    if (existingPayroll) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Payroll already exists for this month!"
      );
    }

    // Calculate dates
    const payPeriodStart = new Date(year, month - 1, 1);
    const payPeriodEnd = new Date(year, month, 0);
    payPeriodEnd.setHours(23, 59, 59, 999);

    // Get attendance summary
    const attendances = await Attendance.find({
      employee: employeeId,
      date: { $gte: payPeriodStart, $lte: payPeriodEnd },
    }).lean();

    let daysWorked = 0;
    let lop = 0;
    let paidLeaves = 0;
    let holidays = 0;

    attendances.forEach((att) => {
      switch (att.status) {
        case "Present":
        case "Late":
          daysWorked++;
          break;
        case "Half-Day":
          daysWorked += 0.5;
          break;
        case "On-Leave":
          paidLeaves++;
          break;
        case "Holiday":
          holidays++;
          break;
        case "Absent":
          lop++;
          break;
      }
    });

    // Fetch LWP leaves in this month
    const lwpLeaves = await Leave.find({
      employee: employeeId,
      status: "Approved",
      isLWP: true,
    }).lean();

    let extraLwpDays = 0;
    lwpLeaves.forEach((leave) => {
      const leaveStart = new Date(leave.startDate);
      // Simplify: if the leave starts in this month, add its LWP days
      if (leaveStart.getFullYear() === year && leaveStart.getMonth() + 1 === month) {
        extraLwpDays += leave.lwpDays || 0;
      }
    });

    paidLeaves = Math.max(0, paidLeaves - extraLwpDays);
    const totalUnpaidDays = lop + extraLwpDays;

    const totalWorkingDays = payPeriodEnd.getDate();

    // --- Fetch Salary Structure ---
    let structure = null;
    if (salaryStructureId) {
      structure = await SalaryStructure.findById(salaryStructureId).lean();
    }
    if (!structure) {
      structure = await SalaryStructureService.getDefaultForCompany(employee.company as Types.ObjectId);
    }

    // Calculate salary components using structure (or fallback defaults)
    let basicSalary = employee.basicSalary || employee.salary?.basic || 0;

    // If Annual CTC is defined, calculate basicSalary from CTC dynamically
    if (employee.ctc && employee.ctc > 0) {
      const monthlyCTC = employee.ctc / 12;

      // Extract structure values (HRA, DA, Special treated as fixed Rupees)
      const hraFixed        = structure?.hraPercent             ?? 6000;
      const daFixed         = structure?.daPercent              ?? 1500;
      const specialFixed    = structure?.specialAllowancePercent ?? 2250;
      const conveyance      = structure?.conveyanceAllowance     ?? 1600;
      const medical         = structure?.medicalAllowance        ?? 1250;
      const otherAllowances = structure?.otherAllowances         ?? 0;

      const totalFixed = conveyance + medical + otherAllowances + hraFixed + daFixed + specialFixed;

      // Deduce basicSalary so that Gross Earnings matches monthlyCTC
      basicSalary = Math.max(0, Math.round(monthlyCTC - totalFixed));
    }

    const components = SalaryStructureService.calculateComponents(basicSalary, structure);

    const {
      hra,
      da,
      conveyanceAllowance,
      medicalAllowance,
      specialAllowance,
      otherAllowances,
      grossEarnings,
      pf,
      esi,
      professionalTax,
      tds,
    } = components;

    const totalDeductions = pf + esi + professionalTax + tds;

    // Calculate per day salary and apply LOP
    const perDaySalary = grossEarnings / totalWorkingDays;
    const lopDeduction = Math.round(perDaySalary * totalUnpaidDays);

    // Fetch approved, unreimbursed expenses in this month that are set to be included in payroll
    const approvedExpenses = await ExpenseClaim.find({
      employee: employeeId,
      status: "Approved",
      isReimbursed: false,
      includeInPayroll: true,
      expenseDate: { $gte: payPeriodStart, $lte: payPeriodEnd }
    }).lean();

    const expenseReimbursement = approvedExpenses.reduce((sum, claim) => sum + (claim.amount || 0), 0);

    const netSalary = grossEarnings - totalDeductions - lopDeduction + expenseReimbursement;

    const payroll = await Payroll.create({
      employee: employeeId,
      company: employee.company,
      branch: employee.branch,
      month,
      year,
      payPeriodStart,
      payPeriodEnd,
      basicSalary,
      hra,
      da,
      conveyanceAllowance,
      medicalAllowance,
      specialAllowance,
      otherAllowances: 0,
      overtime: 0,
      bonus: 0,
      incentive: 0,
      grossEarnings,
      pf,
      esi,
      professionalTax,
      tds,
      loanDeduction: 0,
      advanceDeduction: 0,
      otherDeductions: lopDeduction,
      totalDeductions: totalDeductions + lopDeduction,
      netSalary,
      expenseReimbursement,
      totalWorkingDays,
      daysWorked,
      lop: totalUnpaidDays,
      paidLeaves,
      holidays,
      generatedBy,
      bankName: employee.bankName,
      accountNumber: employee.accountNumber,
    });

    // Mark the expense claims as reimbursed
    if (approvedExpenses.length > 0) {
      await ExpenseClaim.updateMany(
        { _id: { $in: approvedExpenses.map(e => e._id) } },
        { $set: { isReimbursed: true, reimbursementPayroll: payroll._id } }
      );
    }

    return payroll;
  }

  /* =============================
          GET ALL PAYROLLS
     ============================= */
  static async getAllPayrolls(
    filter: Record<string, any>,
    query: { page?: number; limit?: number } = { page: 1, limit: 10 }
  ) {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const payrolls = await Payroll.find(filter)
      .select("-__v")
      .populate({
        path: "employee",
        match: { isDeleted: { $in: [true, false] } },
        select: "employeeId firstName lastName email department designation",
        populate: [
          { path: "department", select: "name code" },
          { path: "designation", select: "title code" }
        ]
      })
      .populate("company", "name code")
      .populate("generatedBy", "name email")
      .limit(limit)
      .skip(skip)
      .sort({ year: -1, month: -1 })
      .lean();

    const total = await Payroll.countDocuments(filter);

    return {
      payrolls,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  /* =============================
          GET PAYROLL BY ID
     ============================= */
  static async getPayrollById(_id: string | Types.ObjectId) {
    const payroll = await Payroll.findById(_id)
      .select("-__v")
      .populate({
        path: "employee",
        match: { isDeleted: { $in: [true, false] } },
        select: "employeeId firstName lastName email phone bankName accountNumber ifscCode department designation",
        populate: [
          { path: "department", select: "name code" },
          { path: "designation", select: "title code" }
        ]
      })
      .populate("company", "name code address")
      .populate("generatedBy", "name email")
      .populate("approvedBy", "name email")
      .lean();

    if (!payroll) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Payroll not found!"
      );
    }

    return payroll;
  }

  /* =============================
          UPDATE PAYROLL
     ============================= */
  static async updatePayroll(
    _id: Types.ObjectId,
    payload: Partial<IPayroll>
  ) {
    // Recalculate totals if components changed
    if (payload.basicSalary !== undefined || payload.hra !== undefined) {
      const existingPayroll = await Payroll.findById(_id);
      if (existingPayroll) {
        const grossEarnings =
          (payload.basicSalary || existingPayroll.basicSalary) +
          (payload.hra || existingPayroll.hra) +
          (payload.da || existingPayroll.da) +
          (payload.conveyanceAllowance || existingPayroll.conveyanceAllowance) +
          (payload.medicalAllowance || existingPayroll.medicalAllowance) +
          (payload.specialAllowance || existingPayroll.specialAllowance) +
          (payload.otherAllowances || existingPayroll.otherAllowances) +
          (payload.overtime || existingPayroll.overtime) +
          (payload.bonus || existingPayroll.bonus) +
          (payload.incentive || existingPayroll.incentive);

        const totalDeductions =
          (payload.pf || existingPayroll.pf) +
          (payload.esi || existingPayroll.esi) +
          (payload.professionalTax || existingPayroll.professionalTax) +
          (payload.tds || existingPayroll.tds) +
          (payload.loanDeduction || existingPayroll.loanDeduction) +
          (payload.advanceDeduction || existingPayroll.advanceDeduction) +
          (payload.otherDeductions || existingPayroll.otherDeductions);

        payload.grossEarnings = grossEarnings;
        payload.totalDeductions = totalDeductions;
        const reimbursementVal = payload.expenseReimbursement !== undefined
          ? payload.expenseReimbursement
          : (existingPayroll.expenseReimbursement || 0);
        payload.netSalary = grossEarnings - totalDeductions + reimbursementVal;
      }
    }

    const payroll = await Payroll.findByIdAndUpdate(_id, payload, { new: true })
      .select("-__v")
      .populate("employee", "employeeId firstName lastName email")
      .lean();

    if (!payroll) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Payroll not found!"
      );
    }

    return payroll;
  }

  /* =============================
          APPROVE PAYROLL
     ============================= */
  static async approvePayroll(_id: Types.ObjectId, approvedBy: Types.ObjectId) {
    const payroll = await Payroll.findByIdAndUpdate(
      _id,
      {
        paymentStatus: "Processing",
        approvedBy,
        approvedAt: new Date(),
      },
      { new: true }
    );

    if (!payroll) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Payroll not found!"
      );
    }

    return payroll;
  }

  /* =============================
          MARK AS PAID
     ============================= */
  static async markAsPaid(
    _id: Types.ObjectId,
    paymentDetails: {
      paymentMethod: string;
      transactionId?: string;
    }
  ) {
    const payroll = await Payroll.findByIdAndUpdate(
      _id,
      {
        paymentStatus: "Paid",
        paymentMethod: paymentDetails.paymentMethod,
        paymentDate: new Date(),
        transactionId: paymentDetails.transactionId,
      },
      { new: true }
    );

    if (!payroll) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Payroll not found!"
      );
    }

    return payroll;
  }

  /* =============================
          DELETE PAYROLL
     ============================= */
  static async deletePayroll(_id: string | Types.ObjectId, companyId: Types.ObjectId) {
    const payroll = await Payroll.findOne({
      _id: new Types.ObjectId(_id.toString()),
      company: companyId,
    });

    if (!payroll) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Payroll not found!"
      );
    }

    await Payroll.findByIdAndDelete(payroll._id);
    return { deleted: true };
  }

  /* =============================
          GET EMPLOYEE PAYSLIPS
     ============================= */
  static async getEmployeePayslips(
    employeeId: Types.ObjectId,
    year?: number
  ) {
    const filter: Record<string, any> = { employee: employeeId };

    if (year) {
      filter.year = year;
    }

    const payslips = await Payroll.find(filter)
      .select("month year netSalary paymentStatus paymentDate")
      .sort({ year: -1, month: -1 })
      .lean();

    return payslips;
  }

  /* =============================
          GET PAYROLL SUMMARY
     ============================= */
  static async getPayrollSummary(
    companyId: Types.ObjectId,
    month: number,
    year: number,
    branchId?: Types.ObjectId
  ) {
    const filter: Record<string, any> = {
      company: companyId,
      month,
      year,
    };
    if (branchId) filter.branch = branchId;

    const payrolls = await Payroll.find(filter).lean();

    const summary = {
      totalEmployees: payrolls.length,
      totalGrossEarnings: 0,
      totalDeductions: 0,
      totalNetSalary: 0,
      pending: 0,
      processing: 0,
      paid: 0,
    };

    payrolls.forEach((p) => {
      summary.totalGrossEarnings += p.grossEarnings;
      summary.totalDeductions += p.totalDeductions;
      summary.totalNetSalary += p.netSalary;

      switch (p.paymentStatus) {
        case "Pending":
          summary.pending++;
          break;
        case "Processing":
          summary.processing++;
          break;
        case "Paid":
          summary.paid++;
          break;
      }
    });

    return summary;
  }

  static async bulkGeneratePayroll(
    companyId: Types.ObjectId,
    month: number,
    year: number,
    generatedBy: Types.ObjectId,
    branchId?: Types.ObjectId,
    salaryStructureId?: string,
    employeeIds?: string[]
  ) {
    const filter: Record<string, any> = {
      company: companyId,
      isActive: true,
      isDeleted: false,
      isOfferAccepted: true,
    };
    if (branchId) filter.branch = branchId;
    if (employeeIds && employeeIds.length > 0) {
      filter._id = { $in: employeeIds.map(id => new Types.ObjectId(id)) };
    }

    const employees = await Employee.find(filter).lean();

    const results = {
      success: 0,
      failed: 0,
      skipped: 0,
      errors: [] as string[],
    };

    for (const employee of employees) {
      try {
        // Check if already exists
        const existing = await Payroll.findOne({
          employee: employee._id,
          month,
          year,
        });

        if (existing) {
          results.skipped++;
          continue;
        }

        await this.generatePayroll(employee._id, month, year, generatedBy, salaryStructureId);
        results.success++;
      } catch (error: any) {
        results.failed++;
        results.errors.push(`${employee.firstName} ${employee.lastName}: ${error.message}`);
      }
    }

    return results;
  }

  static async exportPayrollsToCSV(filter: Record<string, any>) {
    const payrolls = await Payroll.find(filter)
      .populate({
        path: "employee",
        select: "employeeId firstName lastName bankName accountNumber ifscCode department designation",
        populate: [
          { path: "department", select: "name" },
          { path: "designation", select: "title" }
        ]
      })
      .lean();

    const headers = [
      "Employee ID",
      "Employee Name",
      "Department",
      "Designation",
      "Bank Name",
      "Account Number",
      "IFSC Code",
      "Month",
      "Year",
      "Basic Salary",
      "HRA",
      "DA",
      "Conveyance Allowance",
      "Medical Allowance",
      "Special Allowance",
      "Other Allowances",
      "Overtime",
      "Bonus",
      "Incentive",
      "Gross Earnings",
      "PF",
      "ESI",
      "Professional Tax",
      "TDS",
      "LOP/Other Deductions",
      "Reimbursements",
      "Total Deductions",
      "Net Salary",
      "Status"
    ];

    let csvContent = headers.join(",") + "\n";

    for (const p of payrolls) {
      const emp = (p.employee || {}) as any;
      const empName = `${emp.firstName || ""} ${emp.lastName || ""}`.trim();
      const dept = emp.department?.name || "";
      const desig = emp.designation?.title || "";

      const row = [
        `"${emp.employeeId || ""}"`,
        `"${empName.replace(/"/g, '""')}"`,
        `"${dept.replace(/"/g, '""')}"`,
        `"${desig.replace(/"/g, '""')}"`,
        `"${(p.bankName || emp.bankName || "").replace(/"/g, '""')}"`,
        `"${p.accountNumber || emp.accountNumber || ""}"`,
        `"${(emp.ifscCode || "").replace(/"/g, '""')}"`,
        p.month,
        p.year,
        p.basicSalary || 0,
        p.hra || 0,
        p.da || 0,
        p.conveyanceAllowance || 0,
        p.medicalAllowance || 0,
        p.specialAllowance || 0,
        p.otherAllowances || 0,
        p.overtime || 0,
        p.bonus || 0,
        p.incentive || 0,
        p.grossEarnings || 0,
        p.pf || 0,
        p.esi || 0,
        p.professionalTax || 0,
        p.tds || 0,
        p.otherDeductions || 0,
        p.expenseReimbursement || 0,
        p.totalDeductions || 0,
        p.netSalary || 0,
        p.paymentStatus || "Pending"
      ];

      csvContent += row.join(",") + "\n";
    }

    return csvContent;
  }
}

