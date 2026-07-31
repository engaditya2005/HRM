import type { Role } from '../constants/roles';

export type EntityRef<T> = string | T;
export type NullableEntityRef<T> = EntityRef<T> | null | undefined;

export interface RefObject {
  _id: string;
}

export const getRefId = <T extends RefObject>(value: NullableEntityRef<T>): string | undefined => {
  if (!value) return undefined;
  return typeof value === 'string' ? value : value._id;
};

// // Common types
// export interface PaginatedResponse<T> {
//   success: boolean;
//   message: string;
//   data: {
//     data: T[];
//     pagination: {
//       page: number;
//       limit: number;
//       total: number;
//       totalPages: number;
//     };
//   };
// }

// export interface ApiResponse<T> {
//   success: boolean;
//   message: string;
//   data: T;
// }

// // Employee types
// export interface Employee {
//   _id: string;
//   employeeId: string;
//   firstName: string;
//   lastName: string;
//   email: string;
//   phone: string;
//   alternatePhone?: string;
//   gender: 'Male' | 'Female' | 'Other';
//   dateOfBirth?: string;
//   maritalStatus?: 'Single' | 'Married' | 'Divorced' | 'Widowed';
//   bloodGroup?: string;
//   company?: Company;
//   branch?: Branch;
//   department?: Department;
//   designation?: Designation;
//   joiningDate: string;
//   basicSalary: number;
//   employmentType: 'Full-Time' | 'Part-Time' | 'Contract' | 'Intern' | 'Probation';
//   employmentStatus?: 'Active' | 'Resigned' | 'Terminated' | 'On-Notice' | 'Absconding';
//   currentAddress?: {
//     street?: string;
//     city?: string;
//     state?: string;
//     country?: string;
//     pincode?: string;
//   };
//   permanentAddress?: {
//     street?: string;
//     city?: string;
//     state?: string;
//     country?: string;
//     pincode?: string;
//   };
//   emergencyContact?: {
//     name?: string;
//     relationship?: string;
//     phone?: string;
//   };
//   isActive: boolean;
//   createdAt: string;
//   updatedAt: string;
// }

// // Company types
// export interface Company {
//   _id: string;
//   name: string;
//   code: string;
//   email?: string;
//   phone?: string;
//   address?: string;
//   latitude?: number;
//   longitude?: number;
//   logo?: string;
//   isActive: boolean;
//   createdAt: string;
// }

// // Branch types
// export interface Branch {
//   _id: string;
//   name: string;
//   code: string;
//   company: string | Company;
//   address?: string;
//   phone?: string;
//   email?: string;
//   adminRole?: "JUNIOR_ADMIN" | "HR";
//   isHeadOffice?: boolean;
//   isActive: boolean;
// }

// // Department types
// export interface Department {
//   _id: string;
//   name: string;
//   code: string;
//   company?: string | Company;
//   branch?: string | Branch;
//   description?: string;
//   isActive: boolean;
// }

// // Designation types
// export interface Designation {
//   _id: string;
//   title: string;
//   code: string;
//   company?: string | Company;
//   department?: string | Department;
//   level?: number;
//   description?: string;
//   isActive: boolean;
// }

// // Attendance types
// export interface Attendance {
//   _id: string;
//   employee: Employee;
//   date: string;
//   checkIn?: string;
//   checkOut?: string;
//   status: 'Present' | 'Absent' | 'Half-Day' | 'Late' | 'On-Leave' | 'Holiday' | 'Week-Off';
//   workingHours?: number;
//   totalHours?: number;
//   overtime?: number;
//   checkInLocation?: {
//     latitude: number;
//     longitude: number;
//     address?: string;
//   };
//   checkOutLocation?: {
//     latitude: number;
//     longitude: number;
//     address?: string;
//   };
//   checkInMethod?: 'Mobile' | 'Biometric' | 'Web' | 'Manual';
//   checkOutMethod?: 'Mobile' | 'Biometric' | 'Web' | 'Manual';
//   notes?: string;
//   createdAt: string;
// }

