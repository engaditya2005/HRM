import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "../../lib/api";
import type { Employee } from "../../types";

type EmployeeListParams = {
  page: number;
  limit: number;
  search?: string;
  department?: string;
  status?: string;
  employmentType?: string;
};

type EmployeeListResult = {
  employees: Employee[];
  total: number;
  page: number;
  totalPages: number;
  stats?: {
    active: number;
    fullTime: number;
    newThisMonth: number;
  };
};

type DropdownOption = {
  value: string;
  label: string;
};

const employeeKeys = {
  all: ["employees"] as const,
  list: (params: EmployeeListParams) => [...employeeKeys.all, "list", params] as const,
  departmentDropdown: () => [...employeeKeys.all, "department-dropdown"] as const,
  designationDropdown: () => [...employeeKeys.all, "designation-dropdown"] as const,
};

const fetchEmployees = async (params: EmployeeListParams): Promise<EmployeeListResult> => {
  const queryParams = new URLSearchParams({
    page: String(params.page),
    limit: String(params.limit),
    ...(params.search ? { search: params.search } : {}),
    ...(params.department ? { department: params.department } : {}),
    ...(params.status ? { isActive: params.status } : {}),
    ...(params.employmentType ? { employmentType: params.employmentType } : {}),
  });

  const response = await api.get(`/employees?${queryParams.toString()}`);
  const payload = response.data?.data;
  const pagination = response.data?.pagination;
  const meta = response.data?.meta;

  if (Array.isArray(payload?.employees)) {
    return {
      employees: payload.employees,
      total: Number(payload.total ?? 0),
      page: Number(payload.page ?? params.page),
      totalPages: Number(payload.totalPages ?? 0),
      stats: payload.stats || meta,
    };
  }

  if (Array.isArray(payload)) {
    return {
      employees: payload,
      total: pagination ? Number(pagination.total ?? payload.length) : payload.length,
      page: pagination ? Number(pagination.page ?? params.page) : params.page,
      totalPages: pagination ? Number(pagination.totalPages ?? 1) : 1,
      stats: meta,
    };
  }

  if (Array.isArray(payload?.data)) {
    return {
      employees: payload.data,
      total: Number(payload.total ?? payload.data.length),
      page: Number(payload.page ?? params.page),
      totalPages: Number(payload.totalPages ?? 1),
      stats: meta,
    };
  }

  return {
    employees: [],
    total: 0,
    page: params.page,
    totalPages: 0,
  };
};

const fetchDepartmentsDropdown = async (): Promise<DropdownOption[]> => {
  const response = await api.get("/departments/dropdown");
  const departments = (response.data?.data || []) as Array<{
    _id: string;
    name: string;
    code: string;
  }>;

  return departments.map((item) => ({
    value: item._id,
    label: `${item.name} (${item.code})`,
  }));
};

const fetchDesignationsDropdown = async (): Promise<DropdownOption[]> => {
  const response = await api.get("/designations/dropdown");
  const designations = (response.data?.data || []) as Array<{
    _id: string;
    title: string;
    code: string;
  }>;

  return designations.map((item) => ({
    value: item._id,
    label: `${item.title} (${item.code})`,
  }));
};

