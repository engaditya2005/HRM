import { useState, useEffect } from "react";
import {
  Search,
  Filter,
  Edit,
  Trash2,
  Eye,
  EyeOff,
  Download,
  UserPlus,
  Calendar,
  FileText,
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
import toast from "react-hot-toast";
import { useAuthStore } from "../../store/authStore";
import { format } from "date-fns";
import { useEmployeeApi } from "../../hooks/employee/useEmployeeApi";
import { LeaveBalanceModal } from "./LeaveBalanceModal";
import { OfferLetterModal } from "./OfferLetterModal";
import { CreateStaffStepper } from "./CreateStaffStepper";
import { useApiClient } from "../../hooks/useApiClient";
import { API_ROUTES } from "../../constants/routes";
import { EmployeeDocumentsView, EmployeeDocumentsEdit } from "./EmployeeDocumentsSection";

const EMPLOYMENT_TYPES = [
  "full-time",
  "part-time",
  "contract",
  "intern",
] as const;
type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  "full-time": "Full-Time",
  "part-time": "Part-Time",
  contract: "Contract",
  intern: "Intern",
} as const;
const normalizeEmploymentType = (value: string | undefined): EmploymentType | "" => {
  if (!value) return "";
  const normalized = value.toLowerCase() as EmploymentType;
  return EMPLOYMENT_TYPES.includes(normalized) ? normalized : "";
};


