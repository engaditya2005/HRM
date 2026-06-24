import { useState, useEffect } from "react";
import {
  GitBranch,
  Plus,
  Edit,
  Trash2,
  Search,
  MapPin,
  Building2,
  Eye,
  EyeOff,
} from "lucide-react";
import toast from "react-hot-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Button,
  Card,
  Input,
  Badge,
  Table,
  Modal,
  Select,
} from "../../components/ui";
import LocationPicker from "../../components/LocationPicker";
import type { Branch } from "../../types";
import { useApiClient } from "../../hooks/useApiClient";
import { useAuthStore } from "../../store/authStore";
import { API_ROUTES } from "../../constants/routes";
import { ROLES } from "../../constants/roles";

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

const branchSchema = z.object({
  name: z.string().min(2, "Branch name must be at least 2 characters"),
  code: z.string().min(2, "Code must be at least 2 characters"),
  company: z.string().optional(),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  phone: z.string().optional(),
  address: z.string().optional(),
  latitude: z.number({ message: "Latitude is required" }),
  longitude: z.number({ message: "Longitude is required" }),
  radius: z.number({ message: "Radius is required" }).min(1, "Minimum 1m"),
  isHeadOffice: z.boolean().optional(),
  adminName: z
    .string()
    .optional()
    .refine(
      (value) => !value || value.trim().length >= 2,
      "Admin name must be at least 2 characters",
    ),
  adminPassword: z
    .union([
      z.string().min(6, "Password must be at least 6 characters"),
      z.literal(""),
    ])
    .optional(),
  adminRole: z.enum(["JUNIOR_ADMIN", "HR"]).optional(),
  permissions: z.array(z.string()).optional(),
});

type BranchForm = z.infer<typeof branchSchema>;

