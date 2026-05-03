import { Types, Document, Model } from "mongoose";

export interface IEmployeeDocument extends Document {
  _id: Types.ObjectId;

  employeeId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dateOfBirth?: Date;
  gender?: "male" | "female" | "other";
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
  geofenceEnabled: boolean;
  joiningDate: Date;
  dateOfJoining: Date;    
  dateOfLeaving?: Date;
  employmentType: "full-time" | "part-time" | "contract" | "intern";
  probationEndDate?: Date;
  salary: {
    basic: number;
    hra: number;
    conveyance: number;
    medical: number;
    special: number;
    gross: number;
  };
  basicSalary: number;
  bankDetails?: {
    bankName: string;
    accountNumber: string;
    ifscCode: string;
    panNumber: string;
  };

  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  panNumber?: string;
  leaveBalance: Record<string, number>;
  address?: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
  user?: Types.ObjectId;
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
  gender?: "male" | "female" | "other";
  branch?: string;
  department: string;
  designation: string;
  shift?: string;
  workShift?: string;
  reportingManager?: string;
  dateOfJoining: string;
  employmentType: "full-time" | "part-time" | "contract" | "intern";
  geofenceEnabled?: boolean;
  salary: {
    basic: number;
    hra: number;
    conveyance: number;
    medical: number;
    special: number;
  };
  basicSalary?: number;
  bankDetails?: {
    bankName: string;
    accountNumber: string;
    ifscCode: string;
    panNumber: string;
  };
  bankName?: string;
  accountNumber?: string;
  address?: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
  leaveBalance?: Record<string, number>;
  createUserAccount?: boolean;
  userPassword?: string;
}

export interface IUpdateEmployeeInput {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  gender?: "male" | "female" | "other";
  department?: string;
  designation?: string;
  shift?: string;
  workShift?: string;
  reportingManager?: string;
  employmentType?: "full-time" | "part-time" | "contract" | "intern";
  geofenceEnabled?: boolean;
  salary?: Partial<ICreateEmployeeInput["salary"]>;
  basicSalary?: number;
  bankDetails?: Partial<NonNullable<ICreateEmployeeInput["bankDetails"]>>;
  bankName?: string;
  accountNumber?: string;
  address?: Partial<NonNullable<ICreateEmployeeInput["address"]>>;
  leaveBalance?: Record<string, number>;
  isActive?: boolean;
}

export interface IEmployeeListFilter {
  branch?: string;
  department?: string;
  designation?: string;
  employmentType?: string;
  isActive?: boolean;
  search?: string;
}