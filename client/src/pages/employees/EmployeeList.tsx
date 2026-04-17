import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Filter,
  Edit,
  Trash2,
  Eye,
  EyeOff,
  Download,
  UserPlus,
} from "lucide-react";
import {
  Button,
  Card,
  Input,
  Badge,
  Table,
  Modal,
  Select,
} from "../../components/ui";
import type { Employee, User } from "../../types";
import api from "../../lib/api";
import toast from "react-hot-toast";
import { useAuthStore } from "../../store/authStore";
import { format } from "date-fns";

const EMPLOYMENT_TYPES = [
  "Full-Time",
  "Part-Time",
  "Contract",
  "Intern",
  "Probation",
] as const;
type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
const STAFF_PERMISSION_OPTIONS = [
  { value: "EMPLOYEE_CREATE", label: "Employee Create" },
  { value: "EMPLOYEE_VIEW", label: "Employee View" },
  { value: "EMPLOYEE_UPDATE", label: "Employee Update" },
  { value: "ATTENDANCE_VIEW", label: "Attendance View" },
  { value: "ATTENDANCE_MARK", label: "Attendance Mark" },
  { value: "LEAVE_VIEW", label: "Leave View" },
  { value: "LEAVE_APPROVE", label: "Leave Approve" },
  { value: "PAYROLL_VIEW", label: "Payroll View" },
  { value: "REPORTS_VIEW", label: "Reports View" },
] as const;

