import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "../../lib/api";

export type BiometricEnrollmentStatus =
  | "NOT_ENROLLED"
  | "PENDING"
  | "ENROLLED"
  | "FAILED";

export interface BiometricEnrollmentCandidate {
  _id: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  email: string;
  biometricId?: string | null;
  biometricDeviceSN?: string | null;
  biometricEnrollmentStatus: BiometricEnrollmentStatus;
  biometricEnrolledAt?: string | null;
  biometricEnrollmentSource?: "ADMIN_MAPPING" | "DEVICE" | null;
  biometricEnrollmentNotes?: string | null;
}

export interface BiometricEnrollmentPrompt {
  enrollNo: string;
  blockedCount: number;
  lastBlockedAt: string;
  reasons: string[];
  targetDeviceSN?: string | null;
}

export interface BiometricDevice {
  _id: string;
  serialNumber: string;
  deviceName?: string;
  location?: string;
  company: { _id: string; name: string; code?: string } | string;
  branch?: { _id: string; name: string; code?: string } | string | null;
  isActive: boolean;
  lastSeenAt?: string;
  lastPunchAt?: string;
  totalPunchesToday?: number;
  notes?: string;
  linkedEmployeesCount?: number;
  isUsersLinked?: boolean;
}

export interface DeviceRegisterPayload {
  serialNumber: string;
  deviceName?: string;
  location?: string;
  branch?: string;
  notes?: string;
  linkAllEmployees?: boolean;
}

type CandidateParams = {
  page: number;
  limit: number;
  status?: string;
  search?: string;
};

const biometricKeys = {
  all: ["biometric-enrollment"] as const,
  candidates: (params: CandidateParams) =>
    [...biometricKeys.all, "candidates", params] as const,
  prompts: () => [...biometricKeys.all, "prompts"] as const,
  devices: (branch?: string) => [...biometricKeys.all, "devices", branch || "all"] as const,
  branchDropdown: () => [...biometricKeys.all, "branch-dropdown"] as const,
};

const fetchCandidates = async (params: CandidateParams) => {
  const queryParams = new URLSearchParams({
    page: String(params.page),
    limit: String(params.limit),
    ...(params.status ? { status: params.status } : {}),
    ...(params.search ? { search: params.search } : {}),
  });

  const response = await api.get(
    `/biometric/enrollment/candidates?${queryParams.toString()}`
  );
  const payload = response.data?.data ?? {};
  return {
    employees: (payload.employees || []) as BiometricEnrollmentCandidate[],
    total: Number(payload.total || 0),
    page: Number(payload.page || params.page),
    totalPages: Number(payload.totalPages || 0),
  };
};

const fetchPrompts = async () => {
  const response = await api.get("/biometric/enrollment/prompts");
  return (response.data?.data || []) as BiometricEnrollmentPrompt[];
};

const fetchDevices = async (branch?: string) => {
  const queryParams = new URLSearchParams();
  if (branch) queryParams.set("branch", branch);
  const suffix = queryParams.toString() ? `?${queryParams.toString()}` : "";
  const response = await api.get(`/biometric/devices${suffix}`);
  return (response.data?.data || []) as BiometricDevice[];
};

const fetchBranchDropdown = async () => {
  const response = await api.get("/branches/dropdown");
  const branches = (response.data?.data || []) as Array<{ _id: string; name: string }>;
  return branches.map((branch) => ({ value: branch._id, label: branch.name }));
};

export const useBiometricEnrollmentApi = (params: CandidateParams, selectedBranch?: string) => {
  const queryClient = useQueryClient();

  const candidatesQuery = useQuery({
    queryKey: biometricKeys.candidates(params),
    queryFn: () => fetchCandidates(params),
  });

  const promptsQuery = useQuery({
    queryKey: biometricKeys.prompts(),
    queryFn: fetchPrompts,
  });

  const devicesQuery = useQuery({
    queryKey: biometricKeys.devices(selectedBranch),
    queryFn: () => fetchDevices(selectedBranch),
  });

  const branchesDropdownQuery = useQuery({
    queryKey: biometricKeys.branchDropdown(),
    queryFn: fetchBranchDropdown,
  });

  const invalidateBiometricQueries = () =>
    queryClient.invalidateQueries({ queryKey: biometricKeys.all });

  const mapEnrollmentMutation = useMutation({
    mutationFn: (payload: {
      employeeId: string;
      biometricId: string;
      biometricDeviceSN?: string;
      notes?: string;
    }) =>
      api.patch(`/biometric/enrollment/${payload.employeeId}/map`, {
        biometricId: payload.biometricId,
        biometricDeviceSN: payload.biometricDeviceSN,
        notes: payload.notes,
      }),
    onSuccess: invalidateBiometricQueries,
  });

  const updateEnrollmentStatusMutation = useMutation({
    mutationFn: (payload: {
      employeeId: string;
      status: BiometricEnrollmentStatus;
      source?: "ADMIN_MAPPING" | "DEVICE";
      notes?: string;
    }) =>
      api.patch(`/biometric/enrollment/${payload.employeeId}/status`, {
        status: payload.status,
        source: payload.source,
        notes: payload.notes,
      }),
    onSuccess: invalidateBiometricQueries,
  });

  const resolvePromptMutation = useMutation({
    mutationFn: (payload: {
      enrollNo: string;
      employeeId: string;
      biometricDeviceSN?: string;
      notes?: string;
    }) =>
      api.post(`/biometric/enrollment/prompts/${payload.enrollNo}/resolve`, {
        employeeId: payload.employeeId,
        biometricDeviceSN: payload.biometricDeviceSN,
        notes: payload.notes,
        reprocess: true,
      }),
    onSuccess: invalidateBiometricQueries,
  });

  const registerDeviceMutation = useMutation({
    mutationFn: (payload: DeviceRegisterPayload) =>
      api.post("/biometric/devices", {
        serialNumber: payload.serialNumber,
        deviceName: payload.deviceName,
        location: payload.location,
        branch: payload.branch || null,
        notes: payload.notes,
        linkAllEmployees: payload.linkAllEmployees ?? true,
      }),
    onSuccess: invalidateBiometricQueries,
  });

  const deleteDeviceMutation = useMutation({
    mutationFn: (deviceId: string) =>
      api.delete(`/biometric/devices/${deviceId}`),
    onSuccess: invalidateBiometricQueries,
  });

  return useMemo(
    () => ({
      candidatesQuery,
      promptsQuery,
      devicesQuery,
      branchesDropdownQuery,
      mapEnrollmentMutation,
      updateEnrollmentStatusMutation,
      resolvePromptMutation,
      registerDeviceMutation,
      deleteDeviceMutation,
    }),
    [
      candidatesQuery,
      promptsQuery,
      devicesQuery,
      branchesDropdownQuery,
      mapEnrollmentMutation,
      updateEnrollmentStatusMutation,
      resolvePromptMutation,
      registerDeviceMutation,
      deleteDeviceMutation,
    ]
  );
};

