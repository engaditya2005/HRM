import { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  CheckCircle,
  XCircle,
  RefreshCw,
  Tag,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, Card, Badge, Table, Modal, Input, Select } from '../../components/ui';
import type { LeaveType } from '../../types';
import { useApiClient } from '../../hooks/useApiClient';
import { useAuthStore } from '../../store/authStore';
import { getErrorMessage } from '../../utils/errorMessage';

const leaveTypeSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  code: z.string().min(1, 'Code is required').max(10, 'Code max 10 chars'),
  totalLeaves: z.number({ message: 'Must be a valid number' }).min(0, 'Must be 0 or more'),
  description: z.string().optional(),
  isAllBranches: z.boolean(),
  status: z.enum(['Active', 'Inactive']),
  monthlyAccrual: z.number().min(0, 'Must be 0 or more'),
  monthlyCap: z.number().nullable().optional(),
  sandwichRule: z.boolean(),
  allowNegativeBalance: z.boolean(),
  carryForward: z.boolean(),
  maxCarryForward: z.number().nullable().optional(),
  isPaid: z.boolean(),
  isProRata: z.boolean(),
  allowDuringProbation: z.boolean(),
  minDaysPerRequest: z.number({ message: 'Must be a valid number' }).min(1, 'Must be at least 1 day'),
  waitingPeriodMonths: z.number({ message: 'Must be a valid number' }).min(0, 'Must be 0 or more'),
  isCompOff: z.boolean().optional(),
  compOffExpiryDays: z.number().optional().nullable(),
});

type LeaveTypeForm = z.infer<typeof leaveTypeSchema>;

