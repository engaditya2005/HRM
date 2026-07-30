import SalaryStructure, { ISalaryStructure } from "./salaryStructure.model";
import { Types } from "mongoose";
import { HttpStatusCode } from "axios";
import AppError from "../../errors/AppError";

export class SalaryStructureService {
  /* =============================
          CREATE STRUCTURE
     ============================= */
  static async create(
    data: Partial<ISalaryStructure>,
    companyId: Types.ObjectId,
    createdBy: Types.ObjectId
  ) {
    // If isDefault is being set, unset existing default for this company
    if (data.isDefault) {
      await SalaryStructure.updateMany(
        { company: companyId, isDefault: true },
        { isDefault: false }
      );
    }

    const structure = await SalaryStructure.create({
      ...data,
      company: companyId,
      createdBy,
    });

    return structure;
  }

  /* =============================
          GET ALL (for company)
     ============================= */
  static async getAll(
    companyId: Types.ObjectId,
    filter: { isActive?: boolean; branch?: Types.ObjectId } = {}
  ) {
    const query: Record<string, any> = { company: companyId };
    if (filter.isActive !== undefined) query.isActive = filter.isActive;
    if (filter.branch) query.branch = filter.branch;

    const structures = await SalaryStructure.find(query)
      .populate("createdBy", "name email")
      .sort({ isDefault: -1, createdAt: -1 })
      .lean();

    return structures;
  }

  /* =============================
          GET BY ID
     ============================= */
  static async getById(_id: string | Types.ObjectId) {
    const structure = await SalaryStructure.findById(_id)
      .populate("createdBy", "name email")
      .lean();

    if (!structure) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Not Found",
        "Salary structure not found!"
      );
    }

    return structure;
  }

  /* =============================
          UPDATE
     ============================= */
  static async update(
    _id: string | Types.ObjectId,
    data: Partial<ISalaryStructure>,
    companyId: Types.ObjectId
  ) {
    // If setting as default, unset others first
    if (data.isDefault) {
      await SalaryStructure.updateMany(
        { company: companyId, isDefault: true, _id: { $ne: _id } },
        { isDefault: false }
      );
    }

    const structure = await SalaryStructure.findByIdAndUpdate(
      _id,
      data,
      { new: true, runValidators: true }
    )
      .populate("createdBy", "name email")
      .lean();

    if (!structure) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Not Found",
        "Salary structure not found!"
      );
    }

    return structure;
  }

  /* =============================
          SOFT DELETE (toggle active)
     ============================= */
  static async delete(_id: string | Types.ObjectId) {
    const structure = await SalaryStructure.findById(_id);
    if (!structure) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Not Found",
        "Salary structure not found!"
      );
    }

    if (structure.isDefault) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Cannot delete the default salary structure. Set another structure as default first."
      );
    }

    await SalaryStructure.findByIdAndDelete(_id);
    return { deleted: true };
  }

  /* =============================
          GET DEFAULT (for payroll generation)
     ============================= */
  static async getDefaultForCompany(companyId: Types.ObjectId) {
    const structure = await SalaryStructure.findOne({
      company: companyId,
      isDefault: true,
      isActive: true,
    }).lean();

    return structure; // may be null — caller handles fallback
  }

  /* =============================
       CALCULATE COMPONENTS (utility)
       Used by payroll.service.ts
     ============================= */
  static calculateComponents(basicSalary: number, structure: ISalaryStructure | null) {
    // If no structure found, fall back to hardcoded defaults (HRA, DA, Special treated as fixed Rupees)
    const hraPercent      = structure?.hraPercent             ?? 6000;
    const daPercent       = structure?.daPercent              ?? 1500;
    const specialPercent  = structure?.specialAllowancePercent ?? 2250;
    const conveyanceVal   = structure?.conveyanceAllowance     ?? 1600;
    const medicalVal      = structure?.medicalAllowance        ?? 1250;
    const otherAllowances = structure?.otherAllowances         ?? 0;

    const hraType                  = structure?.hraType                  || 'Flat';
    const daType                  = structure?.daType                  || 'Flat';
    const specialAllowanceType    = structure?.specialAllowanceType    || 'Flat';
    const conveyanceAllowanceType = structure?.conveyanceAllowanceType || 'Flat';
    const medicalAllowanceType    = structure?.medicalAllowanceType    || 'Flat';
    const otherAllowancesType     = structure?.otherAllowancesType     || 'Flat';

    const pfPercent       = structure?.pfPercent               ?? 12;
    const esiPercent      = structure?.esiPercent              ?? 0.75;
    const esiThreshold    = structure?.esiThreshold            ?? 21000;
    const profTax         = structure?.professionalTax         ?? 200;
    const tds             = structure?.tds                     ?? 0;

    // Earnings (calculate dynamically based on Flat vs Percentage type)
    const hra              = hraType === 'Percentage' ? Math.round(basicSalary * hraPercent / 100) : hraPercent;
    const da               = daType === 'Percentage' ? Math.round(basicSalary * daPercent / 100) : daPercent;
    const specialAllowance = specialAllowanceType === 'Percentage' ? Math.round(basicSalary * specialPercent / 100) : specialPercent;
    const conveyance       = conveyanceAllowanceType === 'Percentage' ? Math.round(basicSalary * conveyanceVal / 100) : conveyanceVal;
    const medical          = medicalAllowanceType === 'Percentage' ? Math.round(basicSalary * medicalVal / 100) : medicalVal;
    const other            = otherAllowancesType === 'Percentage' ? Math.round(basicSalary * otherAllowances / 100) : otherAllowances;

    const grossEarnings   = basicSalary + hra + da + conveyance + medical + specialAllowance + other;

    // Deductions
    const pf              = Math.round(basicSalary * pfPercent / 100);
    const esi             = grossEarnings <= esiThreshold
      ? Math.round(grossEarnings * esiPercent / 100)
      : 0;
    const professionalTax = grossEarnings > 15000 ? profTax : 0;

    return {
      hra,
      da,
      conveyanceAllowance: conveyance,
      medicalAllowance: medical,
      specialAllowance,
      otherAllowances: other,
      grossEarnings,
      pf,
      esi,
      professionalTax,
      tds,
    };
  }
}
