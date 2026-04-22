import { useCallback, useEffect, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type SubmitHandler } from "react-hook-form";
import { z } from "zod";
import toast from "react-hot-toast";
import {
  Plus,
  Pencil,
  Trash2,
  ShieldCheck,
  Search,
  Eye,
  EyeOff,
  Tag,
} from "lucide-react";
import { Button, Card, Input, Badge, Table, Modal, Select } from "../../components/ui";
import { useApiClient } from "../../hooks/useApiClient";
import { API_ROUTES } from "../../constants/routes";
import { useAuthStore } from "../../store/authStore";

const ROLE_PERMISSION_OPTIONS = [
  { value: "EMPLOYEE_VIEW", label: "Employee View" },
  { value: "EMPLOYEE_CREATE", label: "Employee Create" },
  { value: "EMPLOYEE_UPDATE", label: "Employee Update" },
  { value: "EMPLOYEE_DELETE", label: "Employee Delete" },
  { value: "ATTENDANCE_VIEW", label: "Attendance View" },
  { value: "ATTENDANCE_MARK", label: "Attendance Mark" },
  { value: "LEAVE_VIEW", label: "Leave View" },
  { value: "LEAVE_APPROVE", label: "Leave Approve" },
  { value: "PAYROLL_VIEW", label: "Payroll View" },
  { value: "REPORTS_VIEW", label: "Reports View" },
  { value: "SHIFT_MANAGE", label: "Shift Manage" },
  { value: "ROSTER_MANAGE", label: "Roster Manage" },
  { value: "USER_MANAGE", label: "User Manage" },
  { value: "ROLE_MANAGE", label: "Role Manage" },
  { value: "DEPARTMENT_MANAGE", label: "Department Manage" },
  { value: "DESIGNATION_MANAGE", label: "Designation Manage" },
  { value: "BRANCH_MANAGE", label: "Branch Manage" },
  { value: "DASHBOARD_VIEW", label: "Dashboard View" },
] as const;

const roleSchema = z.object({
  name: z.string().min(2, "Role name must be at least 2 characters"),
  description: z.string().optional(),
  permissions: z.array(z.string()).min(1, "Select at least one permission"),
});

const accountSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  phone: z.string().optional(),
  password: z.union([z.string().min(6, "Password must be at least 6 characters"), z.literal("")]).optional(),
  adminRole: z.string().min(1, "Select a role"),
});

type RoleForm = z.infer<typeof roleSchema>;
type AccountForm = z.infer<typeof accountSchema>;

type DeptItem = { _id: string; name: string };

type AdminRoleItem = {
  _id: string;
  name: string;
  description?: string;
  permissions: string[];
  isActive: boolean;
  assignedAccounts?: number;
};

type AdminAccountItem = {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  permissions?: string[];
  isActive: boolean;
  adminRole?: { _id: string; name: string; permissions?: string[]; isActive?: boolean } | null;
};

const normalizeList = <T,>(input: unknown): T[] => {
  if (Array.isArray(input)) return input as T[];
  if (input && typeof input === "object" && Array.isArray((input as { data?: T[] }).data)) {
    return (input as { data: T[] }).data;
  }
  return [];
};

type ApiErrorShape = {
  response?: {
    data?: {
      message?: string;
    };
  };
};

const getErrorMessage = (error: unknown, fallback: string): string => {
  if (!error || typeof error !== "object") return fallback;
  const maybeError = error as ApiErrorShape;
  return maybeError.response?.data?.message || fallback;
};