const EmployeeList = () => {
  const navigate = useNavigate();
  const { hasRole, hasPermission } = useAuthStore();
  const isBranchAdmin = hasRole("ADMIN", "BRANCH_ADMIN", "JUNIOR_ADMIN", "HR");
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [staffUsers, setStaffUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [staffRoleFilter, _setStaffRoleFilter] = useState<"EMPLOYEE" | "HR">(
    "EMPLOYEE",
  );
  const [deleteModal, setDeleteModal] = useState<{
    open: boolean;
    employee: Employee | null;
  }>({
    open: false,
    employee: null,
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  const [filters, setFilters] = useState({
    department: "",
    status: "",
    employmentType: "",
  });
  const [showCreateStaffModal, setShowCreateStaffModal] = useState(false);
  const [staffEditingUser, setStaffEditingUser] = useState<User | null>(null);
  const [staffViewUser, setStaffViewUser] = useState<User | null>(null);
  const [staffDeleteUser, setStaffDeleteUser] = useState<User | null>(null);
  const [showStaffDeleteModal, setShowStaffDeleteModal] = useState(false);
  const [staffRole, setStaffRole] = useState<"HR" | "EMPLOYEE">("EMPLOYEE");
  const [resetPasswordModal, setResetPasswordModal] = useState<{
    open: boolean;
    user: User | null;
  }>({
    open: false,
    user: null,
  });
  const [resetPassword, setResetPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");
  const [resetShowPassword, setResetShowPassword] = useState(false);
  const [resetShowConfirm, setResetShowConfirm] = useState(false);
  const [isManualCheckInLoading, setIsManualCheckInLoading] = useState(false);
  const [isManualCheckOutLoading, setIsManualCheckOutLoading] = useState(false);
  const [showStaffPassword, setShowStaffPassword] = useState(false);
  const [staffForm, setStaffForm] = useState<{
    name: string;
    email: string;
    phone: string;
    password: string;
    permissions: string[];
    department: string;
    designation: string;
    joiningDate: string;
    employmentType: EmploymentType;
    geofenceEnabled: boolean;
  }>({
    name: "",
    email: "",
    phone: "",
    password: "",
    permissions: [] as string[],
    department: "",
    designation: "",
    joiningDate: "",
    employmentType: EMPLOYMENT_TYPES[0],
    geofenceEnabled: true,
  });
  const [departmentOptions, setDepartmentOptions] = useState<
    Array<{ value: string; label: string }>
  >([]);
  const [designationOptions, setDesignationOptions] = useState<
    Array<{ value: string; label: string }>
  >([]);

  const fetchEmployees = async () => {
    setIsLoading(true);
    try {
      if (isBranchAdmin) {
        const response = await api.get(`/users?role=${staffRoleFilter}`);
        const rawUsers = (response.data?.data?.users || []) as User[];
        const filtered = rawUsers.filter((u) => u.role === staffRoleFilter);
        setStaffUsers(filtered);
        return;
      }

      const params = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
        ...(searchQuery && { search: searchQuery }),
        ...(filters.department && { department: filters.department }),
        ...(filters.status && { isActive: filters.status }),
        ...(filters.employmentType && {
          employmentType: filters.employmentType,
        }),
      });

      const response = await api.get(`/employees?${params}`);
      const payload = response.data?.data;

      if (Array.isArray(payload?.employees)) {
        setEmployees(payload.employees);
        setPagination((prev) => ({
          ...prev,
          total: payload.total || 0,
          page: payload.page || prev.page,
          totalPages: payload.totalPages || 0,
        }));
      } else if (Array.isArray(payload)) {
        setEmployees(payload);
      } else if (Array.isArray(payload?.data)) {
        setEmployees(payload.data);
      } else {
        setEmployees([]);
      }
    } catch (err) {
      console.error("Failed to fetch employees:", err);
      toast.error("Failed to load employees");
      if (isBranchAdmin) {
        setStaffUsers([]);
      } else {
        setEmployees([]);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const fetchDepartmentsDropdown = async () => {
    try {
      const response = await api.get("/departments/dropdown");
      const departments = (response.data.data || []) as Array<{
        _id: string;
        name: string;
        code: string;
      }>;
      setDepartmentOptions(
        departments.map((item) => ({
          value: item._id,
          label: `${item.name} (${item.code})`,
        })),
      );
    } catch {
      setDepartmentOptions([]);
    }
  };

  const fetchDesignationsDropdown = async () => {
    try {
      const response = await api.get("/designations/dropdown");
      const designations = (response.data.data || []) as Array<{
        _id: string;
        title: string;
        code: string;
      }>;
      setDesignationOptions(
        designations.map((item) => ({
          value: item._id,
          label: `${item.title} (${item.code})`,
        })),
      );
    } catch {
      setDesignationOptions([]);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, [pagination.page, filters, staffRoleFilter, isBranchAdmin]);

  useEffect(() => {
    if (!isBranchAdmin || !showCreateStaffModal) return;
    fetchDepartmentsDropdown();
    fetchDesignationsDropdown();
  }, [isBranchAdmin, showCreateStaffModal]);

  const handleSearch = () => {
    setPagination((prev) => ({ ...prev, page: 1 }));
    fetchEmployees();
  };

  const handleDelete = async () => {
    if (!deleteModal.employee) return;

    try {
      await api.delete(`/employees/${deleteModal.employee._id}`);
      toast.success("Employee deleted successfully");
      setDeleteModal({ open: false, employee: null });
      fetchEmployees();
    } catch {
      toast.error("Failed to delete employee");
    }
  };

  const resetStaffForm = () => {
    setStaffRole("EMPLOYEE");
    setStaffForm({
      name: "",
      email: "",
      phone: "",
      password: "",
      permissions: [],
      department: "",
      designation: "",
      joiningDate: "",
      employmentType: EMPLOYMENT_TYPES[0],
      geofenceEnabled: true,
    });
  };

  const openResetPasswordModal = (u: User) => {
    setResetPassword("");
    setResetConfirmPassword("");
    setResetShowPassword(false);
    setResetShowConfirm(false);
    setResetPasswordModal({ open: true, user: u });
  };

  const closeResetPasswordModal = () => {
    setResetPasswordModal({ open: false, user: null });
    setResetPassword("");
    setResetConfirmPassword("");
    setResetShowPassword(false);
    setResetShowConfirm(false);
  };

  const handleResetPassword = async () => {
    if (!resetPassword || !resetConfirmPassword) {
      toast.error("Please enter both passwords");
      return;
    }
    if (resetPassword !== resetConfirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    if (!resetPasswordModal.user) return;
    try {
      await api.put(`/users/${resetPasswordModal.user._id}/reset-password`, {
        password: resetPassword,
        confirmPassword: resetConfirmPassword,
      });
      toast.success("Password reset successfully");
      closeResetPasswordModal();
    } catch (error: unknown) {
      const err = error as {
        response?: { data?: { message?: string; error?: string } };
      };
      toast.error(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Failed to reset password",
      );
    }
  };

  const openStaffView = async (u: User) => {
    setStaffViewUser(u);

    const employeeId =
      typeof u.employee === "object" && u.employee
        ? (u.employee as { _id?: string })._id
        : (u.employee as string | undefined);

    if (!employeeId) return;

    try {
      const response = await api.get(`/employees/${employeeId}`);
      const employee = response.data?.data;
      if (employee) {
        setStaffViewUser((prev) => (prev ? { ...prev, employee } : prev));
      }
    } catch {
      // Keep the basic user details if full employee fetch fails.
    }
  };

  const staffEmployee = staffViewUser?.employee;
  const staffEmployeeId =
    staffEmployee && typeof staffEmployee === "object"
      ? staffEmployee._id
      : undefined;
  const canManualAttendance =
    Boolean(staffEmployeeId) &&
    (isBranchAdmin || hasPermission("ATTENDANCE_MARK")) &&
    staffViewUser?.role === "EMPLOYEE";
  const departmentLabel =
    typeof staffEmployee?.department === "object" &&
    staffEmployee?.department &&
    "name" in staffEmployee.department
      ? staffEmployee.department.name
      : typeof staffEmployee?.department === "string"
        ? staffEmployee.department
        : "-";
  const designationLabel =
    typeof staffEmployee?.designation === "object" &&
    staffEmployee?.designation &&
    "title" in staffEmployee.designation
      ? staffEmployee.designation.title
      : typeof staffEmployee?.designation === "string"
        ? staffEmployee.designation
        : "-";
  const branchLabel =
    typeof staffEmployee?.branch === "object" &&
    staffEmployee?.branch &&
    "name" in staffEmployee.branch
      ? staffEmployee.branch.name
      : typeof staffEmployee?.branch === "string"
        ? staffEmployee.branch
        : "-";

  const handleManualCheckIn = async () => {
    if (!staffEmployeeId) return;
    setIsManualCheckInLoading(true);
    try {
      const now = new Date();
      const month = now.getMonth() + 1;
      const year = now.getFullYear();
      const attendanceRes = await api.get(
        `/attendance/employee/${staffEmployeeId}?month=${month}&year=${year}`,
      );
      const attendances = attendanceRes.data?.data?.attendances || [];
      const todayStr = format(now, "yyyy-MM-dd");
      const todayAttendance = attendances.find(
        (att: { date?: string; checkIn?: string }) => {
          if (!att?.date) return false;
          return format(new Date(att.date), "yyyy-MM-dd") === todayStr;
        },
      );

      if (todayAttendance?.checkIn) {
        toast.error("Already checked in today.");
        return;
      }

      await api.post("/attendance/manual-check-in", {
        employee: staffEmployeeId,
      });
      toast.success("Manual check-in successful");
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      toast.error(err.response?.data?.message || "Failed to check in");
    } finally {
      setIsManualCheckInLoading(false);
    }
  };

  const handleManualCheckOut = async () => {
    if (!staffEmployeeId) return;
    setIsManualCheckOutLoading(true);
    try {
      const now = new Date();
      const month = now.getMonth() + 1;
      const year = now.getFullYear();
      const attendanceRes = await api.get(
        `/attendance/employee/${staffEmployeeId}?month=${month}&year=${year}`,
      );
      const attendances = attendanceRes.data?.data?.attendances || [];
      const todayStr = format(now, "yyyy-MM-dd");
      const todayAttendance = attendances.find(
        (att: { date?: string; checkIn?: string; checkOut?: string }) => {
          if (!att?.date) return false;
          return format(new Date(att.date), "yyyy-MM-dd") === todayStr;
        },
      );

      if (!todayAttendance?.checkIn) {
        toast.error("Check-out only possible after check-in.");
        return;
      }

      if (todayAttendance?.checkOut) {
        toast.error("Already checked out for today.");
        return;
      }

      await api.post("/attendance/manual-check-out", {
        employee: staffEmployeeId,
      });
      toast.success("Manual check-out successful");
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      toast.error(err.response?.data?.message || "Failed to check out");
    } finally {
      setIsManualCheckOutLoading(false);
    }
  };

  const openStaffEditModal = async (u: User) => {
    setStaffEditingUser(u);
    setStaffRole(u.role === "HR" ? "HR" : "EMPLOYEE");

    let employeeData = u.employee;
    const employeeId =
      typeof u.employee === "object" && u.employee
        ? (u.employee as { _id?: string })._id
        : (u.employee as string | undefined);

    if (employeeId) {
      try {
        const response = await api.get(`/employees/${employeeId}`);
        if (response.data?.data) {
          employeeData = response.data.data;
        }
      } catch {
        // Fallback to existing user-embedded employee data.
      }
    }

    const getIdOrString = (
      value: unknown,
      key: "department" | "designation",
    ) => {
      if (!value) return "";
      if (typeof value === "string") return value;
      if (typeof value === "object") {
        const obj = value as { _id?: string; name?: string; title?: string };
        if (obj._id) return obj._id;
        if (key === "department" && obj.name) return obj.name;
        if (key === "designation" && obj.title) return obj.title;
      }
      return "";
    };

    setStaffForm({
      name: u.name || "",
      email: u.email || "",
      phone:
        (u as User & { phone?: string }).phone ||
        (employeeData as Employee | undefined)?.phone ||
        "",
      password: "",
      permissions: u.permissions || [],
      department: getIdOrString(
        (employeeData as Employee | undefined)?.department,
        "department",
      ),
      designation: getIdOrString(
        (employeeData as Employee | undefined)?.designation,
        "designation",
      ),
      joiningDate:
        employeeData && typeof employeeData === "object"
          ? (employeeData as Employee).joiningDate?.slice(0, 10) || ""
          : "",
      employmentType:
        employeeData && typeof employeeData === "object"
          ? ((employeeData as Employee).employmentType as EmploymentType) ||
            EMPLOYMENT_TYPES[0]
          : EMPLOYMENT_TYPES[0],
      geofenceEnabled:
        employeeData && typeof employeeData === "object"
          ? ((employeeData as any).geofenceEnabled ?? true)
          : true,
    });
    setShowCreateStaffModal(true);
  };

  const submitCreateStaff = async () => {
    const isEditing = Boolean(staffEditingUser);
    if (
      !staffForm.name ||
      !staffForm.email ||
      !staffForm.phone ||
      (!isEditing && !staffForm.password)
    ) {
      toast.error("Please fill all required fields");
      return;
    }

    if (staffRole === "HR") {
      if (!staffForm.permissions.length) {
        toast.error("Please select at least one permission");
        return;
      }
    }

    if (staffRole === "EMPLOYEE" && !isEditing) {
      if (
        !staffForm.department ||
        !staffForm.designation ||
        !staffForm.joiningDate ||
        !staffForm.employmentType
      ) {
        toast.error("Please fill all employee profile fields");
        return;
      }
    }

    const payload: Record<string, unknown> = {
      name: staffForm.name,
      email: staffForm.email,
      phone: staffForm.phone,
      role: staffRole,
    };
    if (!isEditing || staffForm.password) {
      payload.password = staffForm.password;
    }

    if (staffRole === "HR") {
      payload.permissions = staffForm.permissions;
    }

    if (!isEditing && staffRole === "EMPLOYEE") {
      const nameParts = staffForm.name.trim().split(/\s+/);
      const firstName = nameParts[0];
      const rawLastName = nameParts.slice(1).join(" ");
      const lastName = rawLastName.length >= 2 ? rawLastName : "NA";

      if (
        staffForm.department ||
        staffForm.designation ||
        staffForm.joiningDate ||
        staffForm.employmentType
      ) {
        payload.employee = {
          firstName,
          lastName,
          email: staffForm.email,
          phone: staffForm.phone,
          department: staffForm.department || undefined,
          designation: staffForm.designation || undefined,
          joiningDate: staffForm.joiningDate || undefined,
          basicSalary: 0,
          employmentType: staffForm.employmentType,
          geofenceEnabled: staffForm.geofenceEnabled,
        };
      }
    }

    try {
      if (isEditing && staffEditingUser) {
        await api.put(`/users/${staffEditingUser._id}`, payload);
        if (staffRole === "EMPLOYEE" && staffEditingUser.employee) {
          const employeeId =
            typeof staffEditingUser.employee === "object"
              ? staffEditingUser.employee._id
              : staffEditingUser.employee;
          if (employeeId) {
            await api.put(`/employees/${employeeId}`, {
              department: staffForm.department || undefined,
              designation: staffForm.designation || undefined,
              joiningDate: staffForm.joiningDate || undefined,
              employmentType: staffForm.employmentType,
              geofenceEnabled: staffForm.geofenceEnabled,
            });
          }
        }
        toast.success("Staff updated successfully");
      } else {
        await api.post("/branch-admin/create-staff", payload);
        toast.success("Staff created successfully");
      }
      setShowCreateStaffModal(false);
      setStaffEditingUser(null);
      resetStaffForm();
      fetchEmployees();
    } catch {
      toast.error(
        isEditing ? "Failed to update staff" : "Failed to create staff",
      );
    }
  };

  const handleStaffDelete = async () => {
    if (!staffDeleteUser) return;
    try {
      await api.delete(`/users/${staffDeleteUser._id}`);
      toast.success("Staff deleted successfully");
      setShowStaffDeleteModal(false);
      setStaffDeleteUser(null);
      fetchEmployees();
    } catch {
      toast.error("Failed to delete staff");
    }
  };

  const columns = [
    {
      key: "employee",
      header: "Employee",
      render: (employee: Employee) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-teal-400 via-emerald-500 to-green-500 flex items-center justify-center text-white font-bold shadow-lg shadow-teal-500/25">
            {employee.firstName.charAt(0).toUpperCase()}
            {employee.lastName.charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="font-bold text-slate-900 dark:text-slate-100">
              {employee.firstName} {employee.lastName}
            </p>
            <p className="text-xs text-slate-500">{employee.employeeId}</p>
          </div>
        </div>
      ),
    },
    {
      key: "email",
      header: "Email",
      render: (employee: Employee) => (
        <span className="text-slate-500">{employee.email}</span>
      ),
    },
    {
      key: "department",
      header: "Department",
      render: (employee: Employee) => (
        <span>
          {typeof employee.department === "object"
            ? employee.department?.name
            : "-"}
        </span>
      ),
    },
    {
      key: "designation",
      header: "Designation",
      render: (employee: Employee) => (
        <span>
          {typeof employee.designation === "object"
            ? employee.designation?.title
            : "-"}
        </span>
      ),
    },
    {
      key: "employmentType",
      header: "Type",
      render: (employee: Employee) => (
        <Badge
          variant={
            employee.employmentType === "Full-Time"
              ? "primary"
              : employee.employmentType === "Part-Time"
                ? "info"
                : employee.employmentType === "Contract"
                  ? "warning"
                  : "default"
          }
          size="sm"
        >
          {employee.employmentType}
        </Badge>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (employee: Employee) => (
        <Badge variant={employee.isActive ? "success" : "danger"} size="sm">
          {employee.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (employee: Employee) => (
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/employees/${employee._id}`);
            }}
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
            title="View"
          >
            <Eye className="w-4 h-4" />
          </button>
          {(hasPermission("EMPLOYEE_UPDATE") ||
            hasRole("BRANCH_ADMIN", "JUNIOR_ADMIN")) && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/employees/${employee._id}/edit`);
              }}
              className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-primary transition-colors"
              title="Edit"
            >
              <Edit className="w-4 h-4" />
            </button>
          )}
          {hasRole("SUPER_ADMIN", "ADMIN", "BRANCH_ADMIN", "JUNIOR_ADMIN") && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setDeleteModal({ open: true, employee });
              }}
              className="p-2 rounded-lg hover:bg-danger/10 text-slate-500 hover:text-danger transition-colors"
              title="Delete"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    },
  ];
  const staffColumns = [
    {
      key: "user",
      header: "User",
      render: (u: User) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-teal-400 via-emerald-500 to-green-500 flex items-center justify-center text-white font-bold shadow-lg shadow-teal-500/25">
            {u.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="font-bold text-slate-900 dark:text-slate-100">
              {u.name}
            </p>
            <p className="text-xs text-slate-500">{u.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (u: User) => (
        <Badge variant={u.role === "HR" ? "info" : "success"} size="sm">
          {u.role === "HR" ? "HR" : "Employee"}
        </Badge>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (u: User) => (
        <Badge variant={u.isActive ? "success" : "danger"} size="sm">
          {u.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (u: User) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => openStaffView(u)}
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-primary transition-colors"
            title="View"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => openStaffEditModal(u)}
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-primary transition-colors"
            title="Edit"
          >
            <Edit className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setStaffDeleteUser(u);
              setShowStaffDeleteModal(true);
            }}
            className="p-2 rounded-lg hover:bg-danger/10 text-slate-500 hover:text-danger transition-colors"
            title="Delete"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const filteredStaffUsers = staffUsers.filter((u) => {
    const q = searchQuery.toLowerCase();
    return (
      u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="animate-fadeIn">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Employees
          </h1>
          <p className="text-slate-500 mt-1 text-sm">
            Manage your organization's employees
          </p>
        </div>
        <div
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 animate-fadeIn w-full md:w-auto"
          style={{ animationDelay: "100ms" }}
        >
          <Button
            variant="outline"
            className="w-full sm:w-auto"
            leftIcon={<Download className="w-4 h-4" />}
          >
            Export
          </Button>
          {hasRole("ADMIN", "BRANCH_ADMIN", "JUNIOR_ADMIN", "HR") && (
            <Button
              className="w-full sm:w-auto"
              onClick={() => setShowCreateStaffModal(true)}
              leftIcon={<UserPlus className="w-4 h-4" />}
            >
              Create Staff
            </Button>
          )}
          {/* {hasPermission('EMPLOYEE_CREATE') && !hasRole('HR') && (
            <Button
              className="w-full sm:w-auto"
              onClick={() => navigate('/employees/new')}
              leftIcon={<UserPlus className="w-4 h-4" />}
            >
              Add Employee
            </Button>
          )} */}
        </div>
      </div>

      {/* Search & Filters */}
      <Card className="animate-fadeIn" style={{ animationDelay: "200ms" }}>
        <div className="flex flex-col md:flex-row gap-3">
          <div className="flex-1">
            <Input
              placeholder="Search by name, email, or employee ID..."
              leftIcon={<Search className="w-5 h-5" />}
              value={searchQuery}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setSearchQuery(e.target.value)
              }
              onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) =>
                e.key === "Enter" && handleSearch()
              }
            />
          </div>

          <div className="flex flex-row gap-3">
            {!isBranchAdmin && (
              <Button
                className="flex-1 sm:flex-none"
                variant="outline"
                leftIcon={<Filter className="w-4 h-4" />}
                onClick={() => setShowFilters(!showFilters)}
              >
                Filters
              </Button>
            )}
            <Button className="flex-1 sm:flex-none" onClick={handleSearch}>
              Search
            </Button>
          </div>
        </div>

        {!isBranchAdmin && showFilters && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4 pt-4 border-t border-border">
            <Select
              label="Status"
              options={[
                { value: "true", label: "Active" },
                { value: "false", label: "Inactive" },
              ]}
              placeholder="All Statuses"
              value={filters.status}
              onChange={(e) =>
                setFilters({ ...filters, status: e.target.value })
              }
            />
            <Select
              label="Employment Type"
              options={[
                { value: "Full-Time", label: "Full-Time" },
                { value: "Part-Time", label: "Part-Time" },
                { value: "Contract", label: "Contract" },
                { value: "Intern", label: "Intern" },
                { value: "Probation", label: "Probation" },
              ]}
              placeholder="All Types"
              value={filters.employmentType}
              onChange={(e) =>
                setFilters({ ...filters, employmentType: e.target.value })
              }
            />
            <div className="flex items-end">
              <Button
                variant="ghost"
                onClick={() =>
                  setFilters({ department: "", status: "", employmentType: "" })
                }
              >
                Clear Filters
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {isBranchAdmin ? (
          <>
            <Card
              variant="stat"
              padding="sm"
              className="animate-fadeIn"
              style={{ animationDelay: "300ms" }}
            >
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                Total Staff
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                {filteredStaffUsers.length}
              </p>
            </Card>
            <Card
              variant="stat"
              padding="sm"
              className="animate-fadeIn"
              style={{ animationDelay: "350ms" }}
            >
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                Active
              </p>
              <p className="text-2xl font-bold text-green-500 mt-1">
                {filteredStaffUsers.filter((u) => u.isActive).length}
              </p>
            </Card>
            <Card
              variant="stat"
              padding="sm"
              className="animate-fadeIn"
              style={{ animationDelay: "400ms" }}
            >
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                HR
              </p>
              <p className="text-2xl font-bold text-primary mt-1">
                {filteredStaffUsers.filter((u) => u.role === "HR").length}
              </p>
            </Card>
            <Card
              variant="stat"
              padding="sm"
              className="animate-fadeIn"
              style={{ animationDelay: "450ms" }}
            >
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                Employees
              </p>
              <p className="text-2xl font-bold text-blue-500 mt-1">
                {filteredStaffUsers.filter((u) => u.role === "EMPLOYEE").length}
              </p>
            </Card>
          </>
        ) : (
          <>
            <Card
              variant="stat"
              padding="sm"
              className="animate-fadeIn"
              style={{ animationDelay: "300ms" }}
            >
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                Total Employees
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                {pagination.total || employees.length}
              </p>
            </Card>
            <Card
              variant="stat"
              padding="sm"
              className="animate-fadeIn"
              style={{ animationDelay: "350ms" }}
            >
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                Active
              </p>
              <p className="text-2xl font-bold text-green-500 mt-1">
                {employees.filter((e) => e.isActive).length}
              </p>
            </Card>
            <Card
              variant="stat"
              padding="sm"
              className="animate-fadeIn"
              style={{ animationDelay: "400ms" }}
            >
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                Full-Time
              </p>
              <p className="text-2xl font-bold text-primary mt-1">
                {
                  employees.filter((e) => e.employmentType === "Full-Time")
                    .length
                }
              </p>
            </Card>
            <Card
              variant="stat"
              padding="sm"
              className="animate-fadeIn"
              style={{ animationDelay: "450ms" }}
            >
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                New This Month
              </p>
              <p className="text-2xl font-bold text-blue-500 mt-1">
                {
                  employees.filter(
                    (e) =>
                      new Date(e.createdAt).getMonth() ===
                      new Date().getMonth(),
                  ).length
                }
              </p>
            </Card>
          </>
        )}
      </div>

      {/* Table */}
      <div className="animate-fadeIn" style={{ animationDelay: "500ms" }}>
        {isBranchAdmin ? (
          <Table<User>
            data={filteredStaffUsers}
            columns={staffColumns}
            isLoading={isLoading}
            emptyMessage="No staff found"
            onRowClick={undefined}
          />
        ) : (
          <Table<Employee>
            data={employees}
            columns={columns}
            isLoading={isLoading}
            emptyMessage="No employees found"
            onRowClick={undefined}
          />
        )}
      </div>

      {/* Pagination */}
      {!isBranchAdmin && pagination.totalPages > 1 && (
        <div
          className="flex flex-col sm:flex-row items-center justify-between gap-4 animate-fadeIn"
          style={{ animationDelay: "600ms" }}
        >
          <p className="text-sm text-slate-500 text-center sm:text-left">
            Showing {(pagination.page - 1) * pagination.limit + 1} to{" "}
            {Math.min(pagination.page * pagination.limit, pagination.total)} of{" "}
            {pagination.total} employees
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setPagination((prev) => ({ ...prev, page: prev.page - 1 }))
              }
              disabled={pagination.page === 1}
            >
              Previous
            </Button>
            {Array.from(
              { length: Math.min(5, pagination.totalPages) },
              (_, i) => {
                const page = i + 1;
                return (
                  <Button
                    key={page}
                    variant={pagination.page === page ? "primary" : "ghost"}
                    size="sm"
                    onClick={() => setPagination((prev) => ({ ...prev, page }))}
                  >
                    {page}
                  </Button>
                );
              },
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setPagination((prev) => ({ ...prev, page: prev.page + 1 }))
              }
              disabled={pagination.page === pagination.totalPages}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      <Modal
        isOpen={deleteModal.open}
        onClose={() => setDeleteModal({ open: false, employee: null })}
        title="Delete Employee"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-slate-500">
            Are you sure you want to delete{" "}
            <span className="font-bold text-slate-900 dark:text-slate-100">
              {deleteModal.employee?.firstName} {deleteModal.employee?.lastName}
            </span>
            ? This action cannot be undone.
          </p>
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="ghost"
              onClick={() => setDeleteModal({ open: false, employee: null })}
            >
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete}>
              Delete
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={showCreateStaffModal}
        onClose={() => {
          setShowCreateStaffModal(false);
          setStaffEditingUser(null);
          resetStaffForm();
        }}
        title={staffEditingUser ? "Update Staff" : "Create Staff"}
        size="md"
      >
        <div className="space-y-4">
          <Input
            label="Full Name"
            value={staffForm.name}
            onChange={(e) =>
              setStaffForm((prev) => ({ ...prev, name: e.target.value }))
            }
          />
          <Input
            label="Email"
            type="email"
            value={staffForm.email}
            onChange={(e) =>
              setStaffForm((prev) => ({ ...prev, email: e.target.value }))
            }
          />
          <Input
            label="Phone"
            value={staffForm.phone}
            autoComplete="off"
            onChange={(e) =>
              setStaffForm((prev) => ({ ...prev, phone: e.target.value }))
            }
          />
          <Input
            label={staffEditingUser ? "Password (optional)" : "Password"}
            type={showStaffPassword ? "text" : "password"}
            value={staffForm.password}
            autoComplete="new-password"
            onChange={(e) =>
              setStaffForm((prev) => ({ ...prev, password: e.target.value }))
            }
            rightIcon={
              <button
                type="button"
                onClick={() => setShowStaffPassword((prev) => !prev)}
                className="text-slate-500 hover:text-primary transition-colors"
              >
                {showStaffPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            }
          />
          {staffEditingUser && (
            <div className="flex items-center justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => openResetPasswordModal(staffEditingUser)}
              >
                Reset Password
              </Button>
            </div>
          )}

          <Select
            label="Role"
            options={[{ value: "EMPLOYEE", label: "Employee" }]}
            value={staffRole}
            onChange={(e) =>
              setStaffRole(e.target.value === "EMPLOYEE" ? "EMPLOYEE" : "HR")
            }
          />

          {staffRole === "HR" && (
            <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
                Access Permissions
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {STAFF_PERMISSION_OPTIONS.map((permission) => (
                  <label
                    key={permission.value}
                    className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300"
                  >
                    <input
                      type="checkbox"
                      value={permission.value}
                      checked={staffForm.permissions.includes(permission.value)}
                      className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                      onChange={(e) =>
                        setStaffForm((prev) => ({
                          ...prev,
                          permissions: e.target.checked
                            ? [...prev.permissions, permission.value]
                            : prev.permissions.filter(
                                (p) => p !== permission.value,
                              ),
                        }))
                      }
                    />
                    {permission.label}
                  </label>
                ))}
              </div>
            </div>
          )}

          {staffRole === "EMPLOYEE" && (
            <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4 space-y-4">
              <Select
                label="Department"
                options={departmentOptions}
                placeholder="Select department"
                value={staffForm.department}
                onChange={(e) =>
                  setStaffForm((prev) => ({
                    ...prev,
                    department: e.target.value,
                  }))
                }
              />
              <Select
                label="Designation"
                options={designationOptions}
                placeholder="Select designation"
                value={staffForm.designation}
                onChange={(e) =>
                  setStaffForm((prev) => ({
                    ...prev,
                    designation: e.target.value,
                  }))
                }
              />
              <Input
                label="Joining Date"
                type="date"
                value={staffForm.joiningDate}
                onChange={(e) =>
                  setStaffForm((prev) => ({
                    ...prev,
                    joiningDate: e.target.value,
                  }))
                }
              />
              <Select
                label="Employment Type"
                options={EMPLOYMENT_TYPES.map((value) => ({
                  value,
                  label: value,
                }))}
                value={staffForm.employmentType}
                onChange={(e) =>
                  setStaffForm((prev) => ({
                    ...prev,
                    employmentType: e.target.value as EmploymentType,
                  }))
                }
              />
              <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700">
                <div className="flex-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Location Binded Attendance
                  </p>
                  <p className="text-xs text-slate-500">
                    Radius check for check-in/out
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={staffForm.geofenceEnabled}
                  onChange={(e) =>
                    setStaffForm((prev) => ({
                      ...prev,
                      geofenceEnabled: e.target.checked,
                    }))
                  }
                  className="h-5 w-5 rounded border-slate-300 text-primary focus:ring-primary cursor-pointer"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setShowCreateStaffModal(false);
                setStaffEditingUser(null);
                resetStaffForm();
              }}
            >
              Cancel
            </Button>
            <Button type="button" onClick={submitCreateStaff}>
              {staffEditingUser ? "Update Staff" : "Create Staff"}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={resetPasswordModal.open}
        onClose={closeResetPasswordModal}
        title="Reset Password"
        size="sm"
      >
        <div className="space-y-4">
          <Input
            label="New Password"
            type={resetShowPassword ? "text" : "password"}
            value={resetPassword}
            onChange={(e) => setResetPassword(e.target.value)}
            rightIcon={
              <button
                type="button"
                onClick={() => setResetShowPassword((prev) => !prev)}
                className="text-slate-500 hover:text-primary transition-colors"
              >
                {resetShowPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            }
          />
          <Input
            label="Confirm Password"
            type={resetShowConfirm ? "text" : "password"}
            value={resetConfirmPassword}
            onChange={(e) => setResetConfirmPassword(e.target.value)}
            rightIcon={
              <button
                type="button"
                onClick={() => setResetShowConfirm((prev) => !prev)}
                className="text-slate-500 hover:text-primary transition-colors"
              >
                {resetShowConfirm ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            }
          />
          <div className="flex items-center justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={closeResetPasswordModal}>
              Cancel
            </Button>
            <Button onClick={handleResetPassword}>Reset</Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(staffViewUser)}
        onClose={() => setStaffViewUser(null)}
        title="Staff Details"
        size="sm"
      >
        <div className="space-y-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">
              Name
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {staffViewUser?.name || "-"}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">
              Email
            </p>
            <p className="text-sm text-slate-700 dark:text-slate-300">
              {staffViewUser?.email || "-"}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">
              Phone
            </p>
            <p className="text-sm text-slate-700 dark:text-slate-300">
              {staffEmployee?.phone || "-"}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">
              Gender
            </p>
            <p className="text-sm text-slate-700 dark:text-slate-300">
              {staffEmployee?.gender || "-"}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">
              Role
            </p>
            <p className="text-sm text-slate-700 dark:text-slate-300">
              {staffViewUser?.role === "HR" ? "HR" : "Employee"}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">
              Department
            </p>
            <p className="text-sm text-slate-700 dark:text-slate-300">
              {departmentLabel}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">
              Designation
            </p>
            <p className="text-sm text-slate-700 dark:text-slate-300">
              {designationLabel}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">
              Branch
            </p>
            <p className="text-sm text-slate-700 dark:text-slate-300">
              {branchLabel}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">
              Employment Type
            </p>
            <p className="text-sm text-slate-700 dark:text-slate-300">
              {staffEmployee?.employmentType || "-"}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">
              Joining Date
            </p>
            <p className="text-sm text-slate-700 dark:text-slate-300">
              {staffEmployee?.joiningDate
                ? staffEmployee.joiningDate.split("T")[0]
                : "-"}
            </p>
          </div>
          {/* <div>
              <p className="text-xs uppercase tracking-wide text-slate-500">Basic Salary</p>
              <p className="text-sm text-slate-700 dark:text-slate-300">
                {staffEmployee?.basicSalary ?? '-'}
              </p>
            </div> */}
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">
              Status
            </p>
            <p className="text-sm text-slate-700 dark:text-slate-300">
              {staffViewUser?.isActive ? "Active" : "Inactive"}
            </p>
          </div>
          {canManualAttendance && (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
              <p className="text-xs uppercase tracking-wide text-slate-500 mb-2">
                Manual Attendance
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={handleManualCheckIn}
                  isLoading={isManualCheckInLoading}
                >
                  Manual Check In
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleManualCheckOut}
                  isLoading={isManualCheckOutLoading}
                >
                  Manual Check Out
                </Button>
              </div>
            </div>
          )}
          <div className="flex items-center justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => setStaffViewUser(null)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={showStaffDeleteModal}
        onClose={() => {
          setShowStaffDeleteModal(false);
          setStaffDeleteUser(null);
        }}
        title="Delete Staff"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-slate-500">
            Delete{" "}
            <span className="font-bold text-slate-900 dark:text-slate-100">
              {staffDeleteUser?.name}
            </span>
            ?
          </p>
          <div className="flex items-center justify-end gap-3 mt-6">
            <Button
              variant="ghost"
              onClick={() => {
                setShowStaffDeleteModal(false);
                setStaffDeleteUser(null);
              }}
            >
              Cancel
            </Button>
            <Button variant="danger" onClick={handleStaffDelete}>
              Delete
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default EmployeeList;
