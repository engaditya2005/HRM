import { useCallback, useEffect, useState } from 'react';
import { Plus, Edit, Trash2, Search, ShieldCheck, Eye, EyeOff, LayoutGrid } from 'lucide-react';
import toast from 'react-hot-toast';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, Card, Input, Badge, Table, Modal, Select } from '../../components/ui';
import { getRefId, type User, type Department, type NullableEntityRef } from '../../types';
import { useApiClient } from '../../hooks/useApiClient';
import { useAuthStore } from '../../store/authStore';
import { getErrorMessage } from '../../utils/errorMessage';

const ADMIN_PERMISSION_OPTIONS = [
    { value: 'EMPLOYEE_VIEW', label: 'Employee View' },
    { value: 'EMPLOYEE_CREATE', label: 'Employee Create' },
    { value: 'EMPLOYEE_UPDATE', label: 'Employee Update' },
    { value: 'ATTENDANCE_VIEW', label: 'Attendance View' },
    { value: 'ATTENDANCE_MARK', label: 'Attendance Mark' },
    { value: 'LEAVE_VIEW', label: 'Leave View' },
    { value: 'LEAVE_APPROVE', label: 'Leave Approve' },
    { value: 'PAYROLL_VIEW', label: 'Payroll View' },
    { value: 'REPORTS_VIEW', label: 'Reports View' },
] as const;

const adminAccountSchema = z.object({
    name: z.string().min(2, 'Name must be at least 2 characters'),
    email: z.string().email('Invalid email address'),
    phone: z.string().min(7, 'Phone must be at least 7 characters'),
    password: z
        .union([z.string().min(6, 'Password must be at least 6 characters'), z.literal('')])
        .optional(),
    role: z.enum(['JUNIOR_ADMIN', 'HR', 'MANAGER']),
    permissions: z.array(z.string()).optional(),
    allDepartmentsAccess: z.boolean(),
    accessibleDepartments: z.array(z.string()).optional(),
});

type AdminAccountForm = z.infer<typeof adminAccountSchema>;
type AdminAccountRole = AdminAccountForm['role'];

type AdminEditableUser = User & {
    allDepartmentsAccess?: boolean;
    accessibleDepartments?: Array<NullableEntityRef<{ _id: string }>>;
};

const isAdminAccountRole = (role: User['role']): role is AdminAccountRole =>
    role === 'JUNIOR_ADMIN' || role === 'HR' || role === 'MANAGER';