const BranchList = () => {
  const api = useApiClient();
  const { user, hasRole } = useAuthStore();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [companies, setCompanies] = useState<
    { value: string; label: string }[]
  >([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [formModal, setFormModal] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [deleteModal, setDeleteModal] = useState<{
    open: boolean;
    branch: Branch | null;
  }>({
    open: false,
    branch: null,
  });
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm<BranchForm>({
    resolver: zodResolver(branchSchema),
    defaultValues: {
      radius: 10,
    },
  });

  const currentRadius = watch("radius") || 10;

  const currentCompanyId =
    typeof user?.company === "object" ? user.company?._id : user?.company;
  const currentCompanyName =
    typeof user?.company === "object" ? user.company?.name : "Your Company";

  const fetchBranches = async () => {
    setIsLoading(true);
    try {
      const response = await api.get(`${API_ROUTES.BRANCHES.BASE}?limit=10000`);
      const payload = response.data?.data;

      if (Array.isArray(payload?.branches)) {
        setBranches(payload.branches);
      } else if (Array.isArray(payload)) {
        setBranches(payload);
      } else if (Array.isArray(payload?.data)) {
        setBranches(payload.data);
      } else {
        setBranches([]);
      }
    } catch (error) {
      console.error("Failed to fetch branches:", error);
      const err = error as { response?: { data?: { message?: string } } };
      toast.error(err.response?.data?.message || "Failed to fetch branches");
      setBranches([]);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchCompanies = async () => {
    try {
      const response = await api.get(API_ROUTES.TENANTS.BASE);
      const payload = response.data?.data;
      const data = Array.isArray(payload?.tenants)
        ? payload.tenants
        : Array.isArray(payload?.companies)
          ? payload.companies
          : Array.isArray(payload)
            ? payload
            : Array.isArray(payload?.data)
              ? payload.data
              : [];
      setCompanies(
        data.map((c: { _id: string; name: string }) => ({
          value: c._id,
          label: c.name,
        })),
      );
    } catch (error) {
      console.error("Failed to fetch companies:", error);
      setCompanies([]);
    }
  };

  useEffect(() => {
    if (!user) return;

    fetchBranches();

    if (user.role === ROLES.SUPER_ADMIN) {
      fetchCompanies();
    } else {
      setCompanies([]);
    }
  }, [user?._id, user?.role]);

  const openEditModal = (branch: Branch) => {
    setEditingBranch(branch);
    setValue("name", branch.name);
    setValue("code", branch.code);
    setValue(
      "company",
      typeof branch.company === "object" ? branch.company._id : branch.company,
    );
    setValue("email", branch.email || "");
    setValue("phone", branch.phone || "");
    setValue("address", branch.address || "");
    setValue("latitude", branch.latitude || 0);
    setValue("longitude", branch.longitude || 0);
    setValue("radius", branch.radius || 10);
    if (branch.latitude && branch.longitude) {
      setLocation({ lat: branch.latitude, lng: branch.longitude });
    } else {
      setLocation(null);
    }
    setValue("isHeadOffice", branch.isHeadOffice || false);
    setValue("adminName", "");
    setValue("adminPassword", "");
    setValue("adminRole", "JUNIOR_ADMIN");
    setValue("permissions", []);
    setFormModal(true);
  };

  const closeFormModal = () => {
    setFormModal(false);
    setEditingBranch(null);
    setLocation(null);
    reset({
      company: hasRole(ROLES.SUPER_ADMIN) ? "" : currentCompanyId || "",
    });
  };

  const handleLocationChange = (coords: { lat: number; lng: number }) => {
    setLocation(coords);
    setValue("latitude", coords.lat, {
      shouldDirty: true,
      shouldValidate: true,
    });
    setValue("longitude", coords.lng, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const handleAddressChange = (address: string) => {
    setValue("address", address, { shouldDirty: true });
  };

  const onSubmit = async (data: BranchForm) => {
    try {
      const payload = {
        ...data,
        name: data.name.trim(),
        code: data.code.trim(),
        company: hasRole(ROLES.SUPER_ADMIN)
          ? data.company
          : currentCompanyId || data.company,
        email: data.email?.trim() || undefined,
        phone: data.phone?.trim() || undefined,
        address: data.address?.trim() || undefined,
        latitude: Number(data.latitude),
        longitude: Number(data.longitude),
        radius: Number(data.radius),
        adminName: data.adminName?.trim() || undefined,
        adminPassword: data.adminPassword?.trim() || undefined,
        adminRole: data.adminRole,
        permissions: data.permissions,
      };

      if (!payload.company) {
        toast.error("Company is required");
        return;
      }

      if (!editingBranch && !payload.email) {
        toast.error("Branch Admin/HR Email is required");
        return;
      }
      if (!editingBranch && !payload.adminPassword) {
        toast.error("Admin/HR password is required");
        return;
      }
      if (
        !editingBranch &&
        payload.adminRole === "HR" &&
        (!payload.permissions || payload.permissions.length === 0)
      ) {
        toast.error("Please select at least one permission for HR");
        return;
      }

      if (editingBranch) {
        await api.put(
          `${API_ROUTES.BRANCHES.BASE}/${editingBranch._id}`,
          payload,
        );
        toast.success("Branch updated successfully");
      } else {
        await api.post(API_ROUTES.BRANCHES.BASE, payload);
        toast.success("Branch created successfully");
      }
      closeFormModal();
      fetchBranches();
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      toast.error(err.response?.data?.message || "Failed to save branch");
    }
  };

  useEffect(() => {
    if (!formModal || !user || editingBranch) return;

    if (hasRole(ROLES.SUPER_ADMIN)) {
      setValue("company", "");
    } else {
      setValue("company", currentCompanyId || "");
    }
  }, [
    formModal,
    user?._id,
    user?.company,
    editingBranch,
    hasRole,
    setValue,
    currentCompanyId,
  ]);

  const handleDelete = async () => {
    if (!deleteModal.branch) return;
    try {
      await api.delete(`${API_ROUTES.BRANCHES.BASE}/${deleteModal.branch._id}`);
      toast.success("Branch deleted successfully");
      setDeleteModal({ open: false, branch: null });
      fetchBranches();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to delete branch");
    }
  };

  const filteredBranches = branches.filter(
    (branch) =>
      branch.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      branch.code.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const columns = [
    {
      key: "branch",
      header: "Branch",
      render: (branch: Branch) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-orange-500/20 flex items-center justify-center text-orange-500">
            <GitBranch className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="font-bold text-slate-900 dark:text-slate-100">
                {branch.name}
              </p>
              {branch.isHeadOffice && (
                <Badge variant="primary" size="sm">
                  HQ
                </Badge>
              )}
            </div>
            <p className="text-xs text-slate-500">{branch.code}</p>
          </div>
        </div>
      ),
    },
    {
      key: "company",
      header: "Company",
      render: (branch: Branch) => (
        <div className="flex items-center gap-2">
          <Building2 className="w-4 h-4 text-slate-500" />
          <span className="text-slate-900 dark:text-slate-100 text-sm font-medium">
            {typeof branch.company === "object" ? branch.company.name : "-"}
          </span>
        </div>
      ),
    },
    {
      key: "contact",
      header: "Contact",
      render: (branch: Branch) => (
        <div>
          <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {branch.email || "-"}
          </p>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs text-slate-500">
              {branch.phone || "-"}
            </span>
            <Badge
              variant={branch.adminRole === "HR" ? "primary" : "info"}
              size="sm"
            >
              {branch.adminRole === "HR" ? "HR" : "Branch Admin"}
            </Badge>
          </div>
        </div>
      ),
    },
    {
      key: "address",
      header: "Address",
      render: (branch: Branch) => (
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-slate-500" />
          <p className="text-sm text-slate-500 truncate max-w-xs">
            {branch.address || "-"}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (branch: Branch) => (
        <Badge variant={branch.isActive ? "success" : "danger"} size="sm">
          {branch.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (branch: Branch) =>
        hasRole(ROLES.SUPER_ADMIN, ROLES.ADMIN) ? (
          <div className="flex items-center gap-2">
            <button
              onClick={(e) => {
                e.stopPropagation();
                openEditModal(branch);
              }}
              className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-primary transition-colors"
              title="Edit"
            >
              <Edit className="w-4 h-4" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setDeleteModal({ open: true, branch });
              }}
              className="p-2 rounded-lg hover:bg-danger/10 text-slate-500 hover:text-danger transition-colors"
              title="Delete"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="animate-fadeIn">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Branches
          </h1>
          <p className="text-slate-500 mt-1 text-sm">
            Manage organization branches
          </p>
        </div>
        {hasRole(ROLES.SUPER_ADMIN, ROLES.ADMIN) && (
          <Button
            onClick={() => setFormModal(true)}
            leftIcon={<Plus className="w-4 h-4" />}
            className="animate-fadeIn"
            style={{ animationDelay: "100ms" }}
          >
            Add Branch
          </Button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <Card
          variant="stat"
          padding="sm"
          className="animate-fadeIn"
          style={{ animationDelay: "150ms" }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-orange-500/20 flex items-center justify-center text-orange-500">
              <GitBranch className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                {branches.length}
              </p>
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                Total Branches
              </p>
            </div>
          </div>
        </Card>
        <Card
          variant="stat"
          padding="sm"
          className="animate-fadeIn"
          style={{ animationDelay: "200ms" }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center text-green-500">
              <GitBranch className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                {branches.filter((b) => b.isActive).length}
              </p>
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                Active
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
            <div className="w-10 h-10 rounded-lg bg-violet-500/20 flex items-center justify-center text-violet-500">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                {branches.filter((b) => b.isHeadOffice).length}
              </p>
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                Head Offices
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Search */}
      <Card className="animate-fadeIn" style={{ animationDelay: "300ms" }}>
        <Input
          placeholder="Search branches..."
          leftIcon={<Search className="w-5 h-5" />}
          value={searchQuery}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
            setSearchQuery(e.target.value)
          }
        />
      </Card>

      {/* Table */}
      <div className="animate-fadeIn" style={{ animationDelay: "350ms" }}>
        <Table
          data={filteredBranches}
          columns={columns}
          isLoading={isLoading}
          emptyMessage="No branches found"
        />
      </div>

      {/* Form Modal */}
      <Modal
        isOpen={formModal}
        onClose={closeFormModal}
        title={editingBranch ? "Edit Branch" : "Add Branch"}
        size="md"
      >
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-4"
          autoComplete="off"
        >
          <Input
            label="Branch Name"
            placeholder="Enter branch name"
            error={errors.name?.message}
            {...register("name")}
          />
          <Input
            label="Branch Code"
            placeholder="Enter branch code"
            error={errors.code?.message}
            {...register("code")}
          />
          {hasRole(ROLES.SUPER_ADMIN) ? (
            <Select
              label="Company"
              options={companies}
              placeholder="Select company"
              error={errors.company?.message}
              {...register("company")}
            />
          ) : (
            <>
              <Input
                label="Company"
                value={currentCompanyName || "Your Company"}
                readOnly
              />
              <input type="hidden" {...register("company")} />
            </>
          )}
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Email"
              type="email"
              placeholder="branch@example.com"
              error={errors.email?.message}
              autoComplete="new-password"
              {...register("email")}
            />
            <Input
              label="Phone"
              placeholder="+91 XXXXXXXXXX"
              error={errors.phone?.message}
              {...register("phone")}
            />
          </div>

          {/* Branch Admin/HR Credentials */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-4">
              {watch("adminRole") === "HR"
                ? "HR Credentials"
                : "Branch Admin Credentials"}
            </h3>

            {!editingBranch && (
              <div className="mb-4">
                <Select
                  label="Role"
                  options={[
                    { value: "JUNIOR_ADMIN", label: "Branch Admin" },
                    { value: "HR", label: "HR" },
                  ]}
                  {...register("adminRole")}
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <Input
                label={watch("adminRole") === "HR" ? "HR Name" : "Admin Name"}
                placeholder="Name"
                error={errors.adminName?.message}
                {...register("adminName")}
              />
              <Input
                label={
                  watch("adminRole") === "HR" ? "HR Password" : "Admin Password"
                }
                type={showPassword ? "text" : "password"}
                placeholder="Default: Password"
                error={errors.adminPassword?.message}
                autoComplete="new-password"
                rightIcon={
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-slate-400 hover:text-slate-600 focus:outline-none flex items-center justify-center p-1"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                }
                {...register("adminPassword")}
              />
            </div>

            {!editingBranch && watch("adminRole") === "HR" && (
              <div className="mt-4 border border-slate-200 dark:border-slate-700 rounded-lg p-4">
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
                        checked={(watch("permissions") || []).includes(
                          permission.value,
                        )}
                        className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                        {...register("permissions")}
                      />
                      {permission.label}
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          <LocationPicker
            addressValue={watch("address") || ""}
            value={location}
            radius={currentRadius}
            onChange={handleLocationChange}
            onAddressChange={handleAddressChange}
            label="Live Location"
            helperText="Live location will auto-fill the address."
          />
          <div className="grid grid-cols-3 gap-4 pb-2 mt-2">
            <Input
              label="Latitude"
              type="number"
              step="any"
              placeholder="Latitude"
              error={errors.latitude?.message}
              {...register("latitude", {
                valueAsNumber: true,
                onChange: (e) => {
                  setLocation((prev) => ({
                    lat: parseFloat(e.target.value) || 0,
                    lng: prev?.lng || 0,
                  }));
                },
              })}
            />
            <Input
              label="Longitude"
              type="number"
              step="any"
              placeholder="Longitude"
              error={errors.longitude?.message}
              {...register("longitude", {
                valueAsNumber: true,
                onChange: (e) => {
                  setLocation((prev) => ({
                    lat: prev?.lat || 0,
                    lng: parseFloat(e.target.value) || 0,
                  }));
                },
              })}
            />
            <Input
              label="Radius (meters)"
              type="number"
              placeholder="Radius"
              error={errors.radius?.message}
              {...register("radius", { valueAsNumber: true })}
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="isHeadOffice"
              className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-primary"
              {...register("isHeadOffice")}
            />
            <label
              htmlFor="isHeadOffice"
              className="text-sm text-slate-500 dark:text-slate-400"
            >
              This is the head office
            </label>
          </div>
          <div className="flex items-center justify-end gap-3 pt-4">
            <Button type="button" variant="ghost" onClick={closeFormModal}>
              Cancel
            </Button>
            <Button type="submit">{editingBranch ? "Update" : "Create"}</Button>
          </div>
        </form>
      </Modal>

      {/* Delete Modal */}
      <Modal
        isOpen={deleteModal.open}
        onClose={() => setDeleteModal({ open: false, branch: null })}
        title="Delete Branch"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-slate-500">
            Are you sure you want to delete{" "}
            <span className="font-bold text-slate-900 dark:text-slate-100">
              {deleteModal.branch?.name}
            </span>
            ? This action cannot be undone.
          </p>
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="ghost"
              onClick={() => setDeleteModal({ open: false, branch: null })}
            >
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete}>
              Delete
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default BranchList;
