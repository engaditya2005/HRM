import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Calendar,
  Clock,
  LogIn,
  LogOut,
  Download,
  UserCheck,
  UserX,
  Coffee,
  Search,
  X,
  MapPin,
  MessageSquare,
  Users,
  CheckSquare,
} from "lucide-react";
import { format } from "date-fns";
import toast from "react-hot-toast";
import { Button, Card, Input, Badge, Table, Select, Modal } from "../../components/ui";
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "../../components/ui/tooltip";
import type { Attendance, Department, Employee, EntityRef } from "../../types";
import { useApiClient } from "../../hooks/useApiClient";
import { useAuthStore } from "../../store/authStore";
import { formatIstDate, formatIstTime } from "../../utils/timezone";
import { formatFullName, getInitials } from "../../utils/formatName";

type DepartmentItem = {
  _id: string;
  name: string;
};

type AttendanceRecord = Attendance & {
  employee: EntityRef<Employee>;
  employeeName?: string;
  employeeCode?: string;
  department?: EntityRef<Department>;
  breaks?: Array<{
    _id?: string;
    breakIn?: string;
    breakOut?: string;
    duration?: number;
  }>;
  totalBreakUsed?: number;
  shiftBreakAllowance?: number;
  breakDuration?: number;
  lateMinutes?: number;
  notes?: string;
  punches?: Array<{
    punchType: "IN" | "OUT";
    time: string;
  }>;
};