const AdminAccountList = () => {
    const api = useApiClient();
    const { user: currentUser } = useAuthStore();
    const [users, setUsers] = useState<User[]>([]);
    const [departments, setDepartments] = useState<Department[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [formModal, setFormModal] = useState(false);
    const [editingUser, setEditingUser] = useState<User | null>(null);
    const [showPassword, setShowPassword] = useState(false);
    const [deleteModal, setDeleteModal] = useState<{ open: boolean; user: User | null }>({
        open: false,
        user: null,
    });

    const {
        register,
        handleSubmit,
        watch,
        formState: { errors },
        reset,
        setValue,
    } = useForm<AdminAccountForm>({
        resolver: zodResolver(adminAccountSchema),
        defaultValues: {
            role: 'JUNIOR_ADMIN',
            allDepartmentsAccess: true,
            accessibleDepartments: [],
            permissions: [],
        },
    });

    const allDepts = watch('allDepartmentsAccess');
    const selectedDepts = watch('accessibleDepartments') || [];
    const selectedPermissions = watch('permissions') || [];

    const fetchAdminUsers = useCallback(async () => {
        setIsLoading(true);
        try {
            // Fetch users with admin-like roles for the current company/branch
            const response = await api.get('/users?role=JUNIOR_ADMIN,HR,MANAGER&limit=10000');
            const data = response.data.data;

            if (Array.isArray(data)) {
                setUsers(data);
            } else if (data && Array.isArray(data.users)) {
                setUsers(data.users);
            } else {
                setUsers([]);
            }
        } catch (error) {
            console.error('Fetch users error:', error);
            setUsers([]);
        } finally {
            setIsLoading(false);
        }
    }, [api]);

    const fetchDepartments = useCallback(async () => {
        try {
            const response = await api.get('/departments/dropdown');
            setDepartments(response.data.data || []);
        } catch {
            setDepartments([]);
        }
    }, [api]);

    useEffect(() => {
        fetchAdminUsers();
        fetchDepartments();
    }, [fetchAdminUsers, fetchDepartments]);

    const onSubmit: SubmitHandler<AdminAccountForm> = async (data) => {
        try {
            if (!editingUser && !data.password) {
                toast.error('Password is required');
                return;
            }

            const payload = {
                ...data,
                company: getRefId(currentUser?.company),
                branch: getRefId(currentUser?.branch),
            };

            if (editingUser) {
                await api.put(`/users/${editingUser._id}`, payload);
                toast.success('Admin account updated');
            } else {
                // Use the staff creation endpoint or generic user endpoint
                await api.post('/branch-admin/create-staff', payload);
                toast.success('Admin account created');
            }

            setFormModal(false);
            reset();
            fetchAdminUsers();
        } catch (error: unknown) {
            toast.error(getErrorMessage(error, 'Action failed'));
        }
    };

    const openEditModal = (u: AdminEditableUser) => {
        setEditingUser(u);
        setValue('name', u.name);
        setValue('email', u.email);
        setValue('phone', u.phone || '');
        setValue('role', isAdminAccountRole(u.role) ? u.role : 'JUNIOR_ADMIN');
        setValue('permissions', u.permissions || []);
        setValue('allDepartmentsAccess', u.allDepartmentsAccess ?? true);
        const accessibleDepartmentIds = (u.accessibleDepartments || [])
            .map((d) => getRefId(d))
            .filter((id): id is string => Boolean(id));
        setValue('accessibleDepartments', accessibleDepartmentIds);
        setFormModal(true);
    };

    const handleDelete = async () => {
        if (!deleteModal.user) return;
        try {
            await api.delete(`/users/${deleteModal.user._id}`);
            toast.success('Account deleted');
            setDeleteModal({ open: false, user: null });
            fetchAdminUsers();
        } catch {
            toast.error('Delete failed');
        }
    };

    const columns = [
        {
            key: 'user',
            header: 'Administrator',
            render: (u: User) => (
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 font-bold">
                        {u.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                        <p className="font-bold text-slate-900 dark:text-slate-100">{u.name}</p>
                        <p className="text-xs text-slate-500 font-medium">{u.email}</p>
                    </div>
                </div>
            ),
        },
        {
            key: 'role',
            header: 'Type',
            render: (u: User) => (
                <Badge variant="info" size="sm">
                    {u.role.replace('_', ' ')}
                </Badge>
            ),
        },
        {
            key: 'access',
            header: 'Department Access',
            render: (u: AdminEditableUser) => (
                <span className="text-sm font-medium">
                    {u.allDepartmentsAccess ? (
                        <Badge variant="success">All Departments</Badge>
                    ) : (
                        <span className="text-slate-600 dark:text-slate-400">
                            {(u.accessibleDepartments?.length || 0)} Selected
                        </span>
                    )}
                </span>
            ),
        },
        {
            key: 'actions',
            header: 'Actions',
            render: (u: User) => (
                <div className="flex items-center gap-2">
                    <button onClick={() => openEditModal(u)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500 hover:text-primary transition-colors">
                        <Edit className="w-4 h-4" />
                    </button>
                    <button onClick={() => setDeleteModal({ open: true, user: u })} className="p-2 hover:bg-danger/10 rounded-lg text-danger transition-colors">
                        <Trash2 className="w-4 h-4" />
                    </button>
                </div>
            ),
        },
    ];

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="animate-fadeIn">
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Administrator Accounts</h1>
                    <p className="text-slate-500 mt-1 text-sm">Manage sub-accounts and department-level access</p>
                </div>
                <Button onClick={() => { setEditingUser(null); reset(); setFormModal(true); }} leftIcon={<Plus className="w-4 h-4" />}>
                    Add Admin Account
                </Button>
            </div>

            <Card className="animate-fadeIn">
                <Input
                    placeholder="Search administrators..."
                    leftIcon={<Search className="w-5 h-5" />}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
            </Card>

            <div className="animate-fadeIn">
                <Table data={users.filter(u => u.name.toLowerCase().includes(searchQuery.toLowerCase()))} columns={columns} isLoading={isLoading} emptyMessage="No admin accounts found" />
            </div>

            <Modal
                isOpen={formModal}
                onClose={() => setFormModal(false)}
                title={editingUser ? 'Edit Admin Account' : 'Add Admin Account'}
                size="lg"
            >
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-4">
                            <Input label="Username / Full Name" error={errors.name?.message} {...register('name')} />
                            <Input label="Email Address" type="email" error={errors.email?.message} {...register('email')} />
                            <Input label="Phone Number" error={errors.phone?.message} {...register('phone')} />
                            <Input
                                label={editingUser ? 'Password (Leave blank to keep current)' : 'Password'}
                                type={showPassword ? 'text' : 'password'}
                                error={errors.password?.message}
                                rightIcon={(
                                    <button type="button" onClick={() => setShowPassword(!showPassword)}>
                                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                )}
                                {...register('password')}
                            />
                            <Select
                                label="Select Role"
                                options={[
                                    { value: 'JUNIOR_ADMIN', label: 'Junior Admin' },
                                    { value: 'HR', label: 'HR Executive' },
                                    { value: 'MANAGER', label: 'Department Manager' },
                                ]}
                                error={errors.role?.message}
                                {...register('role')}
                            />
                        </div>

                        <div className="space-y-4">
                            <div className="p-4 border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50/50 dark:bg-slate-800/50">
                                <p className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-3">
                                    <ShieldCheck className="w-4 h-4 text-primary" /> Module Permissions
                                </p>
                                <div className="grid grid-cols-1 gap-2 max-h-[150px] overflow-y-auto pr-2 custom-scrollbar">
                                    {ADMIN_PERMISSION_OPTIONS.map((perm) => (
                                        <label key={perm.value} className="flex items-center gap-2 text-sm cursor-pointer hover:text-primary transition-colors">
                                            <input
                                                type="checkbox"
                                                value={perm.value}
                                                checked={selectedPermissions.includes(perm.value)}
                                                className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                                                {...register('permissions')}
                                            />
                                            {perm.label}
                                        </label>
                                    ))}
                                </div>
                            </div>

                            <div className="p-4 border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50/50 dark:bg-slate-800/50">
                                <p className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-3">
                                    <LayoutGrid className="w-4 h-4 text-primary" /> Department Access
                                </p>
                                <div className="space-y-3">
                                    <label className="flex items-center gap-3 p-2 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition-colors">
                                        <input
                                            type="checkbox"
                                            checked={allDepts}
                                            onChange={(e) => {
                                                setValue('allDepartmentsAccess', e.target.checked);
                                                if (e.target.checked) setValue('accessibleDepartments', []);
                                            }}
                                            className="h-5 w-5 rounded border-slate-300 text-primary focus:ring-primary"
                                        />
                                        <span className="font-bold text-sm">All Departments Access</span>
                                    </label>

                                    <div className={`space-y-2 max-h-[150px] overflow-y-auto pr-2 custom-scrollbar ${allDepts ? 'opacity-50 pointer-events-none' : ''}`}>
                                        {departments.map((dept) => (
                                            <label key={dept._id} className="flex items-center gap-2 text-sm pl-2 cursor-pointer hover:text-primary transition-colors">
                                                <input
                                                    type="checkbox"
                                                    value={dept._id}
                                                    checked={selectedDepts.includes(dept._id)}
                                                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                                                    {...register('accessibleDepartments')}
                                                />
                                                {dept.name}
                                            </label>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-700">
                        <Button type="button" variant="ghost" onClick={() => setFormModal(false)}>Cancel</Button>
                        <Button type="submit">save admin Account</Button>
                    </div>
                </form>
            </Modal>

            <Modal
                isOpen={deleteModal.open}
                onClose={() => setDeleteModal({ open: false, user: null })}
                title="Delete Account"
                size="sm"
            >
                <div className="space-y-4">
                    <p className="text-slate-600 dark:text-slate-400">Are you sure you want to delete this administrator account? This action cannot be undone.</p>
                    <div className="flex justify-end gap-3">
                        <Button variant="ghost" onClick={() => setDeleteModal({ open: false, user: null })}>Cancel</Button>
                        <Button variant="danger" onClick={handleDelete}>Delete Account</Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
};

export default AdminAccountList;
