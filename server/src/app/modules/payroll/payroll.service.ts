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
import Tenant from "../tenant/tenant.model";
import ComplianceFiling from "./complianceFiling.model";
import User from "../user/user.model";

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
    let weeklyOffs = 0;
    let mco = 0;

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
        case "Week-Off":
          weeklyOffs++;
          break;
        case "MCO":
          mco++;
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
    attendances.forEach((att) => {
      if (att.status === "On-Leave" || att.status === "Half-Day") {
        const attDate = new Date(att.date);
        attDate.setHours(0, 0, 0, 0);
        
        const matchedLeave = lwpLeaves.find((leave) => {
          const lStart = new Date(leave.startDate);
          const lEnd = new Date(leave.endDate);
          lStart.setHours(0, 0, 0, 0);
          lEnd.setHours(0, 0, 0, 0);
          return attDate >= lStart && attDate <= lEnd;
        });

        if (matchedLeave) {
          if (att.status === "Half-Day") {
            extraLwpDays += 0.5;
          } else {
            extraLwpDays += matchedLeave.isHalfDay ? 0.5 : 1;
          }
        }
      }
    });

    paidLeaves = Math.max(0, paidLeaves - extraLwpDays);

    const totalWorkingDays = payPeriodEnd.getDate();
    const totalPaidDays = daysWorked + paidLeaves + holidays + weeklyOffs + mco;
    const totalUnpaidDays = Math.max(0, totalWorkingDays - totalPaidDays);

    // --- Fetch Salary Structure ---
    let structure = null;
    let basicSalary = employee.basicSalary || employee.salary?.basic || 0;
    let components;
    const isCustom = !employee.salaryStructureId;

    if (isCustom) {
      const basic = employee.salary?.basic || employee.basicSalary || 0;
      const hra = employee.salary?.hra || 0;
      const da = (employee.salary as any)?.da || 0;
      const conveyanceAllowance = employee.salary?.conveyance || 0;
      const medicalAllowance = employee.salary?.medical || 0;
      const specialAllowance = employee.salary?.special || 0;
      const otherAllowances = (employee.salary as any)?.other || 0;
      
      let customEarningsSum = 0;
      const customEarningsArray = (employee as any).customEarnings || [];
      if (Array.isArray(customEarningsArray)) {
        customEarningsSum = customEarningsArray.reduce((sum: number, item: any) => sum + (item.amount || 0), 0);
      }
      
      const grossEarnings = basic + hra + da + conveyanceAllowance + medicalAllowance + specialAllowance + otherAllowances + customEarningsSum;

      let pf = 0;
      if (employee.employeePF === '12% Variable') {
        pf = Math.round(basic * 0.12);
      } else if (employee.employeePF === '₹1800 Limit') {
        pf = Math.min(1800, Math.round(basic * 0.12));
      }

      let esi = 0;
      if (employee.employeeESI === '0.75% Variable' && grossEarnings <= 21000) {
        esi = Math.round(grossEarnings * 0.0075);
      }

      let professionalTax = 0;
      if (employee.employeePT && employee.employeePT !== 'None' && grossEarnings > 15000) {
        professionalTax = 200;
      }

      components = {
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
        tds: 0,
      };
      
      basicSalary = basic;
    } else {
      if (salaryStructureId) {
        structure = await SalaryStructure.findById(salaryStructureId).lean();
      }
      if (!structure) {
        structure = await SalaryStructureService.getDefaultForCompany(employee.company as Types.ObjectId);
      }

      // Calculate salary components using structure (or fallback defaults)
      basicSalary = employee.basicSalary || employee.salary?.basic || 0;

      // If Annual CTC is defined, calculate basicSalary from CTC dynamically
      if (employee.ctc && employee.ctc > 0) {
        const monthlyCTC = employee.ctc / 12;

        const hraType = structure?.hraType || 'Flat';
        const daType = structure?.daType || 'Flat';
        const specialAllowanceType = structure?.specialAllowanceType || 'Flat';
        const conveyanceAllowanceType = structure?.conveyanceAllowanceType || 'Flat';
        const medicalAllowanceType = structure?.medicalAllowanceType || 'Flat';
        const otherAllowancesType = structure?.otherAllowancesType || 'Flat';

        const hraFixed = structure?.hraPercent ?? 6000;
        const daFixed = structure?.daPercent ?? 1500;
        const specialFixed = structure?.specialAllowancePercent ?? 2250;
        const conveyance = structure?.conveyanceAllowance ?? 1600;
        const medical = structure?.medicalAllowance ?? 1250;
        const otherAllowances = structure?.otherAllowances ?? 0;

        let pctFactor = 1;
        if (hraType === 'Percentage') pctFactor += hraFixed / 100;
        if (daType === 'Percentage') pctFactor += daFixed / 100;
        if (specialAllowanceType === 'Percentage') pctFactor += specialFixed / 100;
        if (conveyanceAllowanceType === 'Percentage') pctFactor += conveyance / 100;
        if (medicalAllowanceType === 'Percentage') pctFactor += medical / 100;
        if (otherAllowancesType === 'Percentage') pctFactor += otherAllowances / 100;

        let flatTotal = 0;
        if (hraType !== 'Percentage') flatTotal += hraFixed;
        if (daType !== 'Percentage') flatTotal += daFixed;
        if (specialAllowanceType !== 'Percentage') flatTotal += specialFixed;
        if (conveyanceAllowanceType !== 'Percentage') flatTotal += conveyance;
        if (medicalAllowanceType !== 'Percentage') flatTotal += medical;
        if (otherAllowancesType !== 'Percentage') flatTotal += otherAllowances;

        // Deduce basicSalary so that Gross Earnings matches monthlyCTC
        basicSalary = Math.max(0, Math.round((monthlyCTC - flatTotal) / pctFactor));
      }

      components = SalaryStructureService.calculateComponents(basicSalary, structure);
    }

    const prorateRatio = totalPaidDays / totalWorkingDays;
    
    let {
      hra,
      da,
      conveyanceAllowance,
      medicalAllowance,
      specialAllowance,
      otherAllowances,
      grossEarnings: baseGrossEarnings,
      pf,
      esi,
      professionalTax,
      tds,
    } = components;

    const fullBasicSalary = basicSalary;

    let customEarningsArray = (employee as any).customEarnings || [];
    let finalCustomEarnings: any[] = [];
    let customEarningsSum = 0;

    if (Array.isArray(customEarningsArray)) {
      finalCustomEarnings = customEarningsArray.map((c: any) => ({
        name: c.name,
        amount: prorateRatio < 1 ? Math.round((c.amount || 0) * prorateRatio) : (c.amount || 0)
      }));
      customEarningsSum = finalCustomEarnings.reduce((sum, item) => sum + item.amount, 0);
    }

    if (prorateRatio < 1) {
      basicSalary = Math.round(basicSalary * prorateRatio);
      hra = Math.round(hra * prorateRatio);
      da = Math.round(da * prorateRatio);
      conveyanceAllowance = Math.round(conveyanceAllowance * prorateRatio);
      medicalAllowance = Math.round(medicalAllowance * prorateRatio);
      specialAllowance = Math.round(specialAllowance * prorateRatio);
      otherAllowances = Math.round(otherAllowances * prorateRatio);
      
      pf = Math.round(pf * prorateRatio);
      esi = Math.round(esi * prorateRatio);
      tds = Math.round(tds * prorateRatio);
    }

    // Always recalculate baseGrossEarnings to ensure customEarningsSum is included properly
    baseGrossEarnings = basicSalary + hra + da + conveyanceAllowance + medicalAllowance + specialAllowance + otherAllowances + customEarningsSum;
    
    if (prorateRatio < 1 && professionalTax > 0) {
      professionalTax = baseGrossEarnings > 15000 ? (structure?.professionalTax ?? 200) : 0;
    }

    // Fetch tenant to check overtime settings
    const tenant = await Tenant.findById(employee.company).lean();

    // Sum up approved overtime hours
    let approvedOtHours = 0;
    if (tenant?.isOvertimeEnabled) {
      attendances.forEach((att) => {
        if (att.otStatus === "APPROVED") {
          approvedOtHours += att.otApprovedHours || 0;
        }
      });
    }

    let overtimePay = 0;
    if (approvedOtHours > 0) {
      const workingDays = totalWorkingDays;
      const hourlyRate = fullBasicSalary / (workingDays * 8);
      const multiplier = tenant?.otMultiplier ?? 1.5;
      overtimePay = Math.round(approvedOtHours * hourlyRate * multiplier);
    }

    const finalGrossEarnings = baseGrossEarnings + overtimePay;
    const totalDeductions = pf + esi + professionalTax + tds;

    // LOP is already applied via prorateRatio above, so deduction here is 0
    const lopDeduction = 0;

    // Auto-heal any claims marked as reimbursed whose linked payroll was previously deleted
    const orphanedClaims = await ExpenseClaim.find({
      employee: employeeId,
      status: "Approved",
      isReimbursed: true,
      includeInPayroll: true,
      expenseDate: { $gte: payPeriodStart, $lte: payPeriodEnd },
    });
    for (const claim of orphanedClaims) {
      if (claim.reimbursementPayroll) {
        const linkedPayroll = await Payroll.findById(claim.reimbursementPayroll);
        if (!linkedPayroll) {
          claim.isReimbursed = false;
          claim.reimbursementPayroll = undefined;
          await claim.save();
        }
      } else {
        claim.isReimbursed = false;
        await claim.save();
      }
    }

    // Fetch approved, unreimbursed expenses in this month that are set to be included in payroll
    const approvedExpenses = await ExpenseClaim.find({
      employee: employeeId,
      status: "Approved",
      isReimbursed: false,
      includeInPayroll: true,
      expenseDate: { $gte: payPeriodStart, $lte: payPeriodEnd }
    }).lean();

    const expenseReimbursement = approvedExpenses.reduce((sum, claim) => sum + (claim.amount || 0), 0);

    const netSalary = finalGrossEarnings - totalDeductions - lopDeduction + expenseReimbursement;

    const payroll = await Payroll.create({
      employee: employeeId,
      company: employee.company,
      branch: employee.branch,
      customEarnings: finalCustomEarnings,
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
      otherAllowances: otherAllowances || 0,
      overtime: overtimePay,
      bonus: 0,
      incentive: 0,
      grossEarnings: finalGrossEarnings,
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

    // Reset any with-salary expense claims associated with this deleted payroll
    await ExpenseClaim.updateMany(
      { reimbursementPayroll: payroll._id, includeInPayroll: true },
      { $set: { isReimbursed: false }, $unset: { reimbursementPayroll: 1 } }
    );

    await Payroll.findByIdAndDelete(payroll._id);
    return { deleted: true };
  }

  /* =============================
          BULK APPROVE PAYROLLS
     ============================= */
  static async bulkApprovePayrolls(ids: (string | Types.ObjectId)[], approvedBy: Types.ObjectId, companyId: Types.ObjectId) {
    const objectIds = ids.map(id => new Types.ObjectId(id.toString()));
    const result = await Payroll.updateMany(
      {
        _id: { $in: objectIds },
        company: companyId,
        paymentStatus: { $ne: "Paid" }
      },
      {
        paymentStatus: "Processing",
        approvedBy,
        approvedAt: new Date(),
      }
    );
    return result;
  }

  /* =============================
          BULK DELETE PAYROLLS
     ============================= */
  static async bulkDeletePayrolls(ids: (string | Types.ObjectId)[], companyId: Types.ObjectId) {
    const objectIds = ids.map(id => new Types.ObjectId(id.toString()));

    // Reset any with-salary expense claims associated with these deleted payrolls
    await ExpenseClaim.updateMany(
      { reimbursementPayroll: { $in: objectIds }, includeInPayroll: true },
      { $set: { isReimbursed: false }, $unset: { reimbursementPayroll: 1 } }
    );

    const result = await Payroll.deleteMany({
      _id: { $in: objectIds },
      company: companyId,
      paymentStatus: { $ne: "Paid" }
    });
    return result;
  }

  /* =============================
          BULK MARK AS PAID
     ============================= */
  static async bulkMarkAsPaid(
    ids: (string | Types.ObjectId)[],
    paymentDetails: {
      paymentMethod: string;
      transactionId?: string;
    },
    companyId: Types.ObjectId
  ) {
    const objectIds = ids.map(id => new Types.ObjectId(id.toString()));
    const result = await Payroll.updateMany(
      {
        _id: { $in: objectIds },
        company: companyId,
        paymentStatus: { $ne: "Paid" }
      },
      {
        paymentStatus: "Paid",
        paymentMethod: paymentDetails.paymentMethod,
        paymentDate: new Date(),
        transactionId: paymentDetails.transactionId,
      }
    );
    return result;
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
      .select(
        "month year netSalary paymentStatus paymentDate " +
        "basicSalary hra da conveyanceAllowance medicalAllowance specialAllowance otherAllowances overtime bonus incentive grossEarnings " +
        "pf esi professionalTax tds loanDeduction advanceDeduction otherDeductions totalDeductions " +
        "expenseReimbursement totalWorkingDays daysWorked lop paidLeaves holidays"
      )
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

  static async exportPayrollsToCSV(filter: Record<string, any>, bankFormat?: string) {
    const payrolls = await Payroll.find(filter)
      .populate({
        path: "employee",
        select: "employeeId firstName lastName bankName accountNumber ifscCode department designation email",
        populate: [
          { path: "department", select: "name" },
          { path: "designation", select: "title" }
        ]
      })
      .lean();

    let headers: string[] = [];
    let rows: any[][] = [];

    const formatString = (val: any) => {
      const str = String(val ?? "").trim();
      return `"${str.replace(/"/g, '""')}"`;
    };

    if (bankFormat === "HDFC") {
      headers = [
        "Beneficiary Account No",
        "Beneficiary Name",
        "Amount",
        "IFSC Code",
        "Email ID"
      ];
      rows = payrolls.map(p => {
        const emp = (p.employee || {}) as any;
        const empName = `${emp.firstName || ""} ${emp.lastName || ""}`.trim();
        return [
          formatString(p.accountNumber || emp.accountNumber || ""),
          formatString(empName),
          p.netSalary || 0,
          formatString(emp.ifscCode || ""),
          formatString(emp.email || "")
        ];
      });
    } else if (bankFormat === "ICICI") {
      headers = [
        "Beneficiary Account No",
        "Beneficiary Name",
        "IFSC Code",
        "Transaction Amount",
        "Remarks"
      ];
      rows = payrolls.map(p => {
        const emp = (p.employee || {}) as any;
        const empName = `${emp.firstName || ""} ${emp.lastName || ""}`.trim();
        return [
          formatString(p.accountNumber || emp.accountNumber || ""),
          formatString(empName),
          formatString(emp.ifscCode || ""),
          p.netSalary || 0,
          formatString(`Salary for ${p.month}/${p.year}`)
        ];
      });
    } else if (bankFormat === "SBI") {
      headers = [
        "Beneficiary Account Number",
        "Amount",
        "Beneficiary Name",
        "IFSC Code",
        "Remarks"
      ];
      rows = payrolls.map(p => {
        const emp = (p.employee || {}) as any;
        const empName = `${emp.firstName || ""} ${emp.lastName || ""}`.trim();
        return [
          formatString(p.accountNumber || emp.accountNumber || ""),
          p.netSalary || 0,
          formatString(empName),
          formatString(emp.ifscCode || ""),
          formatString(`Salary for ${p.month}/${p.year}`)
        ];
      });
    } else if (bankFormat === "AXIS") {
      headers = [
        "Beneficiary Account No",
        "Beneficiary Name",
        "IFSC Code",
        "Amount",
        "Remarks"
      ];
      rows = payrolls.map(p => {
        const emp = (p.employee || {}) as any;
        const empName = `${emp.firstName || ""} ${emp.lastName || ""}`.trim();
        return [
          formatString(p.accountNumber || emp.accountNumber || ""),
          formatString(empName),
          formatString(emp.ifscCode || ""),
          p.netSalary || 0,
          formatString(`Salary for ${p.month}/${p.year}`)
        ];
      });
    } else {
      // Standard Format
      headers = [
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
      rows = payrolls.map(p => {
        const emp = (p.employee || {}) as any;
        const empName = `${emp.firstName || ""} ${emp.lastName || ""}`.trim();
        const dept = emp.department?.name || "";
        const desig = emp.designation?.title || "";
        return [
          formatString(emp.employeeId || ""),
          formatString(empName),
          formatString(dept),
          formatString(desig),
          formatString(p.bankName || emp.bankName || ""),
          formatString(p.accountNumber || emp.accountNumber || ""),
          formatString(emp.ifscCode || ""),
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
          formatString(p.paymentStatus || "Pending")
        ];
      });
    }

    let csvContent = headers.join(",") + "\n";
    for (const r of rows) {
      csvContent += r.join(",") + "\n";
    }

    return csvContent;
  }

  /* =============================
          EXPORT PF ECR REPORT
     ============================= */
  static async exportPfEcrReport(filter: Record<string, any>) {
    // Only fetch payrolls where employee actually has PF deduction (pf > 0)
    const pfFilter = { ...filter, pf: { $gt: 0 } };
    const payrolls = await Payroll.find(pfFilter)
      .populate("employee", "firstName lastName employeeId uanNumber")
      .lean();

    const rows = payrolls.map(p => {
      const emp = (p.employee || {}) as any;
      const empName = `${emp.firstName || ""} ${emp.lastName || ""}`.trim();
      const uan = emp.uanNumber || "";

      // Wages
      const grossWages = Math.round(p.grossEarnings || 0);
      const epfWages = Math.round(p.basicSalary || 0); // Usually Basic + DA
      // EPS/EDLI Wages are capped at 15000 in standard rules
      const epsWages = epfWages > 15000 ? 15000 : epfWages;
      const edliWages = epsWages;

      // Contributions
      // Employee Share (12% of EPF Wages)
      const epfContriRemitted = Math.round(p.pf || 0);
      
      // Employer Pension Share (8.33% of EPS Wages)
      const epsContriRemitted = Math.round(epsWages * 0.0833);
      
      // Employer EPF Share (12% - 8.33% = 3.67% of EPF Wages)
      const epfEpsDiffRemitted = epfContriRemitted - epsContriRemitted;

      // NCP Days (Loss of Pay days)
      const ncpDays = p.lop || 0;

      return [
        uan,
        empName,
        grossWages,
        epfWages,
        epsWages,
        edliWages,
        epfContriRemitted,
        epsContriRemitted,
        epfEpsDiffRemitted,
        ncpDays,
        0 // Refund of Advances (Default 0)
      ];
    });

    // EPFO Unified Portal requires a text file with '#~#' separator and NO headers
    let txtContent = "";
    for (const r of rows) {
      txtContent += r.join("#~#") + "\n";
    }

    return txtContent;
  }

  /* =============================
          EXPORT ESIC REPORT
     ============================= */
  static async exportEsicReport(filter: Record<string, any>) {
    // Only fetch payrolls where employee actually has ESI deduction (esi > 0)
    const esiFilter = { ...filter, esi: { $gt: 0 } };
    const payrolls = await Payroll.find(esiFilter)
      .populate("employee", "firstName lastName employeeId esicNumber")
      .lean();

    const headers = [
      "IP Number",
      "IP Name",
      "No of Days for which wages paid/payable",
      "Total Monthly Wages",
      "Reason Code for Zero working days",
      "Last Working Day"
    ];

    const rows = payrolls.map(p => {
      const emp = (p.employee || {}) as any;
      const empName = `${emp.firstName || ""} ${emp.lastName || ""}`.trim();
      const ipNumber = emp.esicNumber || "";

      // ESIC considers total days for which wages are paid
      const daysPaid = (p.totalWorkingDays || 0) - (p.lop || 0);
      
      // ESIC Monthly wages is typically gross earnings
      const totalWages = Math.round(p.grossEarnings || 0);

      let reasonCode = "";
      if (daysPaid === 0) {
        reasonCode = "2"; 
      }

      return [
        ipNumber,
        empName,
        daysPaid > 0 ? daysPaid : 0,
        totalWages,
        reasonCode,
        "" 
      ];
    });

    let csvContent = headers.join(",") + "\n";
    for (const r of rows) {
      csvContent += r.join(",") + "\n";
    }

    return csvContent;
  }

  /* =============================
          COMPLIANCE METHODS
     ============================= */
  static async getComplianceStatus(companyId: Types.ObjectId, month: number, year: number) {
    let filing = await ComplianceFiling.findOne({ company: companyId, month, year }).lean();
    
    // If no record exists, return default pending statuses
    if (!filing) {
      return {
        company: companyId,
        month,
        year,
        pfStatus: "Pending",
        esiStatus: "Pending"
      };
    }
    return filing;
  }

  static async markComplianceFiled(
    companyId: Types.ObjectId,
    month: number,
    year: number,
    type: "PF" | "ESI",
    status: "Pending" | "Filed",
    userId: Types.ObjectId
  ) {
    const update: Record<string, any> = {};
    if (type === "PF") {
      update.pfStatus = status;
      update.pfFiledAt = status === "Filed" ? new Date() : null;
      update.pfFiledBy = status === "Filed" ? userId : null;
    } else {
      update.esiStatus = status;
      update.esiFiledAt = status === "Filed" ? new Date() : null;
      update.esiFiledBy = status === "Filed" ? userId : null;
    }

    const filing = await ComplianceFiling.findOneAndUpdate(
      { company: companyId, month, year },
      { $set: update },
      { new: true, upsert: true }
    );

    return filing;
  }

  static async getComplianceAlerts(companyId: Types.ObjectId, branchId?: Types.ObjectId) {
    const today = new Date();
    // Previous calendar month
    let prevMonth = today.getMonth(); // 0-indexed, so 5 for June means May (month 5 in 1-indexed is May)
    let prevYear = today.getFullYear();
    
    if (prevMonth === 0) {
      prevMonth = 12;
      prevYear -= 1;
    }

    // Check if company has payrolls for that month with PF or ESI deductions
    const payrollFilter: Record<string, any> = {
      company: companyId,
      month: prevMonth,
      year: prevYear
    };
    if (branchId) payrollFilter.branch = branchId;

    const payrolls = await Payroll.find(payrollFilter).select("pf esi").lean();
    
    const hasPf = payrolls.some(p => p.pf > 0);
    const hasEsi = payrolls.some(p => p.esi > 0);

    // If company doesn't deduct PF/ESI for anyone this month, no alerts needed
    if (!hasPf && !hasEsi) {
      return { status: "none", pendingTypes: [] };
    }

    const filing = await ComplianceFiling.findOne({
      company: companyId,
      month: prevMonth,
      year: prevYear
    }).lean();

    const pfPending = hasPf && (!filing || filing.pfStatus === "Pending");
    const esiPending = hasEsi && (!filing || filing.esiStatus === "Pending");

    if (!pfPending && !esiPending) {
      return { status: "none", pendingTypes: [] };
    }

    const pendingTypes: string[] = [];
    if (pfPending) pendingTypes.push("PF");
    if (esiPending) pendingTypes.push("ESI");

    // Calculate urgency based on current date
    // Due date is 15th of the current month
    const dueDate = new Date(today.getFullYear(), today.getMonth(), 15);
    const diffTime = dueDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    let status: "pending" | "urgent" | "overdue" = "pending";
    if (diffDays < 0) {
      status = "overdue";
    } else if (diffDays <= 5) {
      status = "urgent";
    }

    const monthsList = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];

    return {
      status,
      daysLeft: diffDays,
      month: prevMonth,
      monthName: monthsList[prevMonth - 1],
      year: prevYear,
      pendingTypes
    };
  }

  static async sendFilingReminders() {
    const today = new Date();
    let prevMonth = today.getMonth(); // 0-indexed, so 5 for June means May (month 5 in 1-indexed)
    let prevYear = today.getFullYear();
    if (prevMonth === 0) {
      prevMonth = 12;
      prevYear -= 1;
    }

    const monthsList = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];
    const prevMonthName = monthsList[prevMonth - 1];

    // Get all active tenants
    const companies = await Tenant.find({ isActive: true, isDeleted: false }).lean();

    for (const company of companies) {
      // Check if PF/ESI is applicable by looking for payrolls for this company in previous month
      const payrolls = await Payroll.find({
        company: company._id,
        month: prevMonth,
        year: prevYear
      }).select("pf esi").lean();

      const hasPf = payrolls.some(p => p.pf > 0);
      const hasEsi = payrolls.some(p => p.esi > 0);

      if (!hasPf && !hasEsi) {
        // No contributions, no compliance filing required
        continue;
      }

      const filing = await ComplianceFiling.findOne({
        company: company._id,
        month: prevMonth,
        year: prevYear
      }).lean();

      const pfPending = hasPf && (!filing || filing.pfStatus === "Pending");
      const esiPending = hasEsi && (!filing || filing.esiStatus === "Pending");

      if (pfPending || esiPending) {
        const pendingTypes = [];
        if (pfPending) pendingTypes.push("PF");
        if (esiPending) pendingTypes.push("ESI");

        // Find admins for this company
        const admins = await User.find({
          company: company._id,
          role: "ADMIN",
          isActive: true,
          isDeleted: false
        }).lean();

        for (const admin of admins) {
          // In real production, this would invoke a Mailer service (e.g. transporter.sendMail)
          // For now we log it clearly representing a reminder delivery.
          console.log(
            `[Compliance Email Reminder] Sent to: ${admin.email} (Admin of ${company.name}). ` +
            `Message: Reminder: Please submit ${pendingTypes.join(" & ")} returns on the portal. ` +
            `Filing for ${prevMonthName} ${prevYear} is pending.`
          );
        }
      }
    }
  }
}