export const useEmployeeApi = (
  params: EmployeeListParams,
  options?: {
    dropdownsEnabled?: boolean;
  },
) => {
  const queryClient = useQueryClient();
  const dropdownsEnabled = options?.dropdownsEnabled ?? false;

  const employeesQuery = useQuery({
    queryKey: employeeKeys.list(params),
    queryFn: () => fetchEmployees(params),
  });

  const departmentsDropdownQuery = useQuery({
    queryKey: employeeKeys.departmentDropdown(),
    queryFn: fetchDepartmentsDropdown,
    enabled: dropdownsEnabled,
  });

  const designationsDropdownQuery = useQuery({
    queryKey: employeeKeys.designationDropdown(),
    queryFn: fetchDesignationsDropdown,
    enabled: dropdownsEnabled,
  });

  const invalidateEmployeeQueries = () =>
    queryClient.invalidateQueries({ queryKey: employeeKeys.all });

  const deleteEmployeeMutation = useMutation({
    mutationFn: (employeeId: string) => api.delete(`/employees/${employeeId}`),
    onSuccess: invalidateEmployeeQueries,
  });

  const resetUserPasswordMutation = useMutation({
    mutationFn: (payload: {
      userId: string;
      password: string;
      confirmPassword: string;
    }) =>
      api.put(`/users/${payload.userId}/reset-password`, {
        password: payload.password,
        confirmPassword: payload.confirmPassword,
      }),
  });

  const manualCheckInMutation = useMutation({
    mutationFn: (payload: {
      employeeId: string;
      checkInLocation?: { latitude: number; longitude: number };
    }) =>
      api.post("/attendance/manual-check-in", {
        employee: payload.employeeId,
        checkInLocation: payload.checkInLocation,
      }),
  });

  const manualCheckOutMutation = useMutation({
    mutationFn: (payload: {
      employeeId: string;
      checkOutLocation?: { latitude: number; longitude: number };
    }) =>
      api.post("/attendance/manual-check-out", {
        employee: payload.employeeId,
        checkOutLocation: payload.checkOutLocation,
      }),
  });

  const fetchEmployeeAttendanceByMonthMutation = useMutation({
    mutationFn: (payload: { employeeId: string; month: number; year: number }) =>
      api.get(`/attendance/employee/${payload.employeeId}?month=${payload.month}&year=${payload.year}`),
  });

  const findUserByEmployeeEmailMutation = useMutation({
    mutationFn: async (email: string) => {
      const normalizedEmail = email?.trim();
      if (!normalizedEmail) return null;
      const response = await api.get(`/users?search=${encodeURIComponent(normalizedEmail)}&limit=5`);
      const users = response.data?.data?.users || response.data?.data || [];
      if (!Array.isArray(users)) return null;
      const exact = users.find(
        (u: { email?: string }) => (u.email || "").toLowerCase() === normalizedEmail.toLowerCase(),
      );
      return exact || users[0] || null;
    },
  });

  const updateUserMutation = useMutation({
    mutationFn: (payload: { userId: string; body: Record<string, unknown> }) =>
      api.put(`/users/${payload.userId}`, payload.body),
    onSuccess: invalidateEmployeeQueries,
  });

  const patchEmployeeMutation = useMutation({
    mutationFn: (payload: { employeeId: string; body: Record<string, unknown> }) =>
      api.patch(`/employees/${payload.employeeId}`, payload.body),
    onSuccess: invalidateEmployeeQueries,
  });

  const createStaffMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.post("/branch-admin/create-staff", payload),
    onSuccess: invalidateEmployeeQueries,
  });

  const deleteStaffMutation = useMutation({
    mutationFn: (userId: string) => api.delete(`/users/${userId}`),
    onSuccess: invalidateEmployeeQueries,
  });

  return useMemo(
    () => ({
      employeesQuery,
      departmentsDropdownQuery,
      designationsDropdownQuery,
      deleteEmployeeMutation,
      resetUserPasswordMutation,
      manualCheckInMutation,
      manualCheckOutMutation,
      fetchEmployeeAttendanceByMonthMutation,
      findUserByEmployeeEmailMutation,
      updateUserMutation,
      patchEmployeeMutation,
      createStaffMutation,
      deleteStaffMutation,
    }),
    [
      employeesQuery,
      departmentsDropdownQuery,
      designationsDropdownQuery,
      deleteEmployeeMutation,
      resetUserPasswordMutation,
      manualCheckInMutation,
      manualCheckOutMutation,
      fetchEmployeeAttendanceByMonthMutation,
      findUserByEmployeeEmailMutation,
      updateUserMutation,
      patchEmployeeMutation,
      createStaffMutation,
      deleteStaffMutation,
    ],
  );
};

type EmployeeExtendedOptions = {
  employeeId?: string;
  dropdownsEnabled?: boolean;
  dashboardParams?: {
    month: number;
    year: number;
  };
};

type EmployeeSelfDashboardData = {
  profile: Employee;
  todayAttendance: unknown;
  todayShift: unknown;
  attendanceSummary: unknown;
  attendanceList: unknown[];
  leaveBalance: unknown[];
  recentLeaves: unknown[];
};

const fetchBranchesDropdown = async (): Promise<DropdownOption[]> => {
  const response = await api.get("/branches/dropdown");
  const branches = (response.data?.data || []) as Array<{
    _id: string;
    name: string;
  }>;

  return branches.map((item) => ({
    value: item._id,
    label: item.name,
  }));
};

