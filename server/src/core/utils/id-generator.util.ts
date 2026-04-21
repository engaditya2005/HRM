
import Employee from "../../app/modules/employee/employee.model";
import { Types } from "mongoose";

export async function generateEmployeeId(
  companyId: string | Types.ObjectId
): Promise<string> {
  const year = new Date().getFullYear().toString().slice(-2);
  const prefix = `EMP${year}`;

  const latest = await Employee.findOne({
    company: new Types.ObjectId(companyId.toString()),
    employeeId: new RegExp(`^${prefix}`),
    isDeleted: false,
  })
    .sort({ employeeId: -1 })
    .select("employeeId")
    .lean()
    .exec();

  let nextNum = 1;

  if (latest?.employeeId?.startsWith(prefix)) {
    const currentNum = parseInt(latest.employeeId.replace(prefix, ""), 10);
    if (!isNaN(currentNum)) {
      nextNum = currentNum + 1;
    }
  }

  const candidateId = `${prefix}${nextNum.toString().padStart(4, "0")}`;

  const exists = await Employee.exists({
    company: new Types.ObjectId(companyId.toString()),
    employeeId: candidateId,
  });

  if (exists) {
    const retryId = `${prefix}${(nextNum + 1).toString().padStart(4, "0")}`;
    return retryId;
  }

  return candidateId;
}

export function generatePayrollRef(month: string): string {
  const random = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `PAY-${month.replace("-", "")}-${random}`;
}

export function generateLeaveRef(): string {
  const date = new Date().toISOString().split("T")[0].replace(/-/g, "");
  const random = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `LV-${date}-${random}`;
}