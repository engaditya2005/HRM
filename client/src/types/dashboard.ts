export type AttendanceDetail = {
  _id: string;
  checkIn?: string | Date | null;
  checkOut?: string | Date | null;
  status: string;
  employee?: {
    firstName?: string;
    lastName?: string;
    employeeId?: string;
  };
};

export type DashboardStatsPayload = {
  totalCompanies?: number;
  activeCompanies?: number;
  totalBranches?: number;
  totalEmployees?: number;
  totalCompanyAdmins?: number;
  totalBranchAdmins?: number;
  activeEmployees?: number;
  totalDepartments?: number;
  pendingLeaves?: number;
  todayAttendance?: {
    present?: number;
    absent?: number;
    onLeave?: number;
  };
};

export type DashboardAdminUser = {
  _id: string;
  name: string;
  email: string;
  isActive: boolean;
  avatar?: string;
  avatarUrl?: string;
  profileImage?: string;
  image?: string;
  company?:
    | string
    | {
        _id?: string;
        name?: string;
        code?: string;
        logo?: string;
        logoUrl?: string;
        image?: string;
      };
  branch?:
    | string
    | {
        _id?: string;
        name?: string;
        code?: string;
      };
};

export type DashboardPayload = {
  stats?: DashboardStatsPayload;
  recentCompanyAdmins?: DashboardAdminUser[];
  recentBranchAdmins?: DashboardAdminUser[];
  todayAttendanceDetails?: AttendanceDetail[];
};