const fetchEmployeeById = async (employeeId: string): Promise<Employee> => {
  const response = await api.get(`/employees/${employeeId}`);
  return response.data?.data;
};

const fetchEmployeeSelfDashboardData = async (params: {
  month: number;
  year: number;
}): Promise<EmployeeSelfDashboardData> => {
  const [profileRes, todayRes, attendanceRes, leavesRes, balanceRes] = await Promise.all([
    api.get("/employees/me"),
    api.get("/attendance/today").catch(() => ({ data: { data: null } })),
    api.get(`/attendance/my?month=${params.month}&year=${params.year}`),
    api.get(`/leaves/my?year=${params.year}`).catch(() => ({ data: { data: [] } })),
    api.get(`/leaves/balance?year=${params.year}`).catch(() => ({ data: { data: [] } })),
  ]);

  return {
    profile: profileRes.data?.data,
    todayAttendance: todayRes.data?.data?.attendance || null,
    todayShift: todayRes.data?.data?.shift || null,
    attendanceSummary: attendanceRes.data?.data?.summary || null,
    attendanceList: attendanceRes.data?.data?.attendances || [],
    recentLeaves: Array.isArray(leavesRes.data?.data) ? leavesRes.data.data.slice(0, 5) : [],
    leaveBalance: Array.isArray(balanceRes.data?.data) ? balanceRes.data.data : [],
  };
};

export const useEmployeeExtendedApi = (options?: EmployeeExtendedOptions) => {
  const queryClient = useQueryClient();
  const dropdownsEnabled = options?.dropdownsEnabled ?? false;
  const dashboardParams = options?.dashboardParams;

  const branchesDropdownQuery = useQuery({
    queryKey: [...employeeKeys.all, "branch-dropdown"],
    queryFn: fetchBranchesDropdown,
    enabled: dropdownsEnabled,
  });

  const employeeByIdQuery = useQuery({
    queryKey: options?.employeeId
      ? [...employeeKeys.all, "detail", options.employeeId]
      : [...employeeKeys.all, "detail", "disabled"],
    queryFn: () => fetchEmployeeById(options?.employeeId as string),
    enabled: Boolean(options?.employeeId),
  });

  const createEmployeeMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.post("/employees", payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: employeeKeys.all }),
  });

  const updateEmployeeMutation = useMutation({
    mutationFn: (payload: { employeeId: string; body: Record<string, unknown> }) =>
      api.put(`/employees/${payload.employeeId}`, payload.body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: employeeKeys.all }),
  });

  const checkInMutation = useMutation({
    mutationFn: (payload: {
      checkInMethod: string;
      checkInLocation?: { latitude: number; longitude: number };
    }) => api.post("/attendance/check-in", payload),
  });

  const checkOutMutation = useMutation({
    mutationFn: (payload: {
      checkOutMethod: string;
      checkOutLocation?: { latitude: number; longitude: number };
    }) => api.post("/attendance/check-out", payload),
  });

  const breakInMutation = useMutation({
    mutationFn: () => api.post("/attendance/break-in", {}),
  });

  const breakOutMutation = useMutation({
    mutationFn: () => api.post("/attendance/break-out", {}),
  });

  const dashboardDataMutation = useMutation({
    mutationFn: fetchEmployeeSelfDashboardData,
  });

  const dashboardDataQuery = useQuery({
    queryKey: [
      ...employeeKeys.all,
      "self-dashboard",
      dashboardParams?.month ?? null,
      dashboardParams?.year ?? null,
    ],
    queryFn: () => fetchEmployeeSelfDashboardData(dashboardParams as { month: number; year: number }),
    enabled: Boolean(dashboardParams),
  });

  return useMemo(
    () => ({
      branchesDropdownQuery,
      employeeByIdQuery,
      createEmployeeMutation,
      updateEmployeeMutation,
      checkInMutation,
      checkOutMutation,
      breakInMutation,
      breakOutMutation,
      dashboardDataMutation,
      dashboardDataQuery,
    }),
    [
      branchesDropdownQuery,
      employeeByIdQuery,
      createEmployeeMutation,
      updateEmployeeMutation,
      checkInMutation,
      checkOutMutation,
      breakInMutation,
      breakOutMutation,
      dashboardDataMutation,
      dashboardDataQuery,
    ],
  );
};