// // Leave Type (admin-created)
// export interface LeaveType {
//   _id: string;
//   company: string | Company;
//   name: string;
//   code: string;
//   totalLeaves: number;
//   description?: string;
//   applicableBranches: (string | Branch)[];
//   isAllBranches: boolean;
//   status: 'Active' | 'Inactive';
//   createdAt: string;
// }

// // Employee Leave Balance
// export interface EmployeeLeaveBalance {
//   _id: string;
//   employee: string | Employee;
//   company: string | Company;
//   branch?: string | Branch;
//   leaveType: LeaveType;
//   year: number;
//   totalLeaves: number;
//   usedLeaves: number;
//   remainingLeaves: number;
// }

// // Leave Application
// export interface Leave {
//   _id: string;
//   employee: Employee;
//   leaveType: LeaveType | string;
//   leaveTypeName?: string;
//   startDate: string;
//   endDate: string;
//   totalDays: number;
//   reason: string;
//   status: 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';
//   approvedBy?: string;
//   rejectionReason?: string;
//   approvalComment?: string;
//   isHalfDay?: boolean;
//   halfDayType?: 'First-Half' | 'Second-Half';
//   createdAt: string;
// }

// // Payroll types
// export interface Payroll {
//   _id: string;
//   employee: Employee;
//   month: number;
//   year: number;
//   basicSalary: number;
//   earnings: {
//     hra?: number;
//     conveyance?: number;
//     medical?: number;
//     special?: number;
//     bonus?: number;
//     overtime?: number;
//     other?: number;
//   };
//   deductions: {
//     pf?: number;
//     esi?: number;
//     professionalTax?: number;
//     tds?: number;
//     loanRecovery?: number;
//     other?: number;
//   };
//   grossSalary: number;
//   totalDeductions: number;
//   netSalary: number;
//   status: 'Draft' | 'Pending' | 'Approved' | 'Paid';
//   paymentMethod?: 'Bank Transfer' | 'Cash' | 'Cheque';
//   paymentDate?: string;
//   transactionId?: string;
//   createdAt: string;
// }

// // User types
// export interface User {
//   _id: string;
//   name: string;
//   email: string;
//   role: 'SUPER_ADMIN' | 'ADMIN' | 'BRANCH_ADMIN' | 'JUNIOR_ADMIN' | 'HR' | 'MANAGER' | 'EMPLOYEE';
//   company?: Company;
//   branch?: Branch;
//   employee?: Employee;
//   permissions?: string[];
//   isActive: boolean;
//   isDeleted?: boolean;
//   createdAt: string;
// }

// // Shift types
// export interface Shift {
//   _id: string;
//   company: string | Company;
//   branch?: string | Branch;
//   name: string;
//   code: string;
//   description?: string;
//   startTime: string;
//   endTime: string;
//   gracePeriodMinutes: number;
//   breakDurationMinutes: number;
//   weeklyOff: string[];
//   isNightShift: boolean;
//   isDefault: boolean;
//   isActive: boolean;
//   createdAt: string;
// }

// // Roster types
// export interface Roster {
//   _id: string;
//   company: string | Company;
//   branch?: string | Branch;
//   employee: Employee;
//   shift?: Shift;
//   rosterDate: string;
//   status: 'Scheduled' | 'Week-Off' | 'On-Leave' | 'Holiday';
//   notes?: string;
//   isPublished: boolean;
//   createdAt: string;
// }