const EmployeeList = () => {
  const { hasRole, hasPermission, user: authUser } = useAuthStore();
  const api = useApiClient();
  const [companyName, setCompanyName] = useState<string | undefined>(undefined);

  // Fetch company name from /tenants/self
  useEffect(() => {
    const fetchCompany = async () => {
      try {
        // First try: /tenants/self (returns current user's company)
        const res = await api.get(API_ROUTES.TENANTS.SELF);
        const data = res.data?.data;
        const name = data?.name || data?.tenant?.name || data?.company?.name;
        if (name) { setCompanyName(name); return; }
      } catch { /* ignore */ }

      // Fallback: company from auth store if populated as object
      const c = authUser?.company;
      if (c && typeof c === 'object') {
        const name = (c as any).name;
        if (name) setCompanyName(name);
      }
    };
    fetchCompany();
  }, []);

  const canManageStaff = hasRole("ADMIN", "BRANCH_ADMIN", "JUNIOR_ADMIN", "HR");
  const isBranchScopedRole = hasRole("BRANCH_ADMIN", "JUNIOR_ADMIN", "HR");
  const [searchQuery, setSearchQuery] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [showFilters, setShowFilters] = useState(false);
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
  const [leaveBalanceModal, setLeaveBalanceModal] = useState<{
    open: boolean;
    employee: Employee | null;
  }>({ open: false, employee: null });
  const [showCreateStaffModal, setShowCreateStaffModal] = useState(false);
  const [staffEditingUser, setStaffEditingUser] = useState<User | null>(null);
  const [staffViewUser, setStaffViewUser] = useState<User | null>(null);
  const [staffDeleteUser, setStaffDeleteUser] = useState<User | null>(null);
  const [showStaffDeleteModal, setShowStaffDeleteModal] = useState(false);
  const [offerLetterModal, setOfferLetterModal] = useState<{ open: boolean; employee: Employee | null }>({
    open: false,
    employee: null,
  });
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
  const [isEditLoading, setIsEditLoading] = useState(false);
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
    webAttendanceEnabled: boolean;
    biometricAttendanceEnabled: boolean;
    gender: string;
    ctc: string;
    probationPeriod: string;
    isOfferAccepted: boolean;
    address: { street: string; addressLine2: string; city: string; state: string; zipCode: string; country: string; };
    permanentAddress: { sameAsCurrent: boolean; street: string; addressLine2: string; city: string; state: string; zipCode: string; country: string; };
    bankDetails: { beneficiaryName: string; bankName: string; branchName: string; accountNumber: string; ifscCode: string; };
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
    webAttendanceEnabled: true,
    biometricAttendanceEnabled: true,
    gender: "",
    ctc: "",
    probationPeriod: "",
    isOfferAccepted: false,
    address: { street: "", addressLine2: "", city: "", state: "", zipCode: "", country: "India" },
    permanentAddress: { sameAsCurrent: false, street: "", addressLine2: "", city: "", state: "", zipCode: "", country: "India" },
    bankDetails: { beneficiaryName: "", bankName: "", branchName: "", accountNumber: "", ifscCode: "" },
  });
  const [showAddressSection, setShowAddressSection] = useState(false);
  const [showBankDetailsSection, setShowBankDetailsSection] = useState(false);
  const [departmentOptions, setDepartmentOptions] = useState<
    Array<{ value: string; label: string }>
  >([]);
  const [designationOptions, setDesignationOptions] = useState<
    Array<{ value: string; label: string }>
  >([]);

  const getCurrentPosition = (): Promise<{ latitude: number; longitude: number }> =>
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
        (err) => reject(err),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
      );
    });
  const {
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
  } = useEmployeeApi(
    {
      page: pagination.page,
      limit: pagination.limit,
      search: appliedSearch,
      department: filters.department,
      status: filters.status,
      employmentType: normalizeEmploymentType(filters.employmentType),
    },
    {
      dropdownsEnabled: canManageStaff && showCreateStaffModal,
    },
  );

  const employees = employeesQuery.data?.employees ?? [];
  const isLoading = employeesQuery.isLoading || employeesQuery.isFetching;

  useEffect(() => {
    if (!employeesQuery.data) return;
    setPagination((prev) => ({
      ...prev,
      total: employeesQuery.data.total,
      totalPages: employeesQuery.data.totalPages,
      page: employeesQuery.data.page || prev.page,
    }));
  }, [employeesQuery.data]);

  useEffect(() => {
    setDepartmentOptions(departmentsDropdownQuery.data ?? []);
  }, [departmentsDropdownQuery.data]);

  useEffect(() => {
    setDesignationOptions(designationsDropdownQuery.data ?? []);
  }, [designationsDropdownQuery.data]);

  useEffect(() => {
    setPagination((prev) => (prev.page === 1 ? prev : { ...prev, page: 1 }));
  }, [filters.department, filters.status, filters.employmentType]);

  const handleSearch = () => {
    setAppliedSearch(searchQuery.trim());
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const handleDelete = async () => {
    if (!deleteModal.employee) return;

    try {
      await deleteEmployeeMutation.mutateAsync(deleteModal.employee._id);
      toast.success("Employee deleted successfully");
      setDeleteModal({ open: false, employee: null });
    } catch {
      toast.error("Failed to delete employee");
    }
  };

  const resetStaffForm = () => {
    setStaffRole("EMPLOYEE");
    setShowAddressSection(false);
    setShowBankDetailsSection(false);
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
      webAttendanceEnabled: true,
      biometricAttendanceEnabled: true,
      gender: "",
      ctc: "",
      probationPeriod: "",
      isOfferAccepted: false,
      address: { street: "", addressLine2: "", city: "", state: "", zipCode: "", country: "India" },
      permanentAddress: { sameAsCurrent: false, street: "", addressLine2: "", city: "", state: "", zipCode: "", country: "India" },
      bankDetails: { beneficiaryName: "", bankName: "", branchName: "", accountNumber: "", ifscCode: "" },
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
      await resetUserPasswordMutation.mutateAsync({
        userId: resetPasswordModal.user._id,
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

  const staffEmployee = staffViewUser?.employee;
  const staffEmployeeObj =
    staffEmployee && typeof staffEmployee === "object" ? staffEmployee : undefined;
  const staffEmployeeId =
    staffEmployeeObj?._id;
  const canManualAttendance =
    Boolean(staffEmployeeId) &&
    (isBranchScopedRole || hasPermission("ATTENDANCE_MARK")) &&
    staffViewUser?.role === "EMPLOYEE";
  const departmentLabel =
    typeof staffEmployeeObj?.department === "object" &&
      staffEmployeeObj?.department &&
      "name" in staffEmployeeObj.department
      ? staffEmployeeObj.department.name
      : typeof staffEmployeeObj?.department === "string"
        ? staffEmployeeObj.department
        : "-";
  const designationLabel =
    typeof staffEmployeeObj?.designation === "object" &&
      staffEmployeeObj?.designation &&
      "title" in staffEmployeeObj.designation
      ? staffEmployeeObj.designation.title
      : typeof staffEmployeeObj?.designation === "string"
        ? staffEmployeeObj.designation
        : "-";
  const branchLabel =
    typeof staffEmployeeObj?.branch === "object" &&
      staffEmployeeObj?.branch &&
      "name" in staffEmployeeObj.branch
      ? staffEmployeeObj.branch.name
      : typeof staffEmployeeObj?.branch === "string"
        ? staffEmployeeObj.branch
        : "-";

  const handleManualCheckIn = async () => {
    if (!staffEmployeeId) return;
    setIsManualCheckInLoading(true);
    try {
      const now = new Date();
      const month = now.getMonth() + 1;
      const year = now.getFullYear();
      const attendanceRes = await fetchEmployeeAttendanceByMonthMutation.mutateAsync(
        {
          employeeId: staffEmployeeId,
          month,
          year,
        },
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

      let location: { latitude: number; longitude: number } | undefined;
      try {
        location = await getCurrentPosition();
      } catch {
        // Continue manual check-in even if location is unavailable.
      }

      await manualCheckInMutation.mutateAsync({
        employeeId: staffEmployeeId,
        checkInLocation: location,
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
      const attendanceRes = await fetchEmployeeAttendanceByMonthMutation.mutateAsync(
        {
          employeeId: staffEmployeeId,
          month,
          year,
        },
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

      let location: { latitude: number; longitude: number } | undefined;
      try {
        location = await getCurrentPosition();
      } catch {
        // Continue manual check-out even if location is unavailable.
      }

      await manualCheckOutMutation.mutateAsync({
        employeeId: staffEmployeeId,
        checkOutLocation: location,
      });
      toast.success("Manual check-out successful");
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      toast.error(err.response?.data?.message || "Failed to check out");
    } finally {
      setIsManualCheckOutLoading(false);
    }
  };

  const fetchUserForEmployee = async (employee: Employee) => {
    // Try by email first
    let userRecord = await findUserByEmployeeEmailMutation.mutateAsync(
      employee.email,
    );

    // Fallback: If email got out of sync, try finding the user by firstName
    if (!userRecord) {
      userRecord = await findUserByEmployeeEmailMutation.mutateAsync(
        employee.firstName,
      );
    }

    if (!userRecord) {
      throw new Error("Could not find user for this employee");
    }

    return userRecord;
  };

  const openViewModal = async (employee: Employee) => {
    try {
      const userRecord = await fetchUserForEmployee(employee);
      setStaffViewUser({ ...userRecord, employee });
    } catch {
      toast.error("Failed to load employee details");
    }
  };

  const openEditModal = async (employee: Employee) => {
    setIsEditLoading(true);
    try {
      const userRecord = await fetchUserForEmployee(employee);
      const deptId =
        typeof employee.department === "object"
          ? employee.department?._id
          : employee.department || "";
      const desigId =
        typeof employee.designation === "object"
          ? employee.designation?._id
          : employee.designation || "";
      const joiningDate = employee.joiningDate
        ? employee.joiningDate.split("T")[0]
        : "";
      setStaffRole("EMPLOYEE");
      setStaffForm({
        name: userRecord.name || `${employee.firstName} ${employee.lastName}`,
        email: userRecord.email || employee.email,
        phone: employee.phone || "",
        password: "",
        permissions: userRecord.permissions || [],
        department: deptId,
        designation: desigId,
        joiningDate,
        employmentType:
          normalizeEmploymentType(employee.employmentType) || EMPLOYMENT_TYPES[0],
        geofenceEnabled:
          (employee as unknown as { geofenceEnabled?: boolean })
            .geofenceEnabled ?? true,
        webAttendanceEnabled:
          (employee as any).webAttendanceEnabled !== false,
        biometricAttendanceEnabled:
          (employee as any).biometricAttendanceEnabled !== false,
        gender: (employee as unknown as { gender?: string }).gender || "",
        ctc: (employee as unknown as { ctc?: number }).ctc?.toString() || "",
        probationPeriod: (employee as any).probationPeriod || "",
        isOfferAccepted: (employee as any).isOfferAccepted || false,
        address: {
          street: (employee as any).address?.street || "",
          addressLine2: (employee as any).address?.addressLine2 || "",
          city: (employee as any).address?.city || "",
          state: (employee as any).address?.state || "",
          zipCode: (employee as any).address?.zipCode || "",
          country: (employee as any).address?.country || "India",
        },
        permanentAddress: {
          sameAsCurrent: (employee as any).permanentAddressSameAsCurrent || false,
          street: (employee as any).permanentAddress?.street || "",
          addressLine2: (employee as any).permanentAddress?.addressLine2 || "",
          city: (employee as any).permanentAddress?.city || "",
          state: (employee as any).permanentAddress?.state || "",
          zipCode: (employee as any).permanentAddress?.zipCode || "",
          country: (employee as any).permanentAddress?.country || "India",
        },
        bankDetails: {
          beneficiaryName: (employee as any).bankDetails?.beneficiaryName || (employee as any).beneficiaryName || "",
          bankName: (employee as any).bankDetails?.bankName || (employee as any).bankName || "",
          branchName: (employee as any).bankDetails?.branchName || (employee as any).branchName || "",
          accountNumber: (employee as any).bankDetails?.accountNumber || (employee as any).accountNumber || "",
          ifscCode: (employee as any).bankDetails?.ifscCode || (employee as any).ifscCode || "",
        },
      });
      const hasBankDetails = Boolean(
        (employee as any).bankDetails?.bankName ||
        (employee as any).bankDetails?.accountNumber ||
        (employee as any).bankName ||
        (employee as any).accountNumber
      );
      setShowBankDetailsSection(hasBankDetails);
      setStaffEditingUser({ ...userRecord, employee });
      setShowCreateStaffModal(true);
    } catch {
      toast.error("Failed to load employee data");
    } finally {
      setIsEditLoading(false);
    }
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
          employmentType: EMPLOYMENT_TYPE_LABELS[staffForm.employmentType],
          geofenceEnabled: staffForm.geofenceEnabled,
          webAttendanceEnabled: staffForm.webAttendanceEnabled,
          biometricAttendanceEnabled: staffForm.biometricAttendanceEnabled,
          gender: staffForm.gender || undefined,
          ctc: staffForm.ctc ? Number(staffForm.ctc) : undefined,
          address: (staffForm.address.street || staffForm.address.city) ? staffForm.address : undefined,
          permanentAddress: staffForm.permanentAddress.sameAsCurrent
            ? undefined
            : (staffForm.permanentAddress.street || staffForm.permanentAddress.city)
              ? { street: staffForm.permanentAddress.street, addressLine2: staffForm.permanentAddress.addressLine2, city: staffForm.permanentAddress.city, state: staffForm.permanentAddress.state, zipCode: staffForm.permanentAddress.zipCode, country: staffForm.permanentAddress.country }
              : undefined,
          permanentAddressSameAsCurrent: staffForm.permanentAddress.sameAsCurrent,
          bankDetails: (
            staffForm.bankDetails.beneficiaryName ||
            staffForm.bankDetails.bankName ||
            staffForm.bankDetails.branchName ||
            staffForm.bankDetails.accountNumber ||
            staffForm.bankDetails.ifscCode
          ) ? staffForm.bankDetails : undefined,
        };
      }
    }

    try {
      if (isEditing && staffEditingUser) {
        await updateUserMutation.mutateAsync({
          userId: staffEditingUser._id,
          body: payload,
        });
        if (staffRole === "EMPLOYEE" && staffEditingUser.employee) {
          const employeeId =
            typeof staffEditingUser.employee === "object"
              ? staffEditingUser.employee._id
              : staffEditingUser.employee;
          if (employeeId) {
            const nameParts = staffForm.name.trim().split(/\s+/);
            const firstName = nameParts[0];
            const rawLastName = nameParts.slice(1).join(" ");
            const existingEmp = typeof staffEditingUser?.employee === "object" ? (staffEditingUser?.employee as any) : null;
            const lastName = rawLastName.length >= 2 ? rawLastName : (existingEmp?.lastName || "NA");

            await patchEmployeeMutation.mutateAsync({
              employeeId,
              body: {
                firstName,
                lastName,
                email: staffForm.email,
                phone: staffForm.phone || undefined,
                department: staffForm.department || undefined,
                designation: staffForm.designation || undefined,
                joiningDate: staffForm.joiningDate || undefined,
                employmentType: staffForm.employmentType,
                geofenceEnabled: staffForm.geofenceEnabled,
                webAttendanceEnabled: staffForm.webAttendanceEnabled,
                biometricAttendanceEnabled: staffForm.biometricAttendanceEnabled,
                gender: staffForm.gender || undefined,
                ctc: staffForm.ctc ? Number(staffForm.ctc) : undefined,
                probationPeriod: staffForm.probationPeriod || undefined,
                isOfferAccepted: staffForm.isOfferAccepted,
                address: (staffForm.address.street || staffForm.address.city) ? staffForm.address : undefined,
                permanentAddressSameAsCurrent: staffForm.permanentAddress.sameAsCurrent,
                permanentAddress: staffForm.permanentAddress.sameAsCurrent
                  ? undefined
                  : (staffForm.permanentAddress.street || staffForm.permanentAddress.city)
                    ? { street: staffForm.permanentAddress.street, addressLine2: staffForm.permanentAddress.addressLine2, city: staffForm.permanentAddress.city, state: staffForm.permanentAddress.state, zipCode: staffForm.permanentAddress.zipCode, country: staffForm.permanentAddress.country }
                    : undefined,
                bankDetails: (
                  staffForm.bankDetails.beneficiaryName ||
                  staffForm.bankDetails.bankName ||
                  staffForm.bankDetails.branchName ||
                  staffForm.bankDetails.accountNumber ||
                  staffForm.bankDetails.ifscCode
                ) ? staffForm.bankDetails : undefined,
              },
            });
          }
        }
        toast.success("Staff updated successfully");
      } else {
        await createStaffMutation.mutateAsync(payload);
        toast.success("Staff created successfully");
      }
      setShowCreateStaffModal(false);
      setStaffEditingUser(null);
      resetStaffForm();
      void employeesQuery.refetch();
    } catch {
      toast.error(
        isEditing ? "Failed to update staff" : "Failed to create staff",
      );
    }
  };

  const handleStaffDelete = async () => {
    if (!staffDeleteUser) return;
    try {
      await deleteStaffMutation.mutateAsync(staffDeleteUser._id);
      toast.success("Staff deleted successfully");
      setShowStaffDeleteModal(false);
      setStaffDeleteUser(null);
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
          <div className="w-10 h-10 rounded-full bg-linear-to-br from-teal-400 via-emerald-500 to-green-500 flex items-center justify-center text-white font-bold shadow-lg shadow-teal-500/25">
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
      render: (employee: Employee) => {
        const normalizedEmploymentType = normalizeEmploymentType(employee.employmentType);
        return (
          <Badge
            variant={
              normalizedEmploymentType === "full-time"
                ? "primary"
                : normalizedEmploymentType === "part-time"
                  ? "info"
                  : normalizedEmploymentType === "contract"
                    ? "warning"
                    : "default"
            }
            size="sm"
          >
            {normalizedEmploymentType
              ? EMPLOYMENT_TYPE_LABELS[normalizedEmploymentType]
              : employee.employmentType}
          </Badge>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      render: (employee: Employee) => {
        if (!(employee as any).isOfferAccepted) {
          return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-700 border border-amber-300 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-700">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse inline-block" />
              Onboarding
            </span>
          );
        }
        return (
          <Badge variant={employee.isActive ? "success" : "danger"} size="sm">
            {employee.isActive ? "Active" : "Inactive"}
          </Badge>
        );
      },
    },
    {
      key: "actions",
      header: "Actions",
      render: (employee: Employee) => (
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              openViewModal(employee);
            }}
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
            title="View"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setOfferLetterModal({ open: true, employee });
            }}
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-green-600 transition-colors"
            title="Offer Letter"
          >
            <FileText className="w-4 h-4" />
          </button>
          {(hasPermission("EMPLOYEE_UPDATE") ||
            hasRole("BRANCH_ADMIN", "JUNIOR_ADMIN")) && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  openEditModal(employee);
                }}
                disabled={isEditLoading}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-primary transition-colors disabled:opacity-50"
                title="Edit"
              >
                <Edit className="w-4 h-4" />
              </button>
            )}
          {canManageStaff && (employee as any).isOfferAccepted && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setLeaveBalanceModal({ open: true, employee });
              }}
              className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-amber-500 transition-colors"
              title="Manage Leaves"
            >
              <Calendar className="w-4 h-4" />
            </button>
          )}
          {hasPermission("EMPLOYEE_DELETE") && (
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
            onClick={() => {
              if (!employees.length) {
                toast.error("No employees to export");
                return;
              }
              const headers = ["Employee ID", "First Name", "Last Name", "Email", "Phone", "Department", "Designation", "Employment Type", "Status", "Joining Date"];
              const sortedEmployees = [...employees].sort((a: Employee, b: Employee) => (a.employeeId || "").localeCompare(b.employeeId || ""));
              const rows = sortedEmployees.map((emp: Employee) => {
                const dept = typeof emp.department === "object" ? emp.department?.name : emp.department || "-";
                const desig = typeof emp.designation === "object" ? emp.designation?.title : emp.designation || "-";
                const joinDate = emp.joiningDate ? format(new Date(emp.joiningDate), "dd-MM-yyyy") : "-";
                return [
                  emp.employeeId || "-",
                  emp.firstName || "-",
                  emp.lastName || "-",
                  emp.email || "-",
                  emp.phone || "-",
                  dept,
                  desig,
                  emp.employmentType || "-",
                  emp.isActive ? "Active" : "Inactive",
                  joinDate,
                ].map((val) => `"${String(val).replace(/"/g, '""')}"`).join(",");
              });
              const csv = [headers.join(","), ...rows].join("\n");
              const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
              const url = URL.createObjectURL(blob);
              const link = document.createElement("a");
              link.href = url;
              link.download = `employees_${format(new Date(), "dd-MM-yyyy")}.csv`;
              link.click();
              URL.revokeObjectURL(url);
              toast.success("Employee data exported successfully");
            }}
          >
            Export
          </Button>
          <Button
            variant="outline"
            className="w-full sm:w-auto"
            leftIcon={<Download className="w-4 h-4" />}
            onClick={async () => {
              const loadingToastId = toast.loading("Fetching all employees...");
              try {
                const res = await api.get("/employees?limit=1000");
                const allEmployees = Array.isArray(res.data?.data) ? res.data.data : (res.data?.data?.employees || []);

                if (!Array.isArray(allEmployees) || allEmployees.length === 0) {
                  toast.error("No employee data found", { id: loadingToastId });
                  return;
                }

                const activeEmployees = allEmployees.filter((emp: any) => emp.isActive && emp.isOfferAccepted);
                if (activeEmployees.length === 0) {
                  toast.error("No active onboarded employees found", { id: loadingToastId });
                  return;
                }

                const headers = ["EmployeeCode", "EmployeeName"];
                const sortedEmployees = [...activeEmployees].sort((a: any, b: any) =>
                  (a.employeeId || "").localeCompare(b.employeeId || "")
                );

                const rows = sortedEmployees.map((emp: any) => {
                  let enrollNo = emp.biometricId || "";
                  if (!enrollNo) {
                    const digits = (emp.employeeId || "").replace(/\D/g, "");
                    enrollNo = digits || emp.employeeId || "";
                  }
                  const fullName = `${emp.firstName || ""} ${emp.lastName || ""}`.trim();
                  return [
                    enrollNo,
                    fullName
                  ].map((val) => `"${String(val).replace(/"/g, '""')}"`).join(",");
                });

                const csv = [headers.join(","), ...rows].join("\n");
                const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.href = url;
                link.download = `biometric_employees_${format(new Date(), "dd-MM-yyyy")}.csv`;
                link.click();
                URL.revokeObjectURL(url);
                toast.success("Biometric import template exported successfully", { id: loadingToastId });
              } catch (error: any) {
                console.error("Biometric export error:", error);
                const errMsg = error?.response?.data?.message || error?.message || "Failed to export biometric template";
                toast.error(errMsg, { id: loadingToastId });
              }
            }}
          >
            Export for Biometric
          </Button>
          {canManageStaff && (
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
            <Button
              className="flex-1 sm:flex-none"
              variant="outline"
              leftIcon={<Filter className="w-4 h-4" />}
              onClick={() => setShowFilters(!showFilters)}
            >
              Filters
            </Button>
            <Button className="flex-1 sm:flex-none" onClick={handleSearch}>
              Search
            </Button>
          </div>
        </div>

        {showFilters && (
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
              options={EMPLOYMENT_TYPES.map((value) => ({
                value,
                label: EMPLOYMENT_TYPE_LABELS[value],
              }))}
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
                employees.filter(
                  (e) => e.employmentType?.toLowerCase?.() === "full-time",
                ).length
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
      </div>

      {/* Table */}
      <div className="animate-fadeIn" style={{ animationDelay: "500ms" }}>
        <Table<Employee>
          data={employees}
          columns={columns}
          isLoading={isLoading}
          emptyMessage="No employees found"
          onRowClick={undefined}
        />
      </div>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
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

      {/* Create Staff Stepper Modal (new staff only) */}
      {!staffEditingUser && (
        <CreateStaffStepper
          isOpen={showCreateStaffModal && !staffEditingUser}
          onClose={() => { setShowCreateStaffModal(false); resetStaffForm(); }}
          onSuccess={() => { setShowCreateStaffModal(false); resetStaffForm(); void employeesQuery.refetch(); }}
          onRefresh={() => void employeesQuery.refetch()}
          createStaffMutation={createStaffMutation}
          departmentOptions={departmentOptions}
          designationOptions={designationOptions}
          companyName={companyName}
        />
      )}

      {/* Edit Staff Modal (existing inline form, unchanged) */}
      {staffEditingUser && (
        <Modal
          isOpen={showCreateStaffModal}
          onClose={() => {
            setShowCreateStaffModal(false);
            setStaffEditingUser(null);
            resetStaffForm();
          }}
          title="Update Staff"
          size="xl"
        >
          <div className="space-y-4">
            {/* Row 1: Name + Email */}
            <div className="grid grid-cols-2 gap-4">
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
            </div>

            {/* Row 2: Phone + Password */}
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Phone"
                value={staffForm.phone}
                autoComplete="off"
                onChange={(e) =>
                  setStaffForm((prev) => ({ ...prev, phone: e.target.value }))
                }
              />
              <div>
                <Input
                  label="Password (optional)"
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
                <div className="flex items-center justify-end mt-1">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => openResetPasswordModal(staffEditingUser)}
                  >
                    Reset Password
                  </Button>
                </div>
              </div>
            </div>

            <Select
              label="Role"
              options={[{ value: "EMPLOYEE", label: "Employee" }]}
              value={staffRole}
              onChange={(e) =>
                setStaffRole(e.target.value === "EMPLOYEE" ? "EMPLOYEE" : "HR")
              }
            />

            {staffRole === "EMPLOYEE" && (
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <Select label="Department" options={departmentOptions} placeholder="Select department" value={staffForm.department}
                    onChange={(e) => setStaffForm((prev) => ({ ...prev, department: e.target.value }))} />
                  <Select label="Designation" options={designationOptions} placeholder="Select designation" value={staffForm.designation}
                    onChange={(e) => setStaffForm((prev) => ({ ...prev, designation: e.target.value }))} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <Input label="Joining Date" type="date" value={staffForm.joiningDate}
                    onChange={(e) => setStaffForm((prev) => ({ ...prev, joiningDate: e.target.value }))} />
                  <Select label="Employment Type"
                    options={EMPLOYMENT_TYPES.map((value) => ({ value, label: EMPLOYMENT_TYPE_LABELS[value] }))}
                    value={staffForm.employmentType}
                    onChange={(e) => setStaffForm((prev) => ({ ...prev, employmentType: e.target.value as EmploymentType }))} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <Select label="Gender"
                    options={[{ value: "Male", label: "Male" }, { value: "Female", label: "Female" }, { value: "Others", label: "Others" }]}
                    placeholder="Select gender" value={staffForm.gender}
                    onChange={(e) => setStaffForm((prev) => ({ ...prev, gender: e.target.value }))} />
                  <Input label="CTC (Annual)" type="number" placeholder="e.g. 500000" value={staffForm.ctc}
                    onChange={(e) => setStaffForm((prev) => ({ ...prev, ctc: e.target.value }))} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <Input label="Probation Period" placeholder="e.g. 3 months" value={staffForm.probationPeriod}
                    onChange={(e) => setStaffForm((prev) => ({ ...prev, probationPeriod: e.target.value }))} />
                </div>
                {/* ── Attendance Settings ── */}
                <div className="space-y-2">
                  {/* 1. Enable Geo-Tag (parent toggle) */}
                  <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700">
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Enable Geo-Tag</p>
                      <p className="text-xs text-slate-500">Allow location-based attendance (Web / Mobile)</p>
                    </div>
                    <input type="checkbox" checked={staffForm.webAttendanceEnabled}
                      onChange={(e) => setStaffForm((prev) => ({ ...prev, webAttendanceEnabled: e.target.checked }))}
                      className="h-5 w-5 rounded border-slate-300 text-primary focus:ring-primary cursor-pointer" />
                  </div>

                  {/* 1a. Geo-Fencing (sub-option, only visible when Geo-Tag is ON) */}
                  {staffForm.webAttendanceEnabled && (
                    <div className="flex items-center justify-between p-3 ml-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800/50">
                      <div>
                        <p className="text-sm font-semibold text-blue-800 dark:text-blue-300">↳ Geo-Fencing</p>
                        <p className="text-xs text-blue-600 dark:text-blue-400">Restrict check-in to branch radius only</p>
                      </div>
                      <input type="checkbox" checked={staffForm.geofenceEnabled}
                        onChange={(e) => setStaffForm((prev) => ({ ...prev, geofenceEnabled: e.target.checked }))}
                        className="h-5 w-5 rounded border-blue-300 text-blue-600 focus:ring-blue-500 cursor-pointer" />
                    </div>
                  )}

                  {/* 2. Biometric Attendance (separate toggle) */}
                  <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700">
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Biometric Attendance</p>
                      <p className="text-xs text-slate-500">Process biometric punch-in/out for this employee</p>
                    </div>
                    <input type="checkbox" checked={staffForm.biometricAttendanceEnabled}
                      onChange={(e) => setStaffForm((prev) => ({ ...prev, biometricAttendanceEnabled: e.target.checked }))}
                      className="h-5 w-5 rounded border-slate-300 text-primary focus:ring-primary cursor-pointer" />
                  </div>
                </div>
              </div>
            )}

            {/* Conditional Offer Acceptance Block */}
            {staffRole === "EMPLOYEE" && staffEditingUser?.employee && !staffForm.isOfferAccepted ? (
              <div className="mt-4 p-5 bg-amber-50 border border-amber-200 dark:bg-amber-900/10 dark:border-amber-900/30 rounded-xl flex flex-col items-center justify-center text-center">
                <p className="text-sm text-amber-800 dark:text-amber-200 mb-3">
                  Offer Letter has not been accepted by the candidate yet. Accept the offer to proceed with Address and Document upload.
                </p>
                <Button type="button" onClick={() => setStaffForm(p => ({ ...p, isOfferAccepted: true }))}
                  className="bg-amber-500 hover:bg-amber-600 text-white">
                  Accept & Approve Offer
                </Button>
              </div>
            ) : (
              <>
                {/* Address Details collapsible */}
                <div>
                  <button type="button" onClick={() => setShowAddressSection((v) => !v)}
                    className="flex items-center gap-2 text-sm font-semibold text-primary hover:text-primary/80 transition-colors">
                    <span className="flex items-center justify-center w-6 h-6 rounded-full border-2 border-primary text-primary font-bold text-base leading-none" style={{ lineHeight: 1 }}>
                      {showAddressSection ? "−" : "+"}
                    </span>
                    Address Details
                  </button>
                  {showAddressSection && (
                    <div className="mt-4 space-y-5 p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700">
                      <div>
                        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-3">Current Address</p>
                        <div className="grid grid-cols-1 gap-3">
                          <Input label="Address Line 1" placeholder="House / Flat / Street" value={staffForm.address.street}
                            onChange={(e) => setStaffForm((prev) => ({ ...prev, address: { ...prev.address, street: e.target.value } }))} />
                          <Input label="Address Line 2" placeholder="Landmark / Area (optional)" value={staffForm.address.addressLine2}
                            onChange={(e) => setStaffForm((prev) => ({ ...prev, address: { ...prev.address, addressLine2: e.target.value } }))} />
                          <div className="grid grid-cols-2 gap-3">
                            <Input label="City" placeholder="City" value={staffForm.address.city}
                              onChange={(e) => setStaffForm((prev) => ({ ...prev, address: { ...prev.address, city: e.target.value } }))} />
                            <Input label="State" placeholder="State" value={staffForm.address.state}
                              onChange={(e) => setStaffForm((prev) => ({ ...prev, address: { ...prev.address, state: e.target.value } }))} />
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <Input label="PIN Code" placeholder="e.g. 110001" value={staffForm.address.zipCode}
                              onChange={(e) => setStaffForm((prev) => ({ ...prev, address: { ...prev.address, zipCode: e.target.value } }))} />
                            <Input label="Country" placeholder="Country" value={staffForm.address.country}
                              onChange={(e) => setStaffForm((prev) => ({ ...prev, address: { ...prev.address, country: e.target.value } }))} />
                          </div>
                        </div>
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Permanent Address</p>
                          <label className="flex items-center gap-2 text-xs text-slate-500 cursor-pointer select-none">
                            <input type="checkbox" checked={staffForm.permanentAddress.sameAsCurrent}
                              onChange={(e) => setStaffForm((prev) => ({ ...prev, permanentAddress: { ...prev.permanentAddress, sameAsCurrent: e.target.checked } }))}
                              className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary cursor-pointer" />
                            Same as current address
                          </label>
                        </div>
                        {!staffForm.permanentAddress.sameAsCurrent && (
                          <div className="grid grid-cols-1 gap-3">
                            <Input label="Address Line 1" placeholder="House / Flat / Street" value={staffForm.permanentAddress.street}
                              onChange={(e) => setStaffForm((prev) => ({ ...prev, permanentAddress: { ...prev.permanentAddress, street: e.target.value } }))} />
                            <Input label="Address Line 2" placeholder="Landmark / Area (optional)" value={staffForm.permanentAddress.addressLine2}
                              onChange={(e) => setStaffForm((prev) => ({ ...prev, permanentAddress: { ...prev.permanentAddress, addressLine2: e.target.value } }))} />
                            <div className="grid grid-cols-2 gap-3">
                              <Input label="City" value={staffForm.permanentAddress.city}
                                onChange={(e) => setStaffForm((prev) => ({ ...prev, permanentAddress: { ...prev.permanentAddress, city: e.target.value } }))} />
                              <Input label="State" value={staffForm.permanentAddress.state}
                                onChange={(e) => setStaffForm((prev) => ({ ...prev, permanentAddress: { ...prev.permanentAddress, state: e.target.value } }))} />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              <Input label="PIN Code" value={staffForm.permanentAddress.zipCode}
                                onChange={(e) => setStaffForm((prev) => ({ ...prev, permanentAddress: { ...prev.permanentAddress, zipCode: e.target.value } }))} />
                              <Input label="Country" value={staffForm.permanentAddress.country}
                                onChange={(e) => setStaffForm((prev) => ({ ...prev, permanentAddress: { ...prev.permanentAddress, country: e.target.value } }))} />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Bank Account Details collapsible */}
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={() => setShowBankDetailsSection((v) => !v)}
                    className="flex items-center gap-2 text-sm font-semibold text-primary hover:text-primary/80 transition-colors"
                  >
                    <span
                      className="flex items-center justify-center w-6 h-6 rounded-full border-2 border-primary text-primary font-bold text-base leading-none"
                      style={{ lineHeight: 1 }}
                    >
                      {showBankDetailsSection ? "−" : "+"}
                    </span>
                    Bank Account Details
                  </button>
                  {showBankDetailsSection && (
                    <div className="mt-4 space-y-4 p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 animate-fadeIn">
                      <Input
                        label="Beneficiary Name"
                        placeholder="e.g. JOHN DOE"
                        value={staffForm.bankDetails.beneficiaryName}
                        onChange={(e) =>
                          setStaffForm((prev) => ({
                            ...prev,
                            bankDetails: {
                              ...prev.bankDetails,
                              beneficiaryName: e.target.value,
                            },
                          }))
                        }
                      />
                      <div className="grid grid-cols-2 gap-3">
                        <Input
                          label="Bank Name"
                          placeholder="e.g. Union Bank of India"
                          value={staffForm.bankDetails.bankName}
                          onChange={(e) =>
                            setStaffForm((prev) => ({
                              ...prev,
                              bankDetails: {
                                ...prev.bankDetails,
                                bankName: e.target.value,
                              },
                            }))
                          }
                        />
                        <Input
                          label="Bank Branch Name"
                          placeholder="e.g. Bhanaipur Molanapur Amargarh"
                          value={staffForm.bankDetails.branchName}
                          onChange={(e) =>
                            setStaffForm((prev) => ({
                              ...prev,
                              bankDetails: {
                                ...prev.bankDetails,
                                branchName: e.target.value,
                              },
                            }))
                          }
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <Input
                          label="Bank Account Number"
                          placeholder="e.g. 415802010364592"
                          value={staffForm.bankDetails.accountNumber}
                          onChange={(e) =>
                            setStaffForm((prev) => ({
                              ...prev,
                              bankDetails: {
                                ...prev.bankDetails,
                                accountNumber: e.target.value,
                              },
                            }))
                          }
                        />
                        <Input
                          label="IFSC Code"
                          placeholder="e.g. UBINO541583"
                          value={staffForm.bankDetails.ifscCode}
                          onChange={(e) =>
                            setStaffForm((prev) => ({
                              ...prev,
                              bankDetails: {
                                ...prev.bankDetails,
                                ifscCode: e.target.value,
                              },
                            }))
                          }
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Documents Edit Section */}
                {staffRole === "EMPLOYEE" && staffEditingUser?.employee && (
                  <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">Documents</p>
                    <EmployeeDocumentsEdit employeeId={typeof staffEditingUser.employee === "object" ? (staffEditingUser.employee as any)._id : staffEditingUser.employee} />
                  </div>
                )}
              </>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button type="button" variant="ghost" onClick={() => { setShowCreateStaffModal(false); setStaffEditingUser(null); resetStaffForm(); }}>Cancel</Button>
              <Button type="button" onClick={submitCreateStaff}>Update Staff</Button>
            </div>
          </div>
        </Modal>
      )}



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
              {staffEmployeeObj?.phone || "-"}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">
              Gender
            </p>
            <p className="text-sm text-slate-700 dark:text-slate-300">
              {staffEmployeeObj?.gender || "-"}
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
              {staffEmployeeObj?.employmentType || "-"}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">
              Joining Date
            </p>
            <p className="text-sm text-slate-700 dark:text-slate-300">
              {staffEmployeeObj?.joiningDate
                ? staffEmployeeObj.joiningDate.split("T")[0]
                : "-"}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">
              Probation Period
            </p>
            <p className="text-sm text-slate-700 dark:text-slate-300">
              {(staffEmployeeObj as any)?.probationPeriod || "-"}
            </p>
          </div>
          {/* Bank Details View Section */}
          {(staffEmployeeObj?.bankDetails?.bankName || staffEmployeeObj?.bankName) && (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
              <p className="text-xs uppercase tracking-wide text-slate-500 mb-2 font-semibold">Bank Account Details</p>
              <div className="space-y-1 pl-2">
                {((staffEmployeeObj as any).bankDetails?.beneficiaryName || (staffEmployeeObj as any).beneficiaryName) && (
                  <p className="text-sm text-slate-700 dark:text-slate-300">
                    <span className="text-slate-400">Beneficiary: </span>
                    {(staffEmployeeObj as any).bankDetails?.beneficiaryName || (staffEmployeeObj as any).beneficiaryName}
                  </p>
                )}
                {((staffEmployeeObj as any).bankDetails?.bankName || (staffEmployeeObj as any).bankName) && (
                  <p className="text-sm text-slate-700 dark:text-slate-300">
                    <span className="text-slate-400">Bank Name: </span>
                    {(staffEmployeeObj as any).bankDetails?.bankName || (staffEmployeeObj as any).bankName}
                  </p>
                )}
                {((staffEmployeeObj as any).bankDetails?.branchName || (staffEmployeeObj as any).branchName) && (
                  <p className="text-sm text-slate-700 dark:text-slate-300">
                    <span className="text-slate-400">Branch Name: </span>
                    {(staffEmployeeObj as any).bankDetails?.branchName || (staffEmployeeObj as any).branchName}
                  </p>
                )}
                {((staffEmployeeObj as any).bankDetails?.accountNumber || (staffEmployeeObj as any).accountNumber) && (
                  <p className="text-sm text-slate-700 dark:text-slate-300">
                    <span className="text-slate-400">Account Number: </span>
                    {(staffEmployeeObj as any).bankDetails?.accountNumber || (staffEmployeeObj as any).accountNumber}
                  </p>
                )}
                {((staffEmployeeObj as any).bankDetails?.ifscCode || (staffEmployeeObj as any).ifscCode) && (
                  <p className="text-sm text-slate-700 dark:text-slate-300">
                    <span className="text-slate-400">IFSC Code: </span>
                    {(staffEmployeeObj as any).bankDetails?.ifscCode || (staffEmployeeObj as any).ifscCode}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Documents View Section */}
          {staffEmployeeObj?._id && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
              <p className="text-xs uppercase tracking-wide text-slate-500 mb-2">Documents</p>
              <EmployeeDocumentsView employeeId={staffEmployeeObj._id} />
            </div>
          )}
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

      <LeaveBalanceModal
        isOpen={leaveBalanceModal.open}
        onClose={() => setLeaveBalanceModal({ open: false, employee: null })}
        employeeId={leaveBalanceModal.employee?._id || null}
        employeeName={leaveBalanceModal.employee ? `${leaveBalanceModal.employee.firstName} ${leaveBalanceModal.employee.lastName}` : ''}
      />

      <OfferLetterModal
        isOpen={offerLetterModal.open}
        onClose={() => setOfferLetterModal({ open: false, employee: null })}
        employee={offerLetterModal.employee}
        companyName={companyName}
      />
    </div>
  );
};

export default EmployeeList;