const LeaveTypeList = () => {
  const api = useApiClient();
  const { hasRole } = useAuthStore();
  const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingType, setEditingType] = useState<LeaveType | null>(null);
  const [deleteModal, setDeleteModal] = useState<{ open: boolean; type: LeaveType | null }>({
    open: false,
    type: null,
  });
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
    setValue,
    watch,
  } = useForm<LeaveTypeForm>({
    resolver: zodResolver(leaveTypeSchema),
    defaultValues: {
      isAllBranches: true,
      status: 'Active',
      isPaid: true,
      monthlyAccrual: 0,
      sandwichRule: false,
      allowNegativeBalance: false,
      carryForward: false,
      isProRata: false,
      allowDuringProbation: true,
      minDaysPerRequest: 1,
      waitingPeriodMonths: 0,
      isCompOff: false,
    },
  });

  const codeValue = watch('code');
  const isCompOffValue = watch('isCompOff');

  useEffect(() => {
    if (isCompOffValue) {
      setValue('totalLeaves', 0);
      setValue('monthlyAccrual', 0);
      setValue('monthlyCap', null as any);
      setValue('isProRata', false);
      setValue('carryForward', false);
      setValue('sandwichRule', false);
      setValue('allowNegativeBalance', false);
    }
  }, [isCompOffValue, setValue]);

  const fetchLeaveTypes = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/leave-types?limit=10000');
      const data = res.data.data;
      setLeaveTypes(Array.isArray(data?.leaveTypes) ? data.leaveTypes : []);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Failed to fetch leave types'));
    } finally {
      setIsLoading(false);
    }
  }, [api]);

  useEffect(() => {
    fetchLeaveTypes();
  }, [fetchLeaveTypes]);

  const openCreate = () => {
    setSelectedTemplate('');
    setEditingType(null);
    reset({
      isAllBranches: true,
      status: 'Active',
      name: '',
      code: '',
      totalLeaves: 0,
      description: '',
      monthlyAccrual: 0,
      monthlyCap: null as any,
      sandwichRule: false,
      allowNegativeBalance: false,
      carryForward: false,
      maxCarryForward: null as any,
      isPaid: true,
      isProRata: false,
      allowDuringProbation: true,
      minDaysPerRequest: 1,
      waitingPeriodMonths: 0,
      isCompOff: false,
      compOffExpiryDays: 60,
    });
    setModalOpen(true);
  };

  const openEdit = (lt: LeaveType) => {
    let templateMatch = ['SL', 'CL', 'EL', 'ML', 'PL', 'LWP'].includes(lt.code) ? lt.code : '';
    if ((lt as any).isCompOff) {
      templateMatch = 'Comp-Off';
    }
    setSelectedTemplate(templateMatch);
    setEditingType(lt);
    reset({
      name: lt.name,
      code: lt.code,
      totalLeaves: lt.totalLeaves,
      description: lt.description || '',
      isAllBranches: lt.isAllBranches,
      status: lt.status,
      monthlyAccrual: lt.monthlyAccrual || 0,
      monthlyCap: lt.monthlyCap || (null as any),
      sandwichRule: lt.sandwichRule || false,
      allowNegativeBalance: lt.allowNegativeBalance || false,
      carryForward: lt.carryForward || false,
      maxCarryForward: lt.maxCarryForward || (null as any),
      isPaid: lt.isPaid ?? true,
      isProRata: lt.isProRata || false,
      allowDuringProbation: (lt as any).allowDuringProbation ?? true,
      minDaysPerRequest: (lt as any).minDaysPerRequest ?? 1,
      waitingPeriodMonths: (lt as any).waitingPeriodMonths ?? 0,
      isCompOff: (lt as any).isCompOff || false,
      compOffExpiryDays: (lt as any).compOffExpiryDays ?? 60,
    });
    setModalOpen(true);
  };

  const onSubmit = async (data: LeaveTypeForm) => {
    try {
      if (editingType) {
        await api.patch(`/leave-types/${editingType._id}`, data);
        toast.success('Leave type updated successfully!');
      } else {
        await api.post('/leave-types', data);
        toast.success('Leave type created & assigned to all employees!');
      }
      setModalOpen(false);
      fetchLeaveTypes();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Operation failed'));
    }
  };

  const handleDelete = async () => {
    if (!deleteModal.type) return;
    try {
      await api.delete(`/leave-types/${deleteModal.type._id}`);
      toast.success('Leave type deleted');
      setDeleteModal({ open: false, type: null });
      fetchLeaveTypes();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Failed to delete'));
    }
  };

  const handleAssign = async (id: string) => {
    setAssigningId(id);
    try {
      const res = await api.post(`/leave-types/${id}/assign`);
      toast.success(res.data.message || 'Assigned successfully');
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Assignment failed'));
    } finally {
      setAssigningId(null);
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Leave Type',
      render: (lt: LeaveType) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
            <Tag className="w-5 h-5 text-primary" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="font-bold text-slate-900 dark:text-slate-100">{lt.name}</p>
              {(lt as any).isCompOff && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-warning/20 text-warning uppercase">Comp-Off</span>
              )}
            </div>
            <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">{lt.code}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'totalLeaves',
      header: 'Days / Year',
      render: (lt: LeaveType) => (
        <span className="font-bold text-slate-900 dark:text-slate-100">
          {(lt as any).isCompOff 
            ? `Dynamic (Comp-Off) - Expiry: ${(lt as any).compOffExpiryDays ?? 60} days` 
            : `${lt.totalLeaves} days`}
        </span>
      ),
    },
    {
      key: 'branches',
      header: 'Applicable To',
      render: (lt: any) => {
        if (!lt.branch) {
          return <Badge variant="success">Company Employees Only</Badge>;
        }
        return (
          <Badge variant="info">
            {lt.branch.name || 'Branch Employees Only'}
          </Badge>
        );
      },
    },
    {
      key: 'description',
      header: 'Description',
      render: (lt: LeaveType) => (
        <p className="text-sm text-slate-500 truncate max-w-[200px]">
          {lt.description || '—'}
        </p>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (lt: LeaveType) => (
        <Badge variant={lt.status === 'Active' ? 'success' : 'danger'}>
          {lt.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (lt: LeaveType) => (
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => { e.stopPropagation(); openEdit(lt); }}
            className="p-2 rounded-lg hover:bg-primary/10 text-primary transition-colors"
            title="Edit"
          >
            <Edit2 className="w-4 h-4" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); handleAssign(lt._id); }}
            disabled={assigningId === lt._id}
            className="p-2 rounded-lg hover:bg-blue-500/10 text-blue-500 transition-colors disabled:opacity-50"
            title="Re-assign to all employees"
          >
            {assigningId === lt._id ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Users className="w-4 h-4" />
            )}
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); setDeleteModal({ open: true, type: lt }); }}
            className="p-2 rounded-lg hover:bg-danger/10 text-danger transition-colors"
            title="Delete"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  if (!hasRole('SUPER_ADMIN', 'ADMIN', 'BRANCH_ADMIN', 'JUNIOR_ADMIN', 'HR')) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-slate-500">You don't have access to this page.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="animate-fadeIn">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Leave Type Management
          </h1>
          <p className="text-slate-500 mt-1 text-sm">
            Create and manage leave types for your employees
          </p>
        </div>
        <Button
          onClick={openCreate}
          leftIcon={<Plus className="w-4 h-4" />}
          className="animate-fadeIn"
        >
          Create Leave Type
        </Button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card variant="stat" padding="sm" className="animate-fadeIn">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
              <Tag className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                {leaveTypes.length}
              </p>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Types</p>
            </div>
          </div>
        </Card>
        <Card variant="stat" padding="sm" className="animate-fadeIn">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-green-500" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                {leaveTypes.filter((lt) => lt.status === 'Active').length}
              </p>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Active</p>
            </div>
          </div>
        </Card>
        <Card variant="stat" padding="sm" className="animate-fadeIn">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-danger/20 flex items-center justify-center">
              <XCircle className="w-5 h-5 text-danger" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                {leaveTypes.filter((lt) => lt.status === 'Inactive').length}
              </p>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Inactive</p>
            </div>
          </div>
        </Card>
        <Card variant="stat" padding="sm" className="animate-fadeIn">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
              <Users className="w-5 h-5 text-blue-500" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                {leaveTypes.filter((lt) => lt.isAllBranches).length}
              </p>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">All-Branch</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Table */}
      <Card className="animate-fadeIn">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Leave Types
          </h3>
        </div>
        <Table
          data={leaveTypes}
          columns={columns}
          isLoading={isLoading}
          emptyMessage="No leave types created yet. Create one to get started."
        />
      </Card>

      {/* Create/Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingType ? 'Edit Leave Type' : 'Create Leave Type'}
        size="md"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {!editingType && (
            <Select
              label="Leave Template"
              options={[
                { value: '', label: '-- Custom / Enter Manually --' },
                { value: 'SL', label: 'Sick Leave (SL)' },
                { value: 'CL', label: 'Casual Leave (CL)' },
                { value: 'EL', label: 'Earned Leave (EL)' },
                { value: 'ML', label: 'Maternity Leave (ML)' },
                { value: 'PL', label: 'Paternity Leave (PL)' },
                { value: 'LWP', label: 'Leave Without Pay / LOP (LWP)' },
                { value: 'Comp-Off', label: 'Compensatory Off (Comp-Off)' },
              ]}
              value={selectedTemplate}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedTemplate(val);
                setValue('compOffExpiryDays', null, { shouldValidate: true, shouldDirty: true });
                if (val === 'SL') {
                  setValue('name', 'Sick Leave', { shouldValidate: true, shouldDirty: true });
                  setValue('code', 'SL', { shouldValidate: true, shouldDirty: true });
                  setValue('isCompOff', false, { shouldValidate: true, shouldDirty: true });
                  setValue('totalLeaves', 0, { shouldValidate: true, shouldDirty: true });
                  setValue('isPaid', true, { shouldValidate: true, shouldDirty: true });
                  setValue('allowDuringProbation', true, { shouldValidate: true, shouldDirty: true });
                  setValue('monthlyAccrual', 0, { shouldValidate: true, shouldDirty: true });
                  setValue('monthlyCap', null as any, { shouldValidate: true, shouldDirty: true });
                  setValue('minDaysPerRequest', 1, { shouldValidate: true, shouldDirty: true });
                  setValue('waitingPeriodMonths', 0, { shouldValidate: true, shouldDirty: true });
                } else if (val === 'CL') {
                  setValue('name', 'Casual Leave', { shouldValidate: true, shouldDirty: true });
                  setValue('code', 'CL', { shouldValidate: true, shouldDirty: true });
                  setValue('isCompOff', false, { shouldValidate: true, shouldDirty: true });
                  setValue('totalLeaves', 0, { shouldValidate: true, shouldDirty: true });
                  setValue('isPaid', true, { shouldValidate: true, shouldDirty: true });
                  setValue('allowDuringProbation', true, { shouldValidate: true, shouldDirty: true });
                  setValue('monthlyAccrual', 0, { shouldValidate: true, shouldDirty: true });
                  setValue('monthlyCap', null as any, { shouldValidate: true, shouldDirty: true });
                  setValue('minDaysPerRequest', 1, { shouldValidate: true, shouldDirty: true });
                  setValue('waitingPeriodMonths', 0, { shouldValidate: true, shouldDirty: true });
                } else if (val === 'EL') {
                  setValue('name', 'Earned Leave', { shouldValidate: true, shouldDirty: true });
                  setValue('code', 'EL', { shouldValidate: true, shouldDirty: true });
                  setValue('isCompOff', false, { shouldValidate: true, shouldDirty: true });
                  setValue('totalLeaves', 0, { shouldValidate: true, shouldDirty: true });
                  setValue('isPaid', true, { shouldValidate: true, shouldDirty: true });
                  setValue('allowDuringProbation', false, { shouldValidate: true, shouldDirty: true });
                  setValue('monthlyAccrual', 0, { shouldValidate: true, shouldDirty: true });
                  setValue('monthlyCap', null as any, { shouldValidate: true, shouldDirty: true });
                  setValue('minDaysPerRequest', 3, { shouldValidate: true, shouldDirty: true });
                  setValue('waitingPeriodMonths', 6, { shouldValidate: true, shouldDirty: true });
                } else if (val === 'ML') {
                  setValue('name', 'Maternity Leave', { shouldValidate: true, shouldDirty: true });
                  setValue('code', 'ML', { shouldValidate: true, shouldDirty: true });
                  setValue('isCompOff', false, { shouldValidate: true, shouldDirty: true });
                  setValue('totalLeaves', 0, { shouldValidate: true, shouldDirty: true });
                  setValue('isPaid', true, { shouldValidate: true, shouldDirty: true });
                  setValue('allowDuringProbation', true, { shouldValidate: true, shouldDirty: true });
                  setValue('monthlyAccrual', 0, { shouldValidate: true, shouldDirty: true });
                  setValue('monthlyCap', null as any, { shouldValidate: true, shouldDirty: true });
                  setValue('minDaysPerRequest', 1, { shouldValidate: true, shouldDirty: true });
                  setValue('waitingPeriodMonths', 0, { shouldValidate: true, shouldDirty: true });
                } else if (val === 'PL') {
                  setValue('name', 'Paternity Leave', { shouldValidate: true, shouldDirty: true });
                  setValue('code', 'PL', { shouldValidate: true, shouldDirty: true });
                  setValue('isCompOff', false, { shouldValidate: true, shouldDirty: true });
                  setValue('totalLeaves', 0, { shouldValidate: true, shouldDirty: true });
                  setValue('isPaid', true, { shouldValidate: true, shouldDirty: true });
                  setValue('allowDuringProbation', true, { shouldValidate: true, shouldDirty: true });
                  setValue('monthlyAccrual', 0, { shouldValidate: true, shouldDirty: true });
                  setValue('monthlyCap', null as any, { shouldValidate: true, shouldDirty: true });
                  setValue('minDaysPerRequest', 1, { shouldValidate: true, shouldDirty: true });
                  setValue('waitingPeriodMonths', 0, { shouldValidate: true, shouldDirty: true });
                } else if (val === 'LWP') {
                  setValue('name', 'Leave Without Pay', { shouldValidate: true, shouldDirty: true });
                  setValue('code', 'LWP', { shouldValidate: true, shouldDirty: true });
                  setValue('isCompOff', false, { shouldValidate: true, shouldDirty: true });
                  setValue('totalLeaves', 365, { shouldValidate: true, shouldDirty: true });
                  setValue('isPaid', false, { shouldValidate: true, shouldDirty: true });
                  setValue('allowDuringProbation', true, { shouldValidate: true, shouldDirty: true });
                  setValue('monthlyAccrual', 0, { shouldValidate: true, shouldDirty: true });
                  setValue('monthlyCap', null as any, { shouldValidate: true, shouldDirty: true });
                  setValue('minDaysPerRequest', 1, { shouldValidate: true, shouldDirty: true });
                  setValue('waitingPeriodMonths', 0, { shouldValidate: true, shouldDirty: true });
                } else if (val === 'Comp-Off') {
                  setValue('name', 'Compensatory Off', { shouldValidate: true, shouldDirty: true });
                  setValue('code', 'CO', { shouldValidate: true, shouldDirty: true });
                  setValue('isCompOff', true, { shouldValidate: true, shouldDirty: true });
                  setValue('totalLeaves', 0, { shouldValidate: true, shouldDirty: true });
                  setValue('isPaid', true, { shouldValidate: true, shouldDirty: true });
                  setValue('allowDuringProbation', true, { shouldValidate: true, shouldDirty: true });
                  setValue('monthlyAccrual', 0, { shouldValidate: true, shouldDirty: true });
                  setValue('monthlyCap', null as any, { shouldValidate: true, shouldDirty: true });
                  setValue('minDaysPerRequest', 1, { shouldValidate: true, shouldDirty: true });
                  setValue('waitingPeriodMonths', 0, { shouldValidate: true, shouldDirty: true });
                  setValue('compOffExpiryDays', 60, { shouldValidate: true, shouldDirty: true });
                }
              }}
            />
          )}

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Leave Name"
              placeholder="e.g. Casual Leave"
              error={errors.name?.message}
              readOnly={selectedTemplate !== '' && !editingType}
              className={selectedTemplate !== '' && !editingType ? 'bg-slate-100 dark:bg-slate-700/50 cursor-not-allowed text-slate-500' : ''}
              {...register('name')}
            />
            <Input
              label="Code"
              placeholder="e.g. CL"
              error={errors.code?.message}
              readOnly={selectedTemplate !== '' && !editingType}
              className={selectedTemplate !== '' && !editingType ? 'bg-slate-100 dark:bg-slate-700/50 cursor-not-allowed text-slate-500' : ''}
              {...register('code')}
            />
          </div>

          {isCompOffValue ? (
            <Input
              label="Expiry Period (Days)"
              type="number"
              min={1}
              placeholder="e.g. 45 or 60"
              error={errors.compOffExpiryDays?.message}
              {...register('compOffExpiryDays', { valueAsNumber: true })}
            />
          ) : (
            <Input
              label="Total Leaves (per year)"
              type="number"
              min={0}
              placeholder="e.g. 12"
              error={errors.totalLeaves?.message}
              {...register('totalLeaves', {
                valueAsNumber: true,
                onChange: (e) => {
                  const val = Number(e.target.value);
                  if (!isNaN(val) && val > 0) {
                    const accrual = Number((val / 12).toFixed(2));
                    setValue('monthlyAccrual', accrual, { shouldValidate: true, shouldDirty: true });

                    // Also set Monthly Cap to the same value automatically (editable)
                    setValue('monthlyCap', Math.ceil(val / 12), { shouldValidate: true, shouldDirty: true });
                  }
                }
              })}
            />
          )}

          <div>
            <label className="block text-sm font-medium text-slate-900 dark:text-slate-100 mb-1.5">
              Description
            </label>
            <textarea
              className="w-full px-4 py-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
              rows={3}
              placeholder="Optional description..."
              {...register('description')}
            />
          </div>

          <Select
            label="Status"
            options={[
              { value: 'Active', label: 'Active' },
              { value: 'Inactive', label: 'Inactive' },
            ]}
            error={errors.status?.message}
            {...register('status')}
          />

          {['Comp-Off', ''].includes(selectedTemplate) && (
            <div className="flex items-center gap-3 py-2">
              <input
                type="checkbox"
                id="isCompOff"
                className="w-4 h-4 rounded border-slate-300 text-primary cursor-pointer"
                {...register('isCompOff')}
              />
              <label htmlFor="isCompOff" className="text-sm font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                Is Comp-Off Leave?
              </label>
            </div>
          )}

          {!isCompOffValue && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
              <h4 className="font-semibold text-slate-900 dark:text-slate-100 mb-4">Policy Configuration</h4>

              <div className="grid grid-cols-2 gap-4 mb-4">
                <Input
                  label="Monthly Accrual Rate"
                  type="number"
                  step="0.01"
                  placeholder="e.g. 1.25"
                  error={errors.monthlyAccrual?.message}
                  {...register('monthlyAccrual', { valueAsNumber: true })}
                />
                <Input
                  label="Monthly Cap (Optional)"
                  type="number"
                  placeholder="Max per month"
                  error={errors.monthlyCap?.message}
                  {...register('monthlyCap', { setValueAs: (v) => v === '' || v === undefined ? null : Number(v) })}
                />
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="isPaid"
                    className="w-4 h-4 rounded border-slate-300 text-primary"
                    {...register('isPaid')}
                  />
                  <label htmlFor="isPaid" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Is Paid Leave (If unchecked, implies Leave Without Pay)
                  </label>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="allowDuringProbation"
                    className="w-4 h-4 rounded border-slate-300 text-primary"
                    {...register('allowDuringProbation')}
                  />
                  <label htmlFor="allowDuringProbation" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Allow Application During Probation Period
                  </label>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="sandwichRule"
                    className="w-4 h-4 rounded border-slate-300 text-primary"
                    {...register('sandwichRule')}
                  />
                  <label htmlFor="sandwichRule" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Apply Sandwich Rule (Count weekends/holidays between leaves)
                  </label>
                </div>

                {/* 
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="allowNegativeBalance"
                  className="w-4 h-4 rounded border-slate-300 text-primary"
                  {...register('allowNegativeBalance')}
                />
                <label htmlFor="allowNegativeBalance" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Allow Negative Balance
                </label>
              </div>
              */}

                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="carryForward"
                    className="w-4 h-4 rounded border-slate-300 text-primary"
                    {...register('carryForward')}
                  />
                  <label htmlFor="carryForward" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Enable Carry Forward
                  </label>
                </div>

                <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Calculate leaves based on joining date (Pro-rata)
                    </p>
                    <p className="text-xs text-slate-500">
                      ON = leaves calculated from joining month, OFF = full annual limit
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      id="isProRata"
                      className="sr-only peer"
                      {...register('isProRata')}
                    />
                    <div className="w-11 h-6 bg-slate-300 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                  </label>
                </div>
              </div>

              {codeValue === 'EL' && (
                <div className="grid grid-cols-2 gap-4 mt-4 p-4 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-200 dark:border-slate-700 animate-fadeIn">
                  <Input
                    label="Min Days per Request"
                    type="number"
                    min={1}
                    error={errors.minDaysPerRequest?.message}
                    {...register('minDaysPerRequest', { valueAsNumber: true })}
                  />
                  <Input
                    label="Waiting Period (Months)"
                    type="number"
                    min={0}
                    error={errors.waitingPeriodMonths?.message}
                    {...register('waitingPeriodMonths', { valueAsNumber: true })}
                  />
                </div>
              )}

              <div className="mt-4">
                <Input
                  label="Max Carry Forward Limit (Optional)"
                  type="number"
                  placeholder="e.g. 5"
                  error={errors.maxCarryForward?.message}
                  {...register('maxCarryForward', { setValueAs: (v) => v === '' || v === undefined ? null : Number(v) })}
                />
              </div>
            </div>
          )}

          {/* Branch scoping is now automatic based on role */}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-700">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : editingType ? 'Update Leave Type' : 'Create & Assign'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirm Modal */}
      <Modal
        isOpen={deleteModal.open}
        onClose={() => setDeleteModal({ open: false, type: null })}
        title="Delete Leave Type"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-slate-500">
            Are you sure you want to delete{' '}
            <span className="font-bold text-slate-900 dark:text-slate-100">
              {deleteModal.type?.name}
            </span>
            ? This action cannot be undone.
          </p>
          <div className="flex items-center justify-end gap-3">
            <Button variant="ghost" onClick={() => setDeleteModal({ open: false, type: null })}>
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

export default LeaveTypeList;