// // Dashboard types
// export interface DashboardStats {
//   totalEmployees: number;
//   totalDepartments: number;
//   totalCompanies?: number;
//   presentToday: number;
//   absentToday: number;
//   onLeaveToday: number;
//   pendingLeaves: number;
//   totalPayroll?: number;
// }
// Common types
export interface PaginatedResponse<T> {
  success: boolean;
  message: string;
  data: {
    data: T[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  };
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

// Employee types
export interface Employee {
  _id: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  alternatePhone?: string;
  gender?: 'male' | 'female' | 'other' | 'Male' | 'Female' | 'Other';
  dateOfBirth?: string;
  maritalStatus?: 'Single' | 'Married' | 'Divorced' | 'Widowed';
  bloodGroup?: string;
  company?: EntityRef<Company>;
  branch?: EntityRef<Branch>;
  department?: EntityRef<Department>;
  designation?: EntityRef<Designation>;
  joiningDate?: string;
  dateOfJoining?: string;
  basicSalary?: number;
  employmentType?: 'full-time' | 'part-time' | 'contract' | 'intern' | 'Full-Time' | 'Part-Time' | 'Contract' | 'Intern' | 'Probation';
  employmentStatus?: 'Active' | 'Resigned' | 'Terminated' | 'On-Notice' | 'Absconding';
  isOfferAccepted?: boolean;
  showOfferLetter?: boolean;
  showJoiningLetter?: boolean;
  probationPeriod?: string;
  currentAddress?: {
    street?: string;
    city?: string;
    state?: string;
    country?: string;
    pincode?: string;
  };
  permanentAddress?: {
    street?: string;
    city?: string;
    state?: string;
    country?: string;
    pincode?: string;
  };
  emergencyContact?: {
    name?: string;
    relationship?: string;
    phone?: string;
  };
  salary?: {
    basic: number;
    hra?: number;
    conveyance?: number;
    medical?: number;
    special?: number;
    gross: number;
  };
  bankDetails?: {
    beneficiaryName?: string;
    bankName?: string;
    branchName?: string;
    accountNumber?: string;
    ifscCode?: string;
    panNumber?: string;
  };
  address?: {
    street?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    country?: string;
  };
  beneficiaryName?: string;
  bankName?: string;
  branchName?: string;
  accountNumber?: string;
  ifscCode?: string;
  panNumber?: string;
  isActive: boolean;
  ctc?: number;
  salaryType?: string;
  salaryStructureId?: string;
  employerPF?: string;
  employerPFIncluded?: boolean;
  employerESI?: string;
  employerESIIncluded?: boolean;
  employerEDLI?: string;
  employerLWF?: string;
  employeePF?: string;
  employeeESI?: string;
  employeePT?: string;
  employeeLWF?: string;
  employeeTDS?: string;
  customDeductions?: { name: string; calculation: string; amount: number }[];
  salaryEffectiveDate?: string;
  uanNumber?: string | null;   // Universal Account Number (EPFO - PF)
  esicNumber?: string | null;  // ESIC IP / Dispensary Number
  createdAt: string;
  updatedAt: string;
}

// Company types
export interface Company {
  _id: string;
  name: string;
  code: string;
  email?: string;
  phone?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  logo?: string;
  isDeleted?: boolean;
  isActive: boolean;
  createdAt: string;
}

// Branch types
export interface Branch {
  _id: string;
  name: string;
  code: string;
  company: EntityRef<Company>;
  address?: string;
  phone?: string;
  email?: string;
  adminRole?: "JUNIOR_ADMIN" | "HR";
  latitude?: number;
  longitude?: number;
  radius?: number;
  isDeleted?: boolean;
  isHeadOffice?: boolean;
  isActive: boolean;
}

// Department types
export interface Department {
  _id: string;
  name: string;
  code: string;
  company?: EntityRef<Company>;
  branch?: EntityRef<Branch>;
  description?: string;
  isActive: boolean;
}

// Designation types
export interface Designation {
  _id: string;
  title: string;
  code: string;
  company?: EntityRef<Company>;
  department?: EntityRef<Department>;
  level?: number;
  description?: string;
  isActive: boolean;
}

// Attendance types
export interface Punch {
  punchType: 'IN' | 'OUT';
  time: string;
  location?: {
    latitude: number;
    longitude: number;
    address?: string;
  };
  method?: string;
  note?: string;
}

export interface Attendance {
  _id: string;
  employee: EntityRef<Employee>;
  employeeName?: string;
  employeeCode?: string;
  company?: EntityRef<Company>;
  branch?: EntityRef<Branch>;
  department?: EntityRef<Department>;
  date: string;
  checkIn?: string;
  checkOut?: string;
  status: 'Present' | 'Absent' | 'Half-Day' | 'Late' | 'On-Leave' | 'Holiday' | 'Week-Off' | 'MCO';
  workingHours?: number;
  totalHours?: number;
  overtime?: number;
  checkInLocation?: {
    latitude: number;
    longitude: number;
    address?: string;
  };
  checkOutLocation?: {
    latitude: number;
    longitude: number;
    address?: string;
  };
  checkInMethod?: 'Mobile' | 'Biometric' | 'Web' | 'Manual';
  checkOutMethod?: 'Mobile' | 'Biometric' | 'Web' | 'Manual';
  notes?: string;
  punches?: Punch[];
  breakDuration?: number;
  manualStatusOverride?: boolean;
  otStatus?: 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';
  otApprovedHours?: number;
  otApprovedBy?: string;
  otNotes?: string;
  createdAt: string;
}

// Leave Type (admin-created)
export interface LeaveType {
  _id: string;
  company: EntityRef<Company>;
  name: string;
  code: string;
  totalLeaves: number;
  description?: string;
  applicableBranches: EntityRef<Branch>[];
  isAllBranches: boolean;
  status: 'Active' | 'Inactive';
  monthlyAccrual: number;
  monthlyCap: number | null;
  sandwichRule: boolean;
  allowNegativeBalance: boolean;
  carryForward: boolean;
  maxCarryForward: number | null;
  isPaid: boolean;
  isProRata?: boolean;
  allowDuringProbation?: boolean;
  minDaysPerRequest?: number;
  waitingPeriodMonths?: number;
  isCompOff?: boolean;
  compOffExpiryDays?: number;
  createdAt: string;
}

// Employee Leave Balance
export interface EmployeeLeaveBalance {
  _id: string;
  employee: EntityRef<Employee>;
  company: EntityRef<Company>;
  branch?: EntityRef<Branch>;
  leaveType: EntityRef<LeaveType>;
  year: number;
  totalLeaves: number;
  usedLeaves: number;
  remainingLeaves: number;
}

// Leave Application
export interface Leave {
  _id: string;
  employee: EntityRef<Employee>;
  leaveType: EntityRef<LeaveType>;
  company?: EntityRef<Company>;
  branch?: EntityRef<Branch>;
  leaveTypeName?: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';
  approvedBy?: string;
  rejectionReason?: string;
  approvalComment?: string;
  isHalfDay?: boolean;
  halfDayType?: 'First-Half' | 'Second-Half';
  isLWP?: boolean;
  lwpDays?: number;
  adminOverride?: boolean;
  createdAt: string;
}

// Payroll types
export interface Payroll {
  _id: string;
  employee: EntityRef<Employee>;
  company?: EntityRef<Company>;
  branch?: EntityRef<Branch>;
  month: number;
  year: number;
  basicSalary: number;
  hra?: number;
  da?: number;
  conveyanceAllowance?: number;
  medicalAllowance?: number;
  specialAllowance?: number;
  otherAllowances?: number;
  overtime?: number;
  bonus?: number;
  incentive?: number;
  grossEarnings?: number;
  pf?: number;
  esi?: number;
  professionalTax?: number;
  tds?: number;
  loanDeduction?: number;
  advanceDeduction?: number;
  otherDeductions?: number;
  totalWorkingDays?: number;
  daysWorked?: number;
  lop?: number;
  paidLeaves?: number;
  holidays?: number;
  expenseReimbursement?: number;
  customEarnings?: { name: string; amount: number }[];
  earnings: {
    hra?: number;
    conveyance?: number;
    medical?: number;
    special?: number;
    bonus?: number;
    overtime?: number;
    other?: number;
  };
  deductions: {
    pf?: number;
    esi?: number;
    professionalTax?: number;
    tds?: number;
    loanRecovery?: number;
    other?: number;
  };
  grossSalary: number;
  totalDeductions: number;
  netSalary: number;
  status?: 'Draft' | 'Pending' | 'Approved' | 'Paid';
  paymentStatus?: 'Pending' | 'Processing' | 'Paid' | 'Failed';
  paymentMethod?: 'Bank Transfer' | 'Cash' | 'Cheque';
  paymentDate?: string;
  transactionId?: string;
  createdAt: string;
}

// SalaryStructure type
export interface SalaryStructure {
  _id: string;
  name: string;
  company: EntityRef<Company>;
  branch?: EntityRef<Branch>;
  hraPercent: number;
  daPercent: number;
  specialAllowancePercent: number;
  conveyanceAllowance: number;
  medicalAllowance: number;
  otherAllowances: number;
  hraType?: 'Flat' | 'Percentage';
  daType?: 'Flat' | 'Percentage';
  specialAllowanceType?: 'Flat' | 'Percentage';
  conveyanceAllowanceType?: 'Flat' | 'Percentage';
  medicalAllowanceType?: 'Flat' | 'Percentage';
  otherAllowancesType?: 'Flat' | 'Percentage';
  customAllowances?: {
    name: string;
    amount: number;
    type: 'Flat' | 'Percentage';
  }[];
  pfPercent: number;
  esiPercent: number;
  esiThreshold: number;
  professionalTax: number;
  professionalTaxState?: string;
  tds: number;
  isDefault: boolean;
  isActive: boolean;
  description?: string;
  createdBy?: EntityRef<User>;
  createdAt: string;
  updatedAt: string;
}

// User types
export interface User {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: Role;
  roleLabel?: string;
  company?: EntityRef<Company>;
  branch?: EntityRef<Branch>;
  employee?: EntityRef<Employee>;
  adminRole?: string | { _id: string; name: string; permissions?: string[]; isActive?: boolean } | null;
  permissions?: string[];
  isActive: boolean;
  isDeleted?: boolean;
  createdAt: string;
}

export interface AdminRole {
  _id: string;
  name: string;
  description?: string;
  permissions: string[];
  company?: EntityRef<Company> | null;
  isActive: boolean;
  isDeleted?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AttendancePunch {
  _id: string;
  employee: EntityRef<Employee>;
  company: EntityRef<Company>;
  branch?: EntityRef<Branch>;
  date: string;
  timestamp: string;
  type: 'IN' | 'OUT';
  punchIndex: number;
  location?: {
    latitude: number;
    longitude: number;
    address?: string;
  };
  method?: 'Web' | 'Mobile' | 'Biometric' | 'Manual';
  isManual?: boolean;
  manualReason?: string;
  createdBy?: EntityRef<User>;
  createdAt?: string;
  updatedAt?: string;
}

// Shift types
export interface Shift {
  _id: string;
  company: EntityRef<Company>;
  branch?: EntityRef<Branch>;
  name: string;
  code: string;
  description?: string;
  startTime: string;
  endTime: string;
  gracePeriodMinutes: number;
  breakDurationMinutes: number;
  weeklyOff: string[];
  isNightShift: boolean;
  isDefault: boolean;
  isActive: boolean;
  type?: 'Regular' | 'Break';
  slots?: { startTime: string; endTime: string }[];
  earlyCheckInAllowed: number;
  lateCheckOutAllowed: number;
  createdAt: string;
}

// Roster types
export interface Roster {
  _id: string;
  company: EntityRef<Company>;
  branch?: EntityRef<Branch>;
  employee: EntityRef<Employee>;
  shift?: EntityRef<Shift>;
  rosterDate: string;
  status: 'Scheduled' | 'Week-Off' | 'On-Leave' | 'Holiday';
  notes?: string;
  isPublished: boolean;
  createdAt: string;
}

// Dashboard types
export interface DashboardStats {
  totalEmployees: number;
  totalDepartments: number;
  totalCompanies?: number;
  presentToday: number;
  absentToday: number;
  onLeaveToday: number;
  pendingLeaves: number;
  totalPayroll?: number;
}