const AdminAccessPanel = () => {
  const api = useApiClient();
  const { user } = useAuthStore();
  const [roles, setRoles] = useState<AdminRoleItem[]>([]);
  const [accounts, setAccounts] = useState<AdminAccountItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [editingRole, setEditingRole] = useState<AdminRoleItem | null>(null);
  const [editingAccount, setEditingAccount] = useState<AdminAccountItem | null>(null);
  const [deletingRole, setDeletingRole] = useState<AdminRoleItem | null>(null);
  const [deletingAccount, setDeletingAccount] = useState<AdminAccountItem | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Department access state
  const [departments, setDepartments] = useState<DeptItem[]>([]);
  const [allDeptAccess, setAllDeptAccess] = useState(true);
  const [selectedDepts, setSelectedDepts] = useState<string[]>([]);

  const roleDefaultValues: RoleForm = {
    name: "",
    description: "",
    permissions: [],
  };

  const accountDefaultValues: AccountForm = {
    name: "",
    email: "",
    phone: "",
    password: "",
    adminRole: "",
  };

  const roleForm = useForm<RoleForm>({
    resolver: zodResolver(roleSchema),
    defaultValues: roleDefaultValues,
  });

  const accountForm = useForm<AccountForm>({
    resolver: zodResolver(accountSchema),
    defaultValues: accountDefaultValues,
  });

  const rolePermissions = roleForm.watch("permissions") || [];
  const selectedRoleId = accountForm.watch("adminRole");

  const selectedRole = useMemo(
    () => roles.find((role) => role._id === selectedRoleId) || null,
    [roles, selectedRoleId]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [rolesRes, accountsRes, deptsRes] = await Promise.all([
        api.get(API_ROUTES.ADMIN_ACCESS.ROLES),
        api.get(API_ROUTES.ADMIN_ACCESS.ACCOUNTS),
        api.get("/departments/dropdown"),
      ]);

      setRoles(normalizeList<AdminRoleItem>(rolesRes.data?.data));
      setAccounts(normalizeList<AdminAccountItem>(accountsRes.data?.data));

      // /departments/dropdown returns a plain array directly
      const deptData = deptsRes.data?.data;
      if (Array.isArray(deptData)) {
        setDepartments(deptData);
      }
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Failed to load admin access data"));
      setRoles([]);
      setAccounts([]);
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!showAccountModal || editingAccount) return;
    if (roles.length > 0 && !accountForm.getValues("adminRole")) {
      accountForm.setValue("adminRole", roles[0]._id);
    }
  }, [showAccountModal, editingAccount, roles, accountForm]);

  const submitRole: SubmitHandler<RoleForm> = async (data) => {
    try {
      const payload = {
        ...data,
        company: typeof user?.company === "object" ? user.company?._id : user?.company,
      };

      if (editingRole) {
        await api.put(API_ROUTES.ADMIN_ACCESS.ROLE_BY_ID(editingRole._id), payload);
        toast.success("Admin role updated");
      } else {
        await api.post(API_ROUTES.ADMIN_ACCESS.ROLES, payload);
        toast.success("Admin role created");
      }

      setEditingRole(null);
      roleForm.reset(roleDefaultValues);
      loadData();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Role save failed"));
    }
  };

  const submitAccount: SubmitHandler<AccountForm> = async (data) => {
    try {
      if (!editingAccount && !data.password) {
        toast.error("Password is required");
        return;
      }

      const payload = {
        ...data,
        company: typeof user?.company === "object" ? user.company?._id : user?.company,
        allDepartmentsAccess: allDeptAccess,
        accessibleDepartments: allDeptAccess ? [] : selectedDepts,
      };

      if (editingAccount) {
        await api.put(API_ROUTES.ADMIN_ACCESS.ACCOUNT_BY_ID(editingAccount._id), payload);
        toast.success("Admin account updated");
      } else {
        await api.post(API_ROUTES.ADMIN_ACCESS.ACCOUNTS, payload);
        toast.success("Admin account created");
      }

      setShowAccountModal(false);
      setEditingAccount(null);
      accountForm.reset(accountDefaultValues);
      loadData();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Account save failed"));
    }
  };

  const openRoleEdit = (role: AdminRoleItem) => {
    setEditingRole(role);
    roleForm.reset({
      name: role.name,
      description: role.description || "",
      permissions: role.permissions || [],
    });
  };

  const openAccountEdit = (account: AdminAccountItem) => {
    setEditingAccount(account);
    accountForm.reset({
      name: account.name,
      email: account.email,
      phone: account.phone || "",
      password: "",
      adminRole: account.adminRole?._id || "",
    });
    // Restore department access
    const accUser = account as any;
    const hasAllAccess = accUser.allDepartmentsAccess !== false;
    setAllDeptAccess(hasAllAccess);
    setSelectedDepts(
      Array.isArray(accUser.accessibleDepartments)
        ? accUser.accessibleDepartments.map((d: any) =>
            typeof d === "string" ? d : d?._id || d?.toString()
          )
        : []
    );
    setShowAccountModal(true);
  };

  const confirmDeleteRole = async () => {
    if (!deletingRole) return;
    try {
      await api.delete(API_ROUTES.ADMIN_ACCESS.ROLE_BY_ID(deletingRole._id));
      toast.success("Admin role deactivated");
      setDeletingRole(null);
      loadData();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Role delete failed"));
    }
  };

  const confirmDeleteAccount = async () => {
    if (!deletingAccount) return;
    try {
      await api.delete(API_ROUTES.ADMIN_ACCESS.ACCOUNT_BY_ID(deletingAccount._id));
      toast.success("Admin account deleted");
      setDeletingAccount(null);
      loadData();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Account delete failed"));
    }
  };

  const filteredRoles = roles.filter((role) =>
    role.name.toLowerCase().includes(search.toLowerCase())
  );

  const filteredAccounts = accounts.filter((account) =>
    [account.name, account.email, account.adminRole?.name || account.role]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-linear-to-br from-teal-400 to-emerald-500 flex items-center justify-center text-white shadow-md">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Admin Access</h2>
            <p className="text-sm text-slate-500">Create role templates, then assign them to admin accounts.</p>
          </div>
        </div>

        <Card className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">One role, many permissions</p>
            <p className="text-xs text-slate-500">Role names can be custom like Manager, HOD, or Assistant.</p>
          </div>
          <div className="w-full md:w-80">
            <Input
              placeholder="Search roles or accounts..."
              leftIcon={<Search className="w-4 h-4" />}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Card className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Admin Roles</h3>
              <p className="text-sm text-slate-500">Build permission presets for accounts.</p>
            </div>
          </div>

          <form onSubmit={roleForm.handleSubmit(submitRole)} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input label="Role Name" placeholder="HOD" {...roleForm.register("name")} />
              <Input label="Description" placeholder="Finance access only" {...roleForm.register("description")} />
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 p-4 bg-slate-50/60 dark:bg-slate-800/40">
              <div className="flex items-center gap-2 mb-3">
                <Tag className="w-4 h-4 text-primary" />
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Permissions</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
                {ROLE_PERMISSION_OPTIONS.map((permission) => (
                  <label key={permission.value} className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      value={permission.value}
                      checked={rolePermissions.includes(permission.value)}
                      className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                      {...roleForm.register("permissions")}
                    />
                    {permission.label}
                  </label>
                ))}
              </div>
              {roleForm.formState.errors.permissions?.message && (
                <p className="mt-2 text-xs text-danger">{roleForm.formState.errors.permissions.message}</p>
              )}
            </div>

            <div className="flex justify-end gap-3">
              {editingRole && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setEditingRole(null);
                    roleForm.reset(roleDefaultValues);
                  }}
                >
                  Cancel Edit
                </Button>
              )}
              <Button type="submit" leftIcon={<Plus className="w-4 h-4" />}>
                {editingRole ? "Update Role" : "Save Role"}
              </Button>
            </div>
          </form>

          <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
            <Table
              isLoading={loading}
              data={filteredRoles}
              emptyMessage="No admin roles found"
              columns={[
                {
                  key: "name",
                  header: "Role",
                  render: (role: AdminRoleItem) => (
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{role.name}</p>
                      <p className="text-xs text-slate-500">{role.description || "No description"}</p>
                    </div>
                  ),
                },
                {
                  key: "permissions",
                  header: "Permissions",
                  render: (role: AdminRoleItem) => (
                    <Badge variant="info">{role.permissions?.length || 0} permissions</Badge>
                  ),
                },
                {
                  key: "status",
                  header: "Status",
                  render: (role: AdminRoleItem) => (
                    <Badge variant={role.isActive ? "success" : "warning"}>
                      {role.isActive ? "Active" : "Inactive"}
                    </Badge>
                  ),
                },
                {
                  key: "actions",
                  header: "Actions",
                  render: (role: AdminRoleItem) => (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openRoleEdit(role)}
                        className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Pencil className="w-4 h-4 text-slate-500" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingRole(role)}
                        className="p-2 rounded-lg hover:bg-red-50 text-red-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ),
                },
              ]}
            />
          </div>
        </Card>

        <Card className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Admin Accounts</h3>
              <p className="text-sm text-slate-500">Create accounts and attach a role template.</p>
            </div>
            <Button
              onClick={() => {
                setEditingAccount(null);
                accountForm.reset(accountDefaultValues);
                setShowAccountModal(true);
              }}
              leftIcon={<Plus className="w-4 h-4" />}
              disabled={roles.length === 0}
            >
              Add Admin Account
            </Button>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-700">
            <Table
              isLoading={loading}
              data={filteredAccounts}
              emptyMessage={roles.length === 0 ? "Create a role first" : "No admin accounts found"}
              columns={[
                {
                  key: "account",
                  header: "Account",
                  render: (account: AdminAccountItem) => (
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-slate-600">
                        {account.name?.charAt(0)?.toUpperCase()}
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-slate-100">{account.name}</p>
                        <p className="text-xs text-slate-500">{account.email}</p>
                      </div>
                    </div>
                  ),
                },
                {
                  key: "role",
                  header: "Role",
                  render: (account: AdminAccountItem) => (
                    <Badge variant="primary">{account.adminRole?.name || account.role}</Badge>
                  ),
                },
                {
                  key: "permissions",
                  header: "Access",
                  render: (account: AdminAccountItem) => (
                    <span className="text-sm text-slate-600 dark:text-slate-400">
                      {(account.permissions?.length || account.adminRole?.permissions?.length || 0) + " permissions"}
                    </span>
                  ),
                },
                {
                  key: "status",
                  header: "Status",
                  render: (account: AdminAccountItem) => (
                    <Badge variant={account.isActive ? "success" : "warning"}>
                      {account.isActive ? "Active" : "Inactive"}
                    </Badge>
                  ),
                },
                {
                  key: "actions",
                  header: "Actions",
                  render: (account: AdminAccountItem) => (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openAccountEdit(account)}
                        className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Pencil className="w-4 h-4 text-slate-500" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingAccount(account)}
                        className="p-2 rounded-lg hover:bg-red-50 text-red-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ),
                },
              ]}
            />
          </div>
        </Card>
      </div>

      <Modal
        isOpen={showAccountModal}
        onClose={() => {
          setShowAccountModal(false);
          setEditingAccount(null);
          accountForm.reset(accountDefaultValues);
          setAllDeptAccess(true);
          setSelectedDepts([]);
        }}
        title={editingAccount ? "Edit Admin Account" : "Add Admin Account"}
        size="lg"
      >
        <form onSubmit={accountForm.handleSubmit(submitAccount)} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Name" {...accountForm.register("name")} />
            <Input label="Email" type="email" {...accountForm.register("email")} />
            <Input label="Phone" {...accountForm.register("phone")} />
            <Input
              label={editingAccount ? "Password (leave blank to keep current)" : "Password"}
              type={showPassword ? "text" : "password"}
              rightIcon={
                <button type="button" onClick={() => setShowPassword((prev) => !prev)}>
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
              {...accountForm.register("password")}
            />
          </div>

          <Select
            label="Role Template"
            options={roles.map((role) => ({ value: role._id, label: role.name }))}
            {...accountForm.register("adminRole")}
          />

          {/* Department Access */}
          {departments.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 p-4 bg-slate-50/60 dark:bg-slate-800/40 space-y-3">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Department Access</p>
              {/* All Departments Toggle */}
              <label className="flex items-center gap-3 cursor-pointer">
                <button
                  type="button"
                  role="switch"
                  aria-checked={allDeptAccess}
                  onClick={() => {
                    setAllDeptAccess((prev) => !prev);
                    setSelectedDepts([]);
                  }}
                  className={`relative w-11 h-6 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                    allDeptAccess ? "bg-teal-500" : "bg-slate-300 dark:bg-slate-600"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-300 ${
                      allDeptAccess ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  All Departments
                </span>
              </label>

              {/* Specific Department Selection */}
              {!allDeptAccess && (
                <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1 pt-1">
                  {departments.map((dept) => (
                    <label key={dept._id} className="flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedDepts.includes(dept._id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedDepts((prev) => [...prev, dept._id]);
                          } else {
                            setSelectedDepts((prev) => prev.filter((id) => id !== dept._id));
                          }
                        }}
                        className="h-4 w-4 rounded border-slate-300 text-teal-500 focus:ring-teal-500"
                      />
                      <span className="text-slate-700 dark:text-slate-300">{dept.name}</span>
                    </label>
                  ))}
                </div>
              )}
              {!allDeptAccess && selectedDepts.length === 0 && (
                <p className="text-xs text-amber-600 dark:text-amber-400">⚠ Please select at least one department</p>
              )}
            </div>
          )}

          {selectedRole && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 p-4">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">{selectedRole.name}</p>
              <p className="text-xs text-slate-500 mb-3">{selectedRole.description || "No description"}</p>
              <div className="flex flex-wrap gap-2">
                {(selectedRole.permissions || []).slice(0, 8).map((permission) => (
                  <Badge key={permission} variant="info" size="sm">
                    {permission}
                  </Badge>
                ))}
                {(selectedRole.permissions || []).length > 8 && (
                  <Badge variant="default" size="sm">
                    +{selectedRole.permissions.length - 8} more
                  </Badge>
                )}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-700">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setShowAccountModal(false);
                setEditingAccount(null);
                accountForm.reset(accountDefaultValues);
              }}
            >
              Cancel
            </Button>
            <Button type="submit">{editingAccount ? "Update Account" : "Create Account"}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={!!deletingRole}
        onClose={() => setDeletingRole(null)}
        title="Deactivate Role"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Deactivating "{deletingRole?.name}" will hide it from the create account dropdown.
          </p>
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setDeletingRole(null)}>Cancel</Button>
            <Button variant="danger" onClick={confirmDeleteRole}>Deactivate</Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={!!deletingAccount}
        onClose={() => setDeletingAccount(null)}
        title="Delete Admin Account"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            This will soft delete "{deletingAccount?.name}" and revoke access.
          </p>
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setDeletingAccount(null)}>Cancel</Button>
            <Button variant="danger" onClick={confirmDeleteAccount}>Delete</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default AdminAccessPanel;
