import { Types, Document, Model } from "mongoose";

export type BiometricEnrollmentStatus =
  | "NOT_ENROLLED"
  | "PENDING"
  | "ENROLLED"
  | "FAILED";

export type BiometricEnrollmentSource = "ADMIN_MAPPING" | "DEVICE";

export interface IEmployeeDocument extends Document {
  _id: Types.ObjectId;

  employeeId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dateOfBirth?: Date;
  gender?: "Male" | "Female" | "Others";
  avatar?: string;
  company: Types.ObjectId;
  branch?: Types.ObjectId;
  department: Types.ObjectId;
  designation: Types.ObjectId;
  reportingManager?: Types.ObjectId;
  shift?: Types.ObjectId;
  workShift?: Types.ObjectId | string | Record<string, any> | null;
  biometricId?: string | null;        // eSSL machine enroll number
  biometricDeviceSN?: string | null;  // eSSL machine serial number
  biometricEnrollmentStatus: BiometricEnrollmentStatus;
  biometricEnrolledAt?: Date | null;
  biometricEnrollmentSource?: BiometricEnrollmentSource | null;
  biometricEnrollmentNotes?: string | null;
  geofenceEnabled: boolean;
  webAttendanceEnabled: boolean;
  biometricAttendanceEnabled: boolean;
  isOfferAccepted: boolean;
  joiningDate: Date;
  dateOfJoining: Date;    
  dateOfLeaving?: Date;
  employmentType: "full-time" | "part-time" | "contract" | "intern";
  probationEndDate?: Date;
  probationPeriod?: string;
  salary: {
    basic: number;
    hra: number;
    conveyance: number;
    medical: number;
    special: number;
    gross: number;
  };
  basicSalary: number;
  ctc?: number;
  bankDetails?: {
    beneficiaryName?: string;
    bankName?: string;
    branchName?: string;
    accountNumber?: string;
    ifscCode?: string;
    panNumber?: string;
  };

  beneficiaryName?: string;
  bankName?: string;
  branchName?: string;
  accountNumber?: string;
  ifscCode?: string;
  panNumber?: string;
  leaveBalance: Record<string, number>;
  address?: {
    street?: string;
    addressLine2?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    country?: string;
  };
  permanentAddress?: {
    street?: string;
    addressLine2?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    country?: string;
  };
  permanentAddressSameAsCurrent?: boolean;
  user?: Types.ObjectId;
  salaryType?: string;
  salaryStructureId?: Types.ObjectId | string;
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
  customEarnings?: { name: string; amount: number }[];
  salaryEffectiveDate?: string;
  uanNumber?: string;   // Universal Account Number (EPFO - PF)
  esicNumber?: string;  // ESIC Dispensary/IP Number (ESI)
  showOfferLetter: boolean;
  showJoiningLetter: boolean;
  customOfferLetterText?: string;
  customJoiningLetterText?: string;
  isActive: boolean;
  isDeleted: boolean;
  deletedAt?: Date;
  deletedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export interface IEmployeeModel extends Model<IEmployeeDocument> {
  findByTenant(tenantId: Types.ObjectId): Promise<IEmployeeDocument[]>;
}

export interface ICreateEmployeeInput {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dateOfBirth?: string;
  gender?: "Male" | "Female" | "Others";
  branch?: string;
  department: string;
  designation: string;
  shift?: string;
  workShift?: string;
  reportingManager?: string;
  dateOfJoining: string;
  employmentType: "full-time" | "part-time" | "contract" | "intern";
  geofenceEnabled?: boolean;
  webAttendanceEnabled?: boolean;
  biometricAttendanceEnabled?: boolean;
  salary: {
    basic: number;
    hra: number;
    conveyance: number;
    medical: number;
    special: number;
  };
  basicSalary?: number;
  ctc?: number;
  bankDetails?: {
    bankName: string;
    accountNumber: string;
    ifscCode: string;
    panNumber: string;
  };
  bankName?: string;
  accountNumber?: string;
  address?: {
    street?: string;
    addressLine2?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    country?: string;
  };
  permanentAddress?: {
    street?: string;
    addressLine2?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    country?: string;
  };
  permanentAddressSameAsCurrent?: boolean;
  leaveBalance?: Record<string, number>;
  createUserAccount?: boolean;
  userPassword?: string;
  biometricId?: string;
  biometricDeviceSN?: string;
  biometricEnrollmentStatus?: BiometricEnrollmentStatus;
  biometricEnrolledAt?: string;
  biometricEnrollmentSource?: BiometricEnrollmentSource;
  biometricEnrollmentNotes?: string;
  probationPeriod?: string;
  showOfferLetter?: boolean;
  showJoiningLetter?: boolean;
  customOfferLetterText?: string;
  customJoiningLetterText?: string;
}

export interface IUpdateEmployeeInput {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  gender?: "Male" | "Female" | "Others";
  department?: string;
  designation?: string;
  shift?: string;
  workShift?: string;
  reportingManager?: string;
  employmentType?: "full-time" | "part-time" | "contract" | "intern" | "Full-Time" | "Part-Time" | "Contract" | "Intern";
  geofenceEnabled?: boolean;
  webAttendanceEnabled?: boolean;
  biometricAttendanceEnabled?: boolean;
  isOfferAccepted?: boolean;
  joiningDate?: string;
  dateOfJoining?: string;
  salary?: Partial<ICreateEmployeeInput["salary"]>;
  basicSalary?: number;
  ctc?: number;
  bankDetails?: Partial<NonNullable<ICreateEmployeeInput["bankDetails"]>>;
  bankName?: string;
  accountNumber?: string;
  address?: {
    street?: string;
    addressLine2?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    country?: string;
  };
  permanentAddress?: {
    street?: string;
    addressLine2?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    country?: string;
  };
  permanentAddressSameAsCurrent?: boolean;
  leaveBalance?: Record<string, number>;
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
  customEarnings?: { name: string; amount: number }[];
  salaryEffectiveDate?: string;
  uanNumber?: string;
  esicNumber?: string;
  isActive?: boolean;
  biometricId?: string | null;
  biometricDeviceSN?: string | null;
  biometricEnrollmentStatus?: BiometricEnrollmentStatus;
  biometricEnrolledAt?: string | null;
  biometricEnrollmentSource?: BiometricEnrollmentSource | null;
  biometricEnrollmentNotes?: string | null;
  probationPeriod?: string;
  showOfferLetter?: boolean;
  showJoiningLetter?: boolean;
  customOfferLetterText?: string;
  customJoiningLetterText?: string;
}

export interface IEmployeeListFilter {
  branch?: string;
  department?: string;
  designation?: string;
  employmentType?: string;
  isActive?: boolean;
  isOfferAccepted?: boolean;
  search?: string;
}