const AttendanceList = () => {
  const api = useApiClient();
  const { hasRole, user } = useAuthStore();
  const [attendances, setAttendances] = useState<AttendanceRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [todayAttendance, setTodayAttendance] =
    useState<AttendanceRecord | null>(null);
  const [filters, setFilters] = useState({
    startDate: format(new Date(), "yyyy-MM-dd"),
    endDate: format(new Date(), "yyyy-MM-dd"),
    status: "",
    department: "",
  });
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [checkInLoading, setCheckInLoading] = useState(false);
  const [checkOutLoading, setCheckOutLoading] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [statusChangeConfirm, setStatusChangeConfirm] = useState<{
    attendance: AttendanceRecord;
    newStatus: string;
  } | null>(null);
  const [reasonNote, setReasonNote] = useState("");

  const userRole = user?.role;
  const isEmployee = userRole === "EMPLOYEE";
  const canManageAttendance =
    userRole === "SUPER_ADMIN" ||
    userRole === "ADMIN" ||
    userRole === "JUNIOR_ADMIN" ||
    userRole === "BRANCH_ADMIN" ||
    userRole === "HR";
  const canSearchEmployee =
    userRole === "ADMIN" ||
    userRole === "JUNIOR_ADMIN" ||
    userRole === "BRANCH_ADMIN" ||
    userRole === "HR";
  const [employeeSearch, setEmployeeSearch] = useState("");

  // ── Overtime States ──
  const [isOvertimeEnabled, setIsOvertimeEnabled] = useState(false);
  const [activeTab, setActiveTab] = useState<"attendance" | "overtime">("attendance");
  const [overtimeRequests, setOvertimeRequests] = useState<any[]>([]);
  const [otFilter, setOtFilter] = useState<"PENDING" | "APPROVED" | "REJECTED">("PENDING");
  const [otPage, setOtPage] = useState(1);
  const [otTotalPages, setOtTotalPages] = useState(0);
  const [otLoading, setOtLoading] = useState(false);
  const [otActionModal, setOtActionModal] = useState<{
    open: boolean;
    action: "approve" | "reject";
    request: any | null;
  }>({ open: false, action: "approve", request: null });
  const [otApprovedHoursInput, setOtApprovedHoursInput] = useState<string>("");
  const [otManagerNotes, setOtManagerNotes] = useState<string>("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [stats, setStats] = useState({
    Present: 0,
    Absent: 0,
    Late: 0,
    "On-Leave": 0,
    MCO: 0,
  });
  const itemsPerPage = 15;

  // ── Bulk Mark Attendance State ──
  const [bulkModal, setBulkModal] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [allEmployees, setAllEmployees] = useState<{ _id: string; firstName: string; lastName: string; employeeId: string }[]>([]);
  const [bulkForm, setBulkForm] = useState({
    fromDate: "",
    toDate: "",
    status: "Present" as "Present" | "Absent" | "Half-Day" | "Late" | "On-Leave" | "Holiday" | "Week-Off",
    notes: "",
    selectedEmployeeIds: [] as string[],
  });
  const [empSearch, setEmpSearch] = useState("");

  const fetchAttendances = useCallback(async () => {
    setIsLoading(true);
    try {
      if (canManageAttendance) {
        const params = new URLSearchParams({
          startDate: filters.startDate,
          endDate: filters.endDate,
          page: String(currentPage),
          limit: String(itemsPerPage),
          ...(filters.status && { status: filters.status }),
          ...(filters.department && { department: filters.department }),
        });
        const response = await api.get(`/attendance?${params}`);
        const payload = response.data?.data;
        if (payload && payload.attendances) {
          setAttendances(payload.attendances);
          setTotalRecords(payload.total || 0);
          setTotalPages(payload.totalPages || 0);
          if (payload.stats) {
            setStats(payload.stats);
          }
        } else {
          const list = Array.isArray(payload) ? payload : [];
          setAttendances(list);
          setTotalRecords(list.length);
          setTotalPages(Math.ceil(list.length / itemsPerPage));
        }
      } else {
        const date = new Date(filters.startDate || new Date());
        const month = date.getMonth() + 1;
        const year = date.getFullYear();
        const response = await api.get(
          `/attendance/my?month=${month}&year=${year}`,
        );
        const list = response.data?.data?.attendances || [];
        setAttendances(list);
        setTotalRecords(list.length);
        setTotalPages(Math.ceil(list.length / itemsPerPage));

        // Client-side stats calculation for employee self-view
        const employeeStats = {
          Present: list.filter((a: any) => a.status === "Present").length,
          Absent: list.filter((a: any) => a.status === "Absent").length,
          Late: list.filter((a: any) => a.status === "Late").length,
          "On-Leave": list.filter((a: any) => a.status === "On-Leave").length,
          MCO: list.filter((a: any) => a.status === "MCO").length,
        };
        setStats(employeeStats);
      }
    } catch (error) {
      console.error("Failed to fetch attendance:", error);
    } finally {
      setIsLoading(false);
    }
  }, [
    api,
    filters.startDate,
    filters.endDate,
    filters.status,
    filters.department,
    canManageAttendance,
    currentPage,
  ]);

  const fetchDepartments = useCallback(async () => {
    try {
      const response = await api.get("/departments");
      const payload = response.data?.data;
      if (Array.isArray(payload?.departments)) {
        setDepartments(payload.departments);
      } else if (Array.isArray(payload)) {
        setDepartments(payload);
      }
    } catch (error) {
      console.error("Failed to fetch departments:", error);
    }
  }, [api]);

  const fetchAllEmployees = useCallback(async () => {
    try {
      const res = await api.get("/employees?limit=100&isActive=true");
      // ApiResponse.paginated sends array directly in res.data.data
      const raw = res.data?.data;
      const data = Array.isArray(raw) ? raw : (raw?.employees ?? raw?.data ?? []);
      setAllEmployees(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to fetch employees for bulk mark:", err);
    }
  }, [api]);

  const handleBulkMark = async () => {
    if (!bulkForm.fromDate || !bulkForm.toDate) {
      toast.error("Please select From Date and To Date");
      return;
    }
    if (bulkForm.selectedEmployeeIds.length === 0) {
      toast.error("Please select at least one employee");
      return;
    }
    setBulkLoading(true);
    try {
      const res = await api.post("/attendance/bulk-mark", {
        employeeIds: bulkForm.selectedEmployeeIds,
        fromDate: bulkForm.fromDate,
        toDate: bulkForm.toDate,
        status: bulkForm.status,
        notes: bulkForm.notes || undefined,
      });
      const { markedCount, skippedCount } = res.data?.data ?? {};
      toast.success(`Done! ${markedCount ?? 0} records marked, ${skippedCount ?? 0} skipped (punch-in exists).`);
      setBulkModal(false);
      setBulkForm({ fromDate: "", toDate: "", status: "Present", notes: "", selectedEmployeeIds: [] });
      setEmpSearch("");
      fetchAttendances();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Bulk mark failed");
    } finally {
      setBulkLoading(false);
    }
  };

  /**
   * Helper: get display name for an attendance record.
   * Priority: populated employee object → snapshot employeeName → fallback
   */
  const getEmpName = (a: AttendanceRecord): string => {
    if (typeof a.employee === "object" && a.employee) {
      return formatFullName(a.employee.firstName, a.employee.lastName);
    }
    if (a.employeeName) return formatFullName(a.employeeName, "");
    return "Unknown Employee";
  };
  const getEmpCode = (a: AttendanceRecord): string => {
    if (typeof a.employee === "object" && a.employee)
      return a.employee.employeeId || "";
    if (a.employeeCode) return a.employeeCode;
    return "-";
  };
  const getEmpInitials = (a: AttendanceRecord): string => {
    const name = getEmpName(a);
    const parts = name.split(" ").filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    if (parts.length === 1) return parts[0][0].toUpperCase();
    return "?";
  };

  /* Client-side filter by employee name / ID / email */
  const filteredAttendances = useMemo(() => {
    if (!employeeSearch.trim()) return attendances;
    const q = employeeSearch.trim().toLowerCase();
    return attendances.filter((a) => {
      const fullName = getEmpName(a).toLowerCase();
      const empId = getEmpCode(a).toLowerCase();
      const email = (
        typeof a.employee === "object" && a.employee
          ? a.employee.email || ""
          : ""
      ).toLowerCase();
      return fullName.includes(q) || empId.includes(q) || email.includes(q);
    });
  }, [attendances, employeeSearch]);

  useEffect(() => {
    setCurrentPage(1);
  }, [employeeSearch, filters.startDate, filters.endDate, filters.status, filters.department]);

  const sourceData = canSearchEmployee ? filteredAttendances : attendances;

  const paginatedAttendances = sourceData;

  const fetchTodayAttendance = useCallback(async () => {
    if (!isEmployee) {
      setTodayAttendance(null);
      return;
    }
    try {
      const response = await api.get("/attendance/today");
      setTodayAttendance(response.data.data);
    } catch (error) {
      console.error("Failed to fetch today attendance:", error);
    }
  }, [api, isEmployee]);

  const handleStatusChange = async (
    attendance: AttendanceRecord,
    newStatus: string,
    reason: string
  ) => {
    setUpdatingStatusId(attendance._id);
    try {
      const empId =
        typeof attendance.employee === "object"
          ? attendance.employee._id
          : attendance.employee;
      
      let notesValue = "";
      if (newStatus === "On-Leave") {
        notesValue = reason.trim()
          ? `Status updated by admin to On-Leave. Reason: ${reason}`
          : "On-Leave";
      } else {
        notesValue = reason.trim()
          ? `Status updated by admin to ${newStatus}. Reason: ${reason}`
          : `Status updated by admin to ${newStatus}`;
      }

      const updatePayload: Record<string, unknown> = {
        employee: empId,
        date: attendance.date,
        status: newStatus,
        checkIn: attendance.checkIn,
        checkOut: attendance.checkOut,
        notes: notesValue,
      };

      await api.post("/attendance/mark", updatePayload);
      
      // Update local state immediately
      setAttendances((prev) =>
        prev.map((a) =>
          a._id === attendance._id
            ? {
              ...a,
              status: newStatus as Attendance["status"],
              notes: notesValue,
              manualStatusOverride: true,
            }
            : a,
        ),
      );
      toast.success(`Status updated to ${newStatus}`);
    } catch (error: unknown) {
      const maybeError = error as {
        response?: { data?: { message?: string } };
      };
      toast.error(
        maybeError?.response?.data?.message || "Failed to update status",
      );
    } finally {
      setUpdatingStatusId(null);
    }
  };

  // ── Overtime Handlers ──
  const fetchTenantConfig = useCallback(async () => {
    try {
      const res = await api.get('/tenants/self');
      setIsOvertimeEnabled(res.data?.data?.isOvertimeEnabled ?? false);
    } catch (err) {
      console.error("Failed to fetch tenant configuration", err);
    }
  }, [api]);

  const fetchOvertimeRequests = useCallback(async () => {
    setOtLoading(true);
    try {
      const params = new URLSearchParams({
        status: otFilter,
        page: String(otPage),
        limit: "10",
      });
      const res = await api.get(`/attendance/overtime/requests?${params}`);
      if (res.data?.success) {
        setOvertimeRequests(res.data.data.requests || []);
        setOtTotalPages(res.data.data.totalPages || 0);
      }
    } catch (err) {
      console.error("Failed to fetch overtime requests", err);
    } finally {
      setOtLoading(false);
    }
  }, [api, otFilter, otPage]);

  const handleOvertimeAction = async () => {
    const req = otActionModal.request;
    if (!req) return;

    try {
      const payload: any = {
        status: otActionModal.action === 'approve' ? 'APPROVED' : 'REJECTED',
        notes: otManagerNotes,
      };

      if (otActionModal.action === 'approve') {
        const hours = parseFloat(otApprovedHoursInput);
        if (isNaN(hours) || hours < 0) {
          toast.error("Please enter a valid number of approved hours");
          return;
        }
        payload.approvedHours = hours;
      }

      const res = await api.patch(`/attendance/overtime/${req._id}/status`, payload);
      if (res.data?.success) {
        toast.success(`Overtime request ${otActionModal.action === 'approve' ? 'approved' : 'rejected'} successfully!`);
        setOtActionModal({ open: false, action: 'approve', request: null });
        setOtApprovedHoursInput('');
        setOtManagerNotes('');
        fetchOvertimeRequests();
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || `Failed to ${otActionModal.action} overtime request`);
    }
  };

  useEffect(() => {
    if (isOvertimeEnabled && activeTab === 'overtime') {
      fetchOvertimeRequests();
    }
  }, [isOvertimeEnabled, activeTab, fetchOvertimeRequests]);

  useEffect(() => {
    fetchAttendances();
    fetchTodayAttendance();
    fetchTenantConfig();
    if (canManageAttendance) {
      fetchDepartments();
    }
  }, [
    fetchAttendances,
    fetchTodayAttendance,
    fetchTenantConfig,
    fetchDepartments,
    canManageAttendance,
  ]);

  /* ── helper: get current GPS position ── */
  const getCurrentPosition = (): Promise<{
    latitude: number;
    longitude: number;
  }> =>
    new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation is not supported by this browser."));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          }),
        (err) => {
          if (err.code === 1)
            reject(
              new Error(
                "Location permission denied. Please allow location access in your browser settings.",
              ),
            );
          else
            reject(
              new Error("Unable to fetch your location. Please try again."),
            );
        },
        { timeout: 10000, enableHighAccuracy: true },
      );
    });

  const handleCheckIn = async () => {
    setCheckInLoading(true);
    try {
      let location: { latitude: number; longitude: number } | undefined;
      try {
        location = await getCurrentPosition();
      } catch (geoErr: unknown) {
        const e = geoErr as Error;
        toast.error(e.message || "Location access required for attendance.");
        setCheckInLoading(false);
        return;
      }

      const response = await api.post("/attendance/check-in", {
        checkInMethod: "Web",
        checkInLocation: location,
      });
      setTodayAttendance(response.data.data);
      toast.success("Checked in successfully!");
      fetchAttendances();
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      toast.error(err.response?.data?.message || "Failed to check in");
    } finally {
      setCheckInLoading(false);
    }
  };

  const handleCheckOut = async () => {
    setCheckOutLoading(true);
    try {
      let location: { latitude: number; longitude: number } | undefined;
      try {
        location = await getCurrentPosition();
      } catch (geoErr: unknown) {
        const e = geoErr as Error;
        toast.error(e.message || "Location access required for checkout.");
        setCheckOutLoading(false);
        return;
      }

      const response = await api.post("/attendance/check-out", {
        checkOutMethod: "Web",
        checkOutLocation: location,
      });
      setTodayAttendance(response.data.data);
      toast.success("Checked out successfully!");
      fetchAttendances();
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      toast.error(err.response?.data?.message || "Failed to check out");
    } finally {
      setCheckOutLoading(false);
    }
  };

  const getStatusBadge = (status: string, notes?: string) => {
    const variants: Record<
      string,
      "success" | "danger" | "warning" | "info" | "primary"
    > = {
      Present: "success",
      Absent: "danger",
      "Half-Day": "warning",
      Late: "warning",
      "On-Leave": "info",
      Holiday: "primary",
      "Week-Off": "primary",
      MCO: "primary",
    };

    let displayStatus = status;
    if (status === "On-Leave" && notes && !notes.toLowerCase().includes("status updated by admin")) {
      displayStatus = notes; // E.g., 'CL' or 'H-CL'
    }

    return <Badge variant={variants[status] || "default"}>{displayStatus}</Badge>;
  };

  const exportToExcel = async () => {
    let sourceRecords: AttendanceRecord[] = [];
    const loadingToast = toast.loading("Preparing Excel export, please wait...");

    try {
      if (canManageAttendance) {
        // Fetch ALL pages for the date range
        const params = new URLSearchParams({
          startDate: filters.startDate,
          endDate: filters.endDate,
          limit: "10000", // a very large limit to grab everything
          ...(filters.status && { status: filters.status }),
          ...(filters.department && { department: filters.department }),
        });
        const response = await api.get(`/attendance?${params}`);
        const payload = response.data?.data;
        const allFetched = payload?.attendances || payload?.data || payload || [];

        // If there's an employee search, filter the full set on the client
        if (employeeSearch.trim()) {
          const q = employeeSearch.trim().toLowerCase();
          sourceRecords = allFetched.filter((a: AttendanceRecord) => {
            const fullName = getEmpName(a).toLowerCase();
            const empId = getEmpCode(a).toLowerCase();
            const email = (
              typeof a.employee === "object" && a.employee
                ? a.employee.email || ""
                : ""
            ).toLowerCase();
            return fullName.includes(q) || empId.includes(q) || email.includes(q);
          });
        } else {
          sourceRecords = allFetched;
        }
      } else {
        // Employee self
        const date = new Date(filters.startDate || new Date());
        const month = date.getMonth() + 1;
        const year = date.getFullYear();
        const response = await api.get(
          `/attendance/my?month=${month}&year=${year}`,
        );
        sourceRecords = response.data?.data?.attendances || [];
      }

      if (!sourceRecords || sourceRecords.length === 0) {
        toast.dismiss(loadingToast);
        toast.error("No attendance records to export");
        return;
      }

      // Prepare rows
      const buildRows = (records: AttendanceRecord[]) => {
        // Create a sorted copy of records by empCode ascending (old employees top), then by date descending
        const sortedRecords = [...records].sort((a, b) => {
          const codeA = (typeof a.employee === "object" && a.employee ? a.employee.employeeId || "unknown" : a.employeeCode || "unknown").toLowerCase();
          const codeB = (typeof b.employee === "object" && b.employee ? b.employee.employeeId || "unknown" : b.employeeCode || "unknown").toLowerCase();
          const codeCompare = codeA.localeCompare(codeB);
          if (codeCompare !== 0) return codeCompare;
          return new Date(b.date).getTime() - new Date(a.date).getTime();
        });

        if (employeeSearch.trim()) {
          return sortedRecords;
        }
        // Group by employee, sorted
        const grouped = new Map<string, AttendanceRecord[]>();
        sortedRecords.forEach((record) => {
          const key =
            typeof record.employee === "object" && record.employee
              ? record.employee._id || record.employee.employeeId || "unknown"
              : record.employeeCode || "unknown";
          if (!grouped.has(key)) grouped.set(key, []);
          grouped.get(key)!.push(record);
        });
        const flat: AttendanceRecord[] = [];
        grouped.forEach((recs) => recs.forEach((r) => flat.push(r)));
        return flat;
      };

      const rows = buildRows(sourceRecords);

      // Build HTML table (Excel opens .xls HTML tables natively)
      const esc = (v: string | number) =>
        String(v)
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;");

      const headers = [
        "Emp Code",
        "Employee Name",
        "Department",
        "Date",
        "In 1",
        "Out 1",
        "In 2",
        "Out 2",
        "In 3",
        "Out 3",
        "Break Sessions",
        "Total Break (min)",
        "Allowed Break (min)",
        "Extra Break (min)",
        "Working Hours",
        "Status",
        "Late (min)",
        "Notes",
      ];

      // A record is a Break Shift only if it has OUT punches AND no breaks[] entries.
      // Normal shift records always have at least 1 punch (the initial check-in),
      // so we cannot use punches.length > 0 alone as the discriminator.
      const isBreakShiftRecord = (r: AttendanceRecord): boolean => {
        const hasOutPunch = (r.punches || []).some((p) => p.punchType === "OUT");
        const hasBreaksArray = (r.breaks || []).length > 0;
        return hasOutPunch && !hasBreaksArray;
      };

      const getInAndOutPairs = (r: AttendanceRecord) => {
        const pairs: Array<{ in: string; out: string }> = [];
        if (isBreakShiftRecord(r)) {
          // Break Shift: use punches (IN/OUT/IN/OUT...)
          let currentIn: string | null = null;
          for (const p of r.punches!) {
            if (p.punchType === "IN") {
              currentIn = p.time;
            } else if (p.punchType === "OUT" && currentIn) {
              pairs.push({ in: currentIn || "", out: p.time || "" });
              currentIn = null;
            }
          }
          if (currentIn) pairs.push({ in: currentIn, out: "" });
        } else if (r.checkIn) {
          // Normal Shift: use checkIn/checkOut + breaks[]
          const breaks = r.breaks || [];
          let currentIn: string | null = r.checkIn;
          for (const b of breaks) {
            if (b.breakIn) {
              pairs.push({ in: currentIn || "", out: b.breakIn || "" });
              currentIn = b.breakOut || null;
            }
          }
          if (currentIn) {
            pairs.push({ in: currentIn, out: r.checkOut || "" });
          }
        }
        return pairs;
      };

      const toRowData = (r: AttendanceRecord) => {
        const empName = getEmpName(r);
        const empCode = getEmpCode(r);
        const dept =
          typeof r.department === "object" ? (r.department?.name ?? "-") : "-";
        const date = formatIstDate(r.date);

        const isBreakShift = isBreakShiftRecord(r);
        let in1 = "";
        let out1 = "";
        let in2 = "";
        let out2 = "";
        let in3 = "";
        let out3 = "";

        if (isBreakShift) {
          const pairs = getInAndOutPairs(r);
          in1 = formatIstTime(pairs[0]?.in);
          out1 = formatIstTime(pairs[0]?.out);
          in2 = formatIstTime(pairs[1]?.in);
          out2 = formatIstTime(pairs[1]?.out);
          in3 = formatIstTime(pairs[2]?.in);
          out3 = formatIstTime(pairs[2]?.out);
        } else {
          in1 = formatIstTime(r.checkIn);
          out1 = formatIstTime(r.checkOut);
        }

        // Break data
        let breakSessions = 0;
        let totalBreakUsed = 0;
        let allowedBreak = 0;

        if (isBreakShiftRecord(r)) {
          // Break Shift: gaps between consecutive OUT→IN punches are breaks
          const bsPairs = getInAndOutPairs(r);
          for (let i = 0; i < bsPairs.length - 1; i++) {
            const currentOut = bsPairs[i].out;
            const nextIn = bsPairs[i + 1].in;
            if (currentOut && nextIn) {
              breakSessions++;
            }
          }
          totalBreakUsed = r.breakDuration ?? 0;
          allowedBreak = r.shiftBreakAllowance ?? 0;
        } else {
          // Normal Shift: use the breaks[] array
          const breaksArr = r.breaks ?? [];
          // Count only completed breaks (breakOut exists)
          breakSessions = breaksArr.filter((b) => b.breakIn).length;
          totalBreakUsed = r.totalBreakUsed ?? 0;
          allowedBreak = r.shiftBreakAllowance ?? r.breakDuration ?? 0;
        }

        const extraBreak = Math.max(0, totalBreakUsed - allowedBreak);

        const workingHours =
          r.totalHours !== undefined ? r.totalHours : (r.workingHours ?? 0);
        const status = r.status;
        const lateMin = r.lateMinutes ?? 0;
        const notes = r.notes ?? "";
        const hasExtra = extraBreak > 0;

        return {
          empCode,
          empName,
          dept,
          date,
          in1, out1, in2, out2, in3, out3,
          breakSessions,
          totalBreakUsed,
          allowedBreak,
          extraBreak,
          workingHours,
          status,
          lateMin,
          notes,
          hasExtra,
        };
      };

      const headerBg = "#1e293b";
      const headerFg = "#ffffff";
      const extraBg = "#fef2f2";
      const extraFg = "#b91c1c";
      const altBg = "#f8fafc";

      let tableHtml = `
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:x="urn:schemas-microsoft-com:office:excel"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
  <!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets>
    <x:ExcelWorksheet><x:Name>Attendance</x:Name>
    <x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions>
    </x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
  <style>
    td, th { font-family: Calibri, Arial, sans-serif; font-size: 11pt; padding: 6px 10px; border: 1px solid #cbd5e1; }
    th { background-color: ${headerBg}; color: ${headerFg}; font-weight: bold; }
    .extra { background-color: ${extraBg}; color: ${extraFg}; font-weight: bold; }
    .alt { background-color: ${altBg}; }
  </style>
</head>
<body>
<table>
  <thead><tr>`;

      headers.forEach((h) => {
        tableHtml += `<th>${esc(h)}</th>`;
      });
      tableHtml += `</tr></thead><tbody>`;

      rows.forEach((r, i) => {
        const d = toRowData(r);
        const rowClass = d.hasExtra ? "extra" : i % 2 === 1 ? "alt" : "";
        tableHtml += `<tr class="${rowClass}">
        <td>${esc(d.empCode)}</td>
        <td>${esc(d.empName)}</td>
        <td>${esc(d.dept)}</td>
        <td>${esc(d.date)}</td>
        <td>${esc(d.in1)}</td>
        <td>${esc(d.out1)}</td>
        <td>${esc(d.in2)}</td>
        <td>${esc(d.out2)}</td>
        <td>${esc(d.in3)}</td>
        <td>${esc(d.out3)}</td>
        <td style="text-align:center">${esc(d.breakSessions)}</td>
        <td style="text-align:center">${esc(d.totalBreakUsed)}</td>
        <td style="text-align:center">${esc(d.allowedBreak)}</td>
        <td style="text-align:center;${d.hasExtra ? "color:#b91c1c;font-weight:bold;" : ""}">${esc(d.extraBreak > 0 ? `+${d.extraBreak}` : "0")}</td>
        <td style="text-align:center">${esc(d.workingHours !== undefined && d.workingHours !== null ? Number(d.workingHours).toFixed(2) + " hrs" : "-")}</td>
        <td>${esc(d.status)}</td>
        <td style="text-align:center">${esc(d.lateMin)}</td>
        <td>${esc(d.notes)}</td>
      </tr>`;
      });

      tableHtml += `</tbody></table></body></html>`;

      const firstRecord = sourceRecords[0];
      const fileName = employeeSearch.trim()
        ? `attendance_${(firstRecord ? getEmpName(firstRecord) : "employee").replace(/ /g, "_")}_${filters.startDate}_to_${filters.endDate}.xls`
        : `attendance_report_${filters.startDate}_to_${filters.endDate}.xls`;

      const blob = new Blob([tableHtml], {
        type: "application/vnd.ms-excel;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", fileName);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success("Excel report downloaded successfully!");
    } catch (error) {
      console.error("Export to Excel failed:", error);
      toast.error("Failed to generate Excel report.");
    } finally {
      toast.dismiss(loadingToast);
    }
  };

  const overtimeColumns = [
    {
      key: "employee",
      header: "Employee",
      render: (request: any) => {
        const initials = getInitials(request.employee?.firstName, request.employee?.lastName);
        return (
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">
              {initials || "EE"}
            </div>
            <div>
              <p className="font-bold text-slate-900 dark:text-slate-100">
                {request.employee ? formatFullName(request.employee.firstName, request.employee.lastName) : "Unknown"}
              </p>
              <p className="text-xs text-slate-500">{request.employee?.employeeId || ""}</p>
            </div>
          </div>
        );
      },
    },
    {
      key: "date",
      header: "Date",
      render: (request: any) => (
        <span className="text-slate-700 dark:text-slate-300 font-medium">
          {request.date ? format(new Date(request.date), "dd MMMM yyyy") : "-"}
        </span>
      ),
    },
    {
      key: "workedHours",
      header: "Worked Hours",
      render: (request: any) => {
        const wh = request.totalHours !== undefined ? request.totalHours : request.workingHours;
        return (
          <span className="text-slate-700 dark:text-slate-300 font-medium">
            {wh !== undefined ? `${wh.toFixed(2)} hrs` : "-"}
          </span>
        );
      },
    },
    {
      key: "calculatedOT",
      header: "Calculated OT",
      render: (request: any) => (
        <span className="text-amber-600 dark:text-amber-400 font-bold">
          {request.overtimeHours !== undefined ? `${request.overtimeHours.toFixed(2)} hrs` : "0.00 hrs"}
        </span>
      ),
    },
    {
      key: "approvedOT",
      header: "Approved OT",
      render: (request: any) => {
        if (request.otStatus === "PENDING") {
          return <span className="text-slate-400 italic">Pending Approval</span>;
        }
        if (request.otStatus === "REJECTED") {
          return <span className="text-rose-500 line-through">0.00 hrs</span>;
        }
        return (
          <span className="text-green-600 dark:text-green-400 font-bold">
            {request.otApprovedHours !== undefined ? `${request.otApprovedHours.toFixed(2)} hrs` : "0.00 hrs"}
          </span>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      render: (request: any) => {
        const status = request.otStatus;
        let variant: "warning" | "success" | "danger" | "info" = "warning";
        if (status === "APPROVED") variant = "success";
        if (status === "REJECTED") variant = "danger";
        return (
          <Badge variant={variant}>
            {status}
          </Badge>
        );
      },
    },
    {
      key: "actions",
      header: "Actions",
      render: (request: any) => {
        if (request.otStatus !== "PENDING") {
          return (
            <span className="text-xs text-slate-400 italic">
              Processed
            </span>
          );
        }
        return (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="border-green-500/50 text-green-600 hover:bg-green-50"
              onClick={() => {
                setOtActionModal({ open: true, action: "approve", request });
                setOtApprovedHoursInput(String(request.overtimeHours || "0"));
                setOtManagerNotes("");
              }}
            >
              Approve
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="border-red-500/50 text-red-600 hover:bg-red-50"
              onClick={() => {
                setOtActionModal({ open: true, action: "reject", request });
                setOtApprovedHoursInput("0");
                setOtManagerNotes("");
              }}
            >
              Reject
            </Button>
          </div>
        );
      },
    },
  ];

  const columns = [
    {
      key: "employee",
      header: "Employee",
      render: (attendance: AttendanceRecord) => {
        const name = getEmpName(attendance);
        const code = getEmpCode(attendance);
        const initials = getEmpInitials(attendance);
        return (
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">
              {initials}
            </div>
            <div>
              <p className="font-bold text-slate-900 dark:text-slate-100">
                {name}
              </p>
              <p className="text-xs text-slate-500">{code}</p>
            </div>
          </div>
        );
      },
    },
    {
      key: "date",
      header: "Date",
      render: (attendance: Attendance) => (
        <span className="text-slate-700 dark:text-slate-300">
          {formatIstDate(attendance.date)}
        </span>
      ),
    },
    {
      key: "checkIn",
      header: "Check In",
      render: (attendance: Attendance) => (
        <div className="flex items-center gap-2">
          <LogIn className="w-4 h-4 text-green-500" />
          <span className="text-slate-700 dark:text-slate-300">
            {formatIstTime(attendance.checkIn)}
          </span>
        </div>
      ),
    },
    {
      key: "checkOut",
      header: "Check Out",
      // render: (attendance: Attendance) => (
      render: (attendance: AttendanceRecord) => {
        // If checked out normally, show actual checkout time
        if (attendance.checkOut) {
          const inDateStr = formatIstDate(attendance.date);
          const outDateStr = formatIstDate(attendance.checkOut);
          const timeStr = formatIstTime(attendance.checkOut);
          
          let dateBadge = null;
          if (inDateStr !== outDateStr) {
            const shortDate = outDateStr.split(" ").slice(0, 2).join(" ");
            dateBadge = (
              <span className="text-[10px] bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 px-1 py-0.5 rounded font-bold mr-1 shrink-0">
                {shortDate}
              </span>
            );
          }

          return (
            <div className="flex items-center gap-2">
              <LogOut className="w-4 h-4 text-danger" />
              <span className="text-slate-700 dark:text-slate-300 flex items-center">
                {dateBadge}
                {timeStr}
              </span>
            </div>
          );
        }

        // MCO: show last recorded punch time as "effective" checkout
        if (attendance.status === "MCO") {
          // For break shifts: last punch in punches[] array
          const punches = (attendance as any).punches || [];
          // For normal shifts: last breakOut in breaks[] array
          const breaks = (attendance as any).breaks || [];

          let lastPunchTime: string | undefined;

          if (punches.length > 0) {
            lastPunchTime = punches[punches.length - 1]?.time;
          } else if (breaks.length > 0) {
            // Find the last breakOut across all break sessions
            const lastBreakWithOut = [...breaks].reverse().find((b: any) => b.breakOut);
            lastPunchTime = lastBreakWithOut?.breakOut;
          }

          if (lastPunchTime) {
            return (
              <div className="flex items-center gap-2">
                <LogOut className="w-4 h-4 text-orange-400" />
                <span className="text-orange-600 dark:text-orange-400 font-medium">
                  {formatIstTime(lastPunchTime)}
                  <span className="text-[10px] ml-1 opacity-70">(MCO)</span>
                </span>
              </div>
            );
          }
        }

        // No checkout, not MCO (or MCO with no punches at all)
        return (
          <div className="flex items-center gap-2">
            <LogOut className="w-4 h-4 text-danger" />
            <span className="text-slate-400">-</span>
          </div>
        );
      },
    },
    {
      key: "workingHours",
      header: "Working Hours",
      render: (attendance: Attendance) => {
        const hours =
          attendance.totalHours !== undefined
            ? attendance.totalHours
            : attendance.workingHours;
        return (
          <span className="text-slate-700 dark:text-slate-300 font-medium">
            {attendance.checkOut && hours !== undefined
              ? `${hours.toFixed(1)} hrs`
              : "-"}
          </span>
        );
      },
    },
    {
      key: "location",
      header: "Location",
      render: (attendance: Attendance) => {
        const inMethod = attendance.checkInMethod;
        const outMethod = attendance.checkOutMethod;

        return (
          <div className="flex flex-col gap-1 text-[10px] sm:text-xs">
            {attendance.checkInLocation || inMethod === 'Biometric' ? (
              <div className="flex items-center gap-1 text-green-600 font-medium">
                <MapPin className="w-3 h-3 shrink-0" />
                <span className="truncate">
                  In: {inMethod === 'Biometric'
                    ? 'Biometric Device'
                    : attendance.checkInLocation
                      ? `${attendance.checkInLocation.latitude.toFixed(4)}, ${attendance.checkInLocation.longitude.toFixed(4)}`
                      : 'Unknown'
                  }
                </span>
              </div>
            ) : null}
            {attendance.checkOutLocation || outMethod === 'Biometric' ? (
              <div className="flex items-center gap-1 text-rose-600 font-medium">
                <MapPin className="w-3 h-3 shrink-0" />
                <span className="truncate">
                  Out: {outMethod === 'Biometric'
                    ? 'Biometric Device'
                    : attendance.checkOutLocation
                      ? `${attendance.checkOutLocation.latitude.toFixed(4)}, ${attendance.checkOutLocation.longitude.toFixed(4)}`
                      : 'Unknown'
                  }
                </span>
              </div>
            ) : null}
            {!attendance.checkInLocation && !attendance.checkOutLocation && inMethod !== 'Biometric' && outMethod !== 'Biometric' && (
              <span className="text-slate-400">-</span>
            )}
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      render: (attendance: AttendanceRecord) => {
        if (
          !hasRole("BRANCH_ADMIN", "JUNIOR_ADMIN", "HR", "ADMIN", "SUPER_ADMIN")
        ) {
          return (
            <div className="flex items-center gap-2">
              {getStatusBadge(attendance.status, attendance.notes)}
              {attendance.notes && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button className="text-slate-400 hover:text-slate-600 focus:outline-none p-1 transition-colors">
                        <MessageSquare className="w-3.5 h-3.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" align="center" className="max-w-[250px] whitespace-pre-wrap">
                      {attendance.notes}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
            </div>
          );
        }
        const isUpdating = updatingStatusId === attendance._id;
        // Check if record date is today — admin cannot update same-day status
        const recordDate = new Date(attendance.date).toDateString();
        const todayDate = new Date().toDateString();
        const isTodayRecord = recordDate === todayDate;
        const leaveDisplayLabel =
          attendance.status === "On-Leave" &&
          (attendance as any).notes &&
          !(attendance as any).notes?.toLowerCase().includes("status updated by admin")
            ? (attendance as any).notes
            : "On-Leave";

        return (
          <div className="flex items-center gap-2">
            <select
              disabled={isUpdating || isTodayRecord}
              title={
                isTodayRecord
                  ? "Status can only be updated from next day"
                  : attendance.manualStatusOverride === true
                    ? "This attendance has already been manually modified and cannot be changed again"
                    : ""
              }
              value={attendance.status}
              onChange={(e) => {
                const newStatus = e.target.value;
                if (attendance.manualStatusOverride === true) {
                  toast.error("This attendance status has already been manually modified once and cannot be changed again.");
                  return;
                }
                if (isTodayRecord) {
                  toast.error("Same day status cannot be updated. Please update from next day.");
                  return;
                }
                if (newStatus === attendance.status) return;
                setStatusChangeConfirm({ attendance, newStatus });
                setReasonNote("");
              }}
              className={`text-xs font-semibold rounded-full px-2 py-1 border cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all
                ${attendance.status === "Present"
                  ? "bg-green-50 text-green-700 border-green-200"
                  : attendance.status === "Absent"
                    ? "bg-red-50 text-red-700 border-red-200"
                    : attendance.status === "Half-Day"
                      ? "bg-amber-50 text-amber-700 border-amber-200"
                      : attendance.status === "Late"
                        ? "bg-amber-50 text-amber-700 border-amber-200"
                        : attendance.status === "On-Leave"
                          ? "bg-blue-50 text-blue-700 border-blue-200"
                          : attendance.status === "MCO"
                            ? "bg-orange-50 text-orange-700 border-orange-300"
                            : attendance.status === "Week-Off"
                              ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                              : attendance.status === "Holiday"
                                ? "bg-purple-50 text-purple-700 border-purple-200"
                                : "bg-slate-50 text-slate-700 border-slate-200"
                }
                ${isUpdating || isTodayRecord ? "opacity-50 cursor-not-allowed" : ""}`}
            >
              <option value="Present">Present</option>
              <option value="Absent">Absent</option>
              <option value="Half-Day">Half-Day</option>
              <option value="Late">Late</option>
              <option value="On-Leave">{leaveDisplayLabel}</option>
              <option value="MCO">MCO</option>
              <option value="Week-Off">Week-Off</option>
              <option value="Holiday">Holiday</option>
            </select>
            {attendance.notes && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button className="text-slate-400 hover:text-slate-600 focus:outline-none p-1 transition-colors">
                      <MessageSquare className="w-3.5 h-3.5" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="top" align="center" className="max-w-[250px] whitespace-pre-wrap">
                    {attendance.notes}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="animate-fadeIn">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Attendance
          </h1>
          <p className="text-slate-500 mt-1 text-sm">
            Track and manage employee attendance
          </p>
        </div>
        {!isEmployee && (
          <div
            className="flex items-center gap-3 animate-fadeIn"
            style={{ animationDelay: "100ms" }}
          >
            {canManageAttendance && (
              <Button
                variant="outline"
                leftIcon={<CheckSquare className="w-4 h-4" />}
                onClick={() => { fetchAllEmployees(); setBulkModal(true); }}
                className="border-emerald-500/50 text-emerald-600 hover:bg-emerald-500/10 font-semibold"
              >
                Bulk Mark
              </Button>
            )}
            <Button
              variant="outline"
              leftIcon={<Download className="w-4 h-4" />}
              onClick={exportToExcel}
            >
              Export Excel
            </Button>
          </div>
        )}
      </div>

      {isOvertimeEnabled && !isEmployee && (
        <div className="flex border-b border-slate-200 dark:border-slate-700 gap-2 mb-4">
          <button
            onClick={() => setActiveTab("attendance")}
            className={`px-4 py-2.5 font-bold text-sm transition-all border-b-2 -mb-[2px] ${
              activeTab === "attendance"
                ? "border-primary text-primary"
                : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            }`}
          >
            Attendance Logs
          </button>
          <button
            onClick={() => setActiveTab("overtime")}
            className={`px-4 py-2.5 font-bold text-sm transition-all border-b-2 -mb-[2px] ${
              activeTab === "overtime"
                ? "border-primary text-primary"
                : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            }`}
          >
            Overtime Requests
          </button>
        </div>
      )}

      {activeTab === "attendance" ? (
        <>
          {isEmployee && (
        <Card className="animate-fadeIn" style={{ animationDelay: "150ms" }}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-primary flex items-center justify-center">
                <Calendar className="w-8 h-8 text-white" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Today's Attendance
                </h3>
                <p className="text-sm text-slate-500 font-medium">
                  {format(new Date(), "EEEE, dd MMMM yyyy")}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              {todayAttendance ? (
                <div className="flex items-center gap-6">
                  <div className="text-center">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Check In
                    </p>
                    <p className="text-lg font-bold text-green-500">
                      {formatIstTime(todayAttendance.checkIn)}
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Check Out
                    </p>
                    <p className="text-lg font-bold text-danger">
                      {formatIstTime(todayAttendance.checkOut)}
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Status
                    </p>
                    {getStatusBadge(todayAttendance.status)}
                  </div>
                  {!todayAttendance.checkOut && todayAttendance.checkIn && (
                    <Button
                      variant="danger"
                      onClick={handleCheckOut}
                      isLoading={checkOutLoading}
                      leftIcon={<LogOut className="w-4 h-4" />}
                    >
                      Check Out
                    </Button>
                  )}
                </div>
              ) : (
                <Button
                  onClick={handleCheckIn}
                  isLoading={checkInLoading}
                  leftIcon={<LogIn className="w-4 h-4" />}
                  size="lg"
                >
                  Check In
                </Button>
              )}
            </div>
          </div>
        </Card>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card
          variant="stat"
          padding="sm"
          className="animate-fadeIn"
          style={{ animationDelay: "200ms" }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center">
              <UserCheck className="w-5 h-5 text-green-500" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                {stats.Present}
              </p>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Present
              </p>
            </div>
          </div>
        </Card>
        <Card
          variant="stat"
          padding="sm"
          className="animate-fadeIn"
          style={{ animationDelay: "250ms" }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-danger/20 flex items-center justify-center">
              <UserX className="w-5 h-5 text-danger" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                {stats.Absent}
              </p>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Absent
              </p>
            </div>
          </div>
        </Card>
        <Card
          variant="stat"
          padding="sm"
          className="animate-fadeIn"
          style={{ animationDelay: "300ms" }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-500/20 flex items-center justify-center">
              <Clock className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                {stats.Late}
              </p>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Late
              </p>
            </div>
          </div>
        </Card>
        <Card
          variant="stat"
          padding="sm"
          className="animate-fadeIn"
          style={{ animationDelay: "350ms" }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
              <Coffee className="w-5 h-5 text-blue-500" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                {stats["On-Leave"]}
              </p>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                On Leave
              </p>
            </div>
          </div>
        </Card>
        <Card
          variant="stat"
          padding="sm"
          className="animate-fadeIn"
          style={{ animationDelay: "400ms" }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-orange-500/20 flex items-center justify-center">
              <LogOut className="w-5 h-5 text-orange-500" />
            </div>
            <div>
              <p className="text-2xl font-bold text-orange-600">
                {stats.MCO}
              </p>
              <p
                className="text-xs font-bold text-slate-500 uppercase tracking-wider"
                title="Missed Checkout"
              >
                MCO
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Employee Attendance History */}
      {isEmployee && (
        <Card className="animate-fadeIn" style={{ animationDelay: "400ms" }}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Clock className="w-4 h-4 text-primary" />
              My Attendance History
            </h2>
            <input
              type="month"
              defaultValue={format(new Date(), "yyyy-MM")}
              onChange={(e) => {
                if (!e.target.value) return;
                const [y, m] = e.target.value.split("-");
                setFilters((prev) => ({
                  ...prev,
                  startDate: `${y}-${m}-01`,
                  endDate: format(
                    new Date(Number(y), Number(m), 0),
                    "yyyy-MM-dd",
                  ),
                }));
              }}
              className="text-sm rounded-lg border border-border bg-background text-foreground px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          {isLoading ? (
            <p className="text-sm text-slate-400 text-center py-6">
              Loading...
            </p>
          ) : attendances.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-6">
              No attendance records found for this month.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-2 px-3 text-xs font-bold text-slate-500 uppercase tracking-wider">
                      Date
                    </th>
                    <th className="text-left py-2 px-3 text-xs font-bold text-slate-500 uppercase tracking-wider">
                      Check In
                    </th>
                    <th className="text-left py-2 px-3 text-xs font-bold text-slate-500 uppercase tracking-wider">
                      Check Out
                    </th>
                    <th className="text-left py-2 px-3 text-xs font-bold text-slate-500 uppercase tracking-wider">
                      Hours
                    </th>
                    <th className="text-left py-2 px-3 text-xs font-bold text-slate-500 uppercase tracking-wider">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {[...attendances]
                    .sort((a, b) => +new Date(b.date) - +new Date(a.date))
                    .map((record) => {
                      const hours =
                        record.totalHours !== undefined
                          ? record.totalHours
                          : record.workingHours;
                      return (
                        <tr
                          key={record._id}
                          className="border-b border-border/50 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                        >
                          <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-slate-200">
                            {formatIstDate(record.date)}
                          </td>
                          <td className="py-2.5 px-3 text-green-600 font-medium">
                            {record.checkIn ? (
                              formatIstTime(record.checkIn)
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-rose-500 font-medium">
                            {record.checkOut ? (
                              (() => {
                                const inDateStr = formatIstDate(record.date);
                                const outDateStr = formatIstDate(record.checkOut);
                                const timeStr = formatIstTime(record.checkOut);
                                if (inDateStr !== outDateStr) {
                                  const shortDate = outDateStr.split(" ").slice(0, 2).join(" ");
                                  return (
                                    <span className="flex items-center">
                                      <span className="text-[10px] bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 px-1 py-0.5 rounded font-bold mr-1 shrink-0">
                                        {shortDate}
                                      </span>
                                      {timeStr}
                                    </span>
                                  );
                                }
                                return timeStr;
                              })()
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">
                            {record.checkOut && hours !== undefined
                              ? `${Number(hours).toFixed(1)} hrs`
                              : "-"}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2">
                              {getStatusBadge(record.status, record.notes)}
                              {record.notes && (
                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <button className="text-slate-400 hover:text-slate-600 focus:outline-none p-1 transition-colors">
                                        <MessageSquare className="w-3.5 h-3.5" />
                                      </button>
                                    </TooltipTrigger>
                                    <TooltipContent side="top" align="center" className="max-w-[250px] whitespace-pre-wrap">
                                      {record.notes}
                                    </TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Filters & Table (Admin Only) */}
      {hasRole(
        "SUPER_ADMIN",
        "ADMIN",
        "JUNIOR_ADMIN",
        "BRANCH_ADMIN",
        "HR",
      ) && (
          <>
            <Card className="animate-fadeIn" style={{ animationDelay: "400ms" }}>
              <div className="flex flex-col gap-4">
                <div className="flex flex-col md:flex-row gap-4">
                  <Input
                    type="date"
                    label="Start Date"
                    max={format(new Date(), "yyyy-MM-dd")}
                    value={filters.startDate}
                    onChange={(e) => {
                      const today = format(new Date(), "yyyy-MM-dd");
                      const val = e.target.value > today ? today : e.target.value;
                      setFilters({ ...filters, startDate: val });
                    }}
                  />
                  <Input
                    type="date"
                    label="End Date"
                    max={format(new Date(), "yyyy-MM-dd")}
                    value={filters.endDate}
                    onChange={(e) => {
                      const today = format(new Date(), "yyyy-MM-dd");
                      const val = e.target.value > today ? today : e.target.value;
                      setFilters({ ...filters, endDate: val });
                    }}
                  />
                  <Select
                    label="Status"
                    options={[
                      { value: "Present", label: "Present" },
                      { value: "Absent", label: "Absent" },
                      { value: "Half-Day", label: "Half-Day" },
                      { value: "Late", label: "Late" },
                      { value: "On-Leave", label: "On Leave" },
                    ]}
                    placeholder="All Statuses"
                    value={filters.status}
                    onChange={(e) =>
                      setFilters({ ...filters, status: e.target.value })
                    }
                  />
                  <Select
                    label="Department"
                    options={departments.map((d) => ({
                      value: d._id,
                      label: d.name,
                    }))}
                    placeholder="All Departments"
                    value={filters.department}
                    onChange={(e) =>
                      setFilters({ ...filters, department: e.target.value })
                    }
                  />
                  <div className="flex items-end">
                    <Button onClick={fetchAttendances}>Apply Filters</Button>
                  </div>
                </div>

                {/* Employee Search — only for Branch Admin & HR */}
                {canSearchEmployee && (
                  <div className="relative">
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Search Employee
                    </label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                      <input
                        type="text"
                        value={employeeSearch}
                        onChange={(e) => setEmployeeSearch(e.target.value)}
                        placeholder="Search by Name, Employee ID or Email..."
                        className="w-full pl-9 pr-9 py-2 text-sm rounded-lg border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-teal-500/50 focus:border-teal-500 transition-all"
                      />
                      {employeeSearch && (
                        <button
                          type="button"
                          onClick={() => setEmployeeSearch("")}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    {employeeSearch && (
                      <p className="mt-1 text-xs text-teal-600 dark:text-teal-400">
                        Showing {filteredAttendances.length} matches in current page
                      </p>
                    )}
                  </div>
                )}
              </div>
            </Card>

            <div className="animate-fadeIn" style={{ animationDelay: "500ms" }}>
              <Table
                data={paginatedAttendances}
                columns={columns}
                isLoading={isLoading}
                emptyMessage="No attendance records found"
              />

              {totalPages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-4 bg-white dark:bg-slate-900 px-4 py-3 rounded-xl border border-border shadow-sm">
                  <div className="text-sm text-slate-500 font-medium">
                    Showing <span className="font-bold text-slate-700 dark:text-slate-300">{Math.min(totalRecords, (currentPage - 1) * itemsPerPage + 1)}</span> to{" "}
                    <span className="font-bold text-slate-700 dark:text-slate-300">
                      {Math.min(totalRecords, currentPage * itemsPerPage)}
                    </span>{" "}
                    of <span className="font-bold text-slate-700 dark:text-slate-300">{totalRecords}</span> records
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentPage === 1}
                      onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                    >
                      Previous
                    </Button>

                    <div className="flex items-center gap-1">
                      {Array.from({ length: totalPages }).map((_, i) => {
                        const pageNum = i + 1;
                        if (
                          pageNum === 1 ||
                          pageNum === totalPages ||
                          Math.abs(pageNum - currentPage) <= 1
                        ) {
                          return (
                            <button
                              key={pageNum}
                              onClick={() => setCurrentPage(pageNum)}
                              className={`w-8 h-8 rounded-lg text-xs font-bold transition-all border ${currentPage === pageNum
                                ? "bg-primary text-white shadow-sm border-primary"
                                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 border-transparent"
                                }`}
                            >
                              {pageNum}
                            </button>
                          );
                        }
                        if (
                          (pageNum === 2 && currentPage > 3) ||
                          (pageNum === totalPages - 1 && currentPage < totalPages - 2)
                        ) {
                          return <span key={`dots-${pageNum}`} className="text-slate-400 px-1 text-xs">...</span>;
                        }
                        return null;
                      })}
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentPage === totalPages}
                      onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </>
    ) : (
          <div className="space-y-6">
            {/* Overtime Filters Card */}
            <Card>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => { setOtFilter("PENDING"); setOtPage(1); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${
                      otFilter === "PENDING"
                        ? "bg-amber-500/10 text-amber-600 border-amber-500/20"
                        : "bg-background text-slate-600 border-border hover:bg-slate-50 dark:text-slate-300"
                    }`}
                  >
                    Pending
                  </button>
                  <button
                    onClick={() => { setOtFilter("APPROVED"); setOtPage(1); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${
                      otFilter === "APPROVED"
                        ? "bg-green-500/10 text-green-600 border-green-500/20"
                        : "bg-background text-slate-600 border-border hover:bg-slate-50 dark:text-slate-300"
                    }`}
                  >
                    Approved
                  </button>
                  <button
                    onClick={() => { setOtFilter("REJECTED"); setOtPage(1); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${
                      otFilter === "REJECTED"
                        ? "bg-red-500/10 text-red-600 border-red-500/20"
                        : "bg-background text-slate-600 border-border hover:bg-slate-50 dark:text-slate-300"
                    }`}
                  >
                    Rejected
                  </button>
                </div>
              </div>
            </Card>

            {/* Overtime Requests Table */}
            <div className="animate-fadeIn">
              <Table
                data={overtimeRequests}
                columns={overtimeColumns}
                isLoading={otLoading}
                emptyMessage={`No ${otFilter.toLowerCase()} overtime requests found`}
              />

              {otTotalPages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-4 bg-white dark:bg-slate-900 px-4 py-3 rounded-xl border border-border shadow-sm">
                  <div className="text-sm text-slate-500 font-medium">
                    Showing Page <span className="font-bold text-slate-700 dark:text-slate-300">{otPage}</span> of{" "}
                    <span className="font-bold text-slate-700 dark:text-slate-300">{otTotalPages}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={otPage === 1}
                      onClick={() => setOtPage((prev) => Math.max(prev - 1, 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={otPage === otTotalPages}
                      onClick={() => setOtPage((prev) => Math.min(prev + 1, otTotalPages))}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

      {/* ── Overtime Action Modal ── */}
      <Modal
        isOpen={otActionModal.open}
        onClose={() => {
          setOtActionModal({ open: false, action: "approve", request: null });
          setOtApprovedHoursInput("");
          setOtManagerNotes("");
        }}
        title={otActionModal.action === "approve" ? "Approve Overtime Request" : "Reject Overtime Request"}
        size="md"
      >
        <div className="space-y-4">
          <div className="bg-slate-50 dark:bg-slate-800 p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm space-y-1">
            <p className="text-slate-500 font-medium">
              Employee: <span className="text-slate-800 dark:text-slate-200 font-bold">{otActionModal.request?.employee ? `${otActionModal.request.employee.firstName} ${otActionModal.request.employee.lastName}` : ""}</span>
            </p>
            <p className="text-slate-500 font-medium">
              Date: <span className="text-slate-800 dark:text-slate-200 font-bold">{otActionModal.request?.date ? format(new Date(otActionModal.request.date), "dd MMMM yyyy") : ""}</span>
            </p>
            <p className="text-slate-500 font-medium">
              Calculated Overtime: <span className="text-slate-800 dark:text-slate-200 font-bold">{otActionModal.request?.overtimeHours?.toFixed(2) || "0.00"} hrs</span>
            </p>
          </div>

          {otActionModal.action === "approve" && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Approved Overtime Hours
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max={otActionModal.request?.overtimeHours || undefined}
                value={otApprovedHoursInput}
                onChange={(e) => setOtApprovedHoursInput(e.target.value)}
                placeholder="Enter approved hours"
                className="w-full rounded-lg border border-border bg-background text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
              <p className="text-[11px] text-slate-400 mt-1 font-medium">
                Prefilled with calculated overtime hours. You can reduce this if required.
              </p>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Manager Remarks
            </label>
            <textarea
              rows={3}
              value={otManagerNotes}
              onChange={(e) => setOtManagerNotes(e.target.value)}
              placeholder="Add details/comments (optional)..."
              className="w-full rounded-lg border border-border bg-background text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => {
                setOtActionModal({ open: false, action: "approve", request: null });
                setOtApprovedHoursInput("");
                setOtManagerNotes("");
              }}
            >
              Cancel
            </Button>
            <Button
              variant={otActionModal.action === "approve" ? "primary" : "danger"}
              onClick={handleOvertimeAction}
            >
              {otActionModal.action === "approve" ? "Approve" : "Reject"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Status Change Reason Modal */}
      <Modal
        isOpen={statusChangeConfirm !== null}
        onClose={() => setStatusChangeConfirm(null)}
        title="Reason for Status Change"
        size="sm"
      >
        {statusChangeConfirm && (
          <div className="space-y-4 py-2">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              You are changing the attendance status for{" "}
              <strong className="text-slate-900 dark:text-slate-100">
                {getEmpName(statusChangeConfirm.attendance)}
              </strong>{" "}
              on{" "}
              <strong className="text-slate-900 dark:text-slate-100">
                {formatIstDate(statusChangeConfirm.attendance.date)}
              </strong>{" "}
              from{" "}
              <span className="font-semibold text-rose-500">
                {statusChangeConfirm.attendance.status}
              </span>{" "}
              to{" "}
              <span className="font-semibold text-green-500">
                {statusChangeConfirm.newStatus}
              </span>
              .
            </p>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Reason / Note
              </label>
              <textarea
                value={reasonNote}
                onChange={(e) => setReasonNote(e.target.value)}
                placeholder="Enter the reason for changing status..."
                rows={3}
                className="w-full text-sm rounded-lg border border-border bg-background text-foreground p-3 focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition-all resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => setStatusChangeConfirm(null)}
                size="sm"
              >
                Cancel
              </Button>
              <Button
                onClick={async () => {
                  const { attendance, newStatus } = statusChangeConfirm;
                  setStatusChangeConfirm(null);
                  await handleStatusChange(attendance, newStatus, reasonNote);
                }}
                disabled={!reasonNote.trim()}
                size="sm"
              >
                Confirm & Update
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* ── Bulk Mark Attendance Modal ── */}
      <Modal
        isOpen={bulkModal}
        onClose={() => { setBulkModal(false); setEmpSearch(""); }}
        title="Bulk Mark Attendance"
        size="lg"
      >
        <div className="space-y-5">
          {/* Date Range */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">From Date</label>
              <input
                type="date"
                value={bulkForm.fromDate}
                onChange={(e) => setBulkForm(f => ({ ...f, fromDate: e.target.value }))}
                className="w-full rounded-lg border border-border bg-background text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">To Date</label>
              <input
                type="date"
                value={bulkForm.toDate}
                onChange={(e) => setBulkForm(f => ({ ...f, toDate: e.target.value }))}
                className="w-full rounded-lg border border-border bg-background text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>
          </div>

          {/* Status */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Status to Mark</label>
            <select
              value={bulkForm.status}
              onChange={(e) => setBulkForm(f => ({ ...f, status: e.target.value as typeof bulkForm.status }))}
              className="w-full rounded-lg border border-border bg-background text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              {["Present", "Absent", "Half-Day", "Late", "On-Leave", "Holiday", "Week-Off"].map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Notes (Optional)</label>
            <input
              type="text"
              placeholder="e.g. Legacy data before software onboarding"
              value={bulkForm.notes}
              onChange={(e) => setBulkForm(f => ({ ...f, notes: e.target.value }))}
              className="w-full rounded-lg border border-border bg-background text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          {/* Employee Selection */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Select Employees ({bulkForm.selectedEmployeeIds.length} selected)
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setBulkForm(f => ({ ...f, selectedEmployeeIds: allEmployees.map(e => e._id) }))}
                  className="text-xs text-primary font-semibold hover:underline"
                >
                  Select All
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={() => setBulkForm(f => ({ ...f, selectedEmployeeIds: [] }))}
                  className="text-xs text-slate-500 font-semibold hover:underline"
                >
                  Clear
                </button>
              </div>
            </div>

            {/* Search within employees */}
            <div className="relative mb-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search employee..."
                value={empSearch}
                onChange={(e) => setEmpSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>

            <div className="max-h-52 overflow-y-auto border border-border rounded-lg divide-y divide-border">
              {allEmployees
                .filter(emp => {
                  const q = empSearch.toLowerCase();
                  return (
                    `${emp.firstName} ${emp.lastName}`.toLowerCase().includes(q) ||
                    emp.employeeId?.toLowerCase().includes(q)
                  );
                })
                .map(emp => {
                  const isSelected = bulkForm.selectedEmployeeIds.includes(emp._id);
                  return (
                    <label
                      key={emp._id}
                      className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-colors ${isSelected ? "bg-primary/8" : "hover:bg-muted/50"}`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {
                          setBulkForm(f => ({
                            ...f,
                            selectedEmployeeIds: isSelected
                              ? f.selectedEmployeeIds.filter(id => id !== emp._id)
                              : [...f.selectedEmployeeIds, emp._id],
                          }));
                        }}
                        className="accent-primary w-4 h-4 shrink-0"
                      />
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-7 h-7 rounded-full bg-primary/15 text-primary text-xs font-bold flex items-center justify-center shrink-0">
                          {getInitials(emp.firstName, emp.lastName)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground truncate">{formatFullName(emp.firstName, emp.lastName)}</p>
                          <p className="text-xs text-muted-foreground">{emp.employeeId}</p>
                        </div>
                      </div>
                    </label>
                  );
                })}
              {allEmployees.length === 0 && (
                <div className="flex items-center justify-center gap-2 py-6 text-muted-foreground text-sm">
                  <Users className="w-4 h-4" /> No employees found
                </div>
              )}
            </div>
          </div>

          {/* Info Note */}
          <p className="text-xs text-amber-600 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-lg px-3 py-2">
            ⚠️ Records where employees already have a punch-in will be <strong>skipped</strong> automatically to protect real attendance data.
          </p>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-border">
            <Button variant="outline" onClick={() => { setBulkModal(false); setEmpSearch(""); }}>
              Cancel
            </Button>
            <Button
              onClick={handleBulkMark}
              isLoading={bulkLoading}
              leftIcon={<CheckSquare className="w-4 h-4" />}
              disabled={bulkForm.selectedEmployeeIds.length === 0 || !bulkForm.fromDate || !bulkForm.toDate}
            >
              Mark Attendance ({bulkForm.selectedEmployeeIds.length} employees)
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default AttendanceList;
