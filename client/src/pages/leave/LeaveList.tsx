import { useState, useEffect, useCallback } from 'react';
import {
  CalendarOff,
  Plus,
  Clock,
  CheckCircle,
  XCircle,
  Calendar,
  Layers,
} from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, Card, Badge, Table, Modal, Input, Select } from '../../components/ui';
import type { Employee, Leave, LeaveType, EmployeeLeaveBalance } from '../../types';
import { useApiClient } from '../../hooks/useApiClient';
import { useAuthStore } from '../../store/authStore';

const leaveSchema = z.object({
  leaveType: z.string().min(1, 'Please select a leave type'),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  reason: z.string().min(5, 'Reason must be at least 5 characters'),
  isHalfDay: z.boolean().optional(),
});

type LeaveForm = z.infer<typeof leaveSchema>;

const compOffSchema = z.object({
  leaveType: z.string().min(1, 'Please select a leave type'),
  workedDate: z.string().min(1, 'Worked date is required'),
  duration: z.enum(['Full-Day', 'Half-Day']),
  notes: z.string().optional(),
});

type CompOffForm = z.infer<typeof compOffSchema>;

const LeaveList = () => {
  const api = useApiClient();
  const { hasRole, hasPermission } = useAuthStore();
  const isEmployeeUser = hasRole('EMPLOYEE');
  const canViewAllLeaves = hasRole('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN', 'BRANCH_ADMIN', 'HR');
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [myLeaves, setMyLeaves] = useState<Leave[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>([]);
  const [leaveBalance, setLeaveBalance] = useState<EmployeeLeaveBalance[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [applyModal, setApplyModal] = useState(false);
  const [statusFilter, setStatusFilter] = useState('Pending');
  const [comment, setComment] = useState('');
  const [actionModal, setActionModal] = useState<{
    open: boolean;
    action: 'approve' | 'reject';
    leave: Leave | null;
  }>({ open: false, action: 'approve', leave: null });

  const [activeTab, setActiveTab] = useState<'leaves' | 'comp-off'>('leaves');
  const [compOffRequests, setCompOffRequests] = useState<any[]>([]);
  const [compOffModal, setCompOffModal] = useState(false);
  const [compOffActionModal, setCompOffActionModal] = useState<{
    open: boolean;
    action: 'approve' | 'reject';
    request: any | null;
  }>({ open: false, action: 'approve', request: null });
  const [compOffFilter, setCompOffFilter] = useState('Pending');

  const {
    register: registerCompOff,
    handleSubmit: handleSubmitCompOff,
    formState: { errors: errorsCompOff },
    reset: resetCompOff,
  } = useForm<CompOffForm>({
    resolver: zodResolver(compOffSchema),
    defaultValues: {
      duration: 'Full-Day',
    },
  });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
    reset,
  } = useForm<LeaveForm>({
    resolver: zodResolver(leaveSchema),
  });

  const watchedStartDate = watch('startDate');
  const watchedEndDate = watch('endDate');
  const isSameDay = watchedStartDate && watchedEndDate && watchedStartDate === watchedEndDate;

  useEffect(() => {
    if (!isSameDay) {
      setValue('isHalfDay', false);
    }
  }, [isSameDay, setValue]);

  const fetchLeaveTypes = useCallback(async () => {
    try {
      const res = await api.get('/leave-types?status=Active');
      const data = res.data.data;
      setLeaveTypes(Array.isArray(data?.leaveTypes) ? data.leaveTypes : []);
    } catch {
      // silently fail
    }
  }, [api]);

  const fetchLeaveBalance = useCallback(async () => {
    try {
      const res = await api.get('/leaves/balance');
      if (Array.isArray(res.data.data)) {
        setLeaveBalance(res.data.data);
      }
    } catch { /* no employee profile */ }
  }, [api]);

  const fetchLeaves = useCallback(async () => {
    setIsLoading(true);
    try {
      if (canViewAllLeaves) {
        const response = await api.get('/leaves');
        const data = response.data.data;
        if (data && Array.isArray(data.leaves)) {
          setLeaves(data.leaves);
        } else if (Array.isArray(data)) {
          setLeaves(data);
        } else {
          setLeaves([]);
        }
      }

      if (isEmployeeUser) {
        try {
          const myResponse = await api.get('/leaves/my');
          if (Array.isArray(myResponse.data.data)) {
            setMyLeaves(myResponse.data.data);
          } else {
            setMyLeaves([]);
          }
        } catch (myErr: unknown) {
          const err = myErr as { response?: { status?: number } };
          if (err.response?.status !== 404) throw myErr;
          setMyLeaves([]);
        }
      } else {
        setMyLeaves([]);
      }
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      toast.error(err.response?.data?.message || 'Failed to fetch leaves');
    } finally {
      setIsLoading(false);
    }
  }, [api, canViewAllLeaves, isEmployeeUser]);

  const fetchCompOffRequests = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/comp-off-requests');
      if (Array.isArray(res.data.data)) {
        setCompOffRequests(res.data.data);
      }
    } catch {
      // silently fail
    } finally {
      setIsLoading(false);
    }
  }, [api]);

  useEffect(() => {
    fetchLeaveTypes();
    fetchLeaves();
    fetchCompOffRequests();
    if (isEmployeeUser) fetchLeaveBalance();
  }, [fetchLeaveBalance, fetchLeaveTypes, fetchLeaves, fetchCompOffRequests, isEmployeeUser]);

  const handleApplyLeave = async (data: LeaveForm) => {
    try {
      await api.post('/leaves/apply', data);
      toast.success('Leave application submitted successfully!');
      setApplyModal(false);
      reset();
      fetchLeaves();
      fetchLeaveBalance();
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      toast.error(err.response?.data?.message || 'Failed to apply for leave');
    }
  };

  const handleApprove = async () => {
    if (!actionModal.leave) return;
    try {
      await api.patch(`/leaves/${actionModal.leave._id}/approve`, { comment });
      toast.success('Leave approved successfully!');
      setActionModal({ open: false, action: 'approve', leave: null });
      setComment('');
      fetchLeaves();
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      toast.error(err.response?.data?.message || 'Failed to approve leave');
    }
  };

  const handleReject = async () => {
    if (!actionModal.leave || comment.trim().length < 5) {
      toast.error('Rejection reason must be at least 5 characters');
      return;
    }
    try {
      await api.patch(`/leaves/${actionModal.leave._id}/reject`, {
        rejectionReason: comment,
      });
      toast.success('Leave rejected');
      setActionModal({ open: false, action: 'reject', leave: null });
      setComment('');
      fetchLeaves();
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      toast.error(err.response?.data?.message || 'Failed to reject leave');
    }
  };

  const handleApplyCompOff = async (data: CompOffForm) => {
    try {
      await api.post('/comp-off-requests', data);
      toast.success('Comp-Off request submitted successfully!');
      setCompOffModal(false);
      resetCompOff();
      fetchCompOffRequests();
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      toast.error(err.response?.data?.message || 'Failed to submit Comp-Off request');
    }
  };

  const handleCompOffApprove = async () => {
    if (!compOffActionModal.request) return;
    try {
      await api.patch(`/comp-off-requests/${compOffActionModal.request._id}/status`, {
        status: 'Approved',
      });
      toast.success('Comp-Off request approved successfully!');
      setCompOffActionModal({ open: false, action: 'approve', request: null });
      fetchCompOffRequests();
      fetchLeaveBalance();
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      toast.error(err.response?.data?.message || 'Failed to approve Comp-Off request');
    }
  };

  const handleCompOffReject = async () => {
    if (!compOffActionModal.request || comment.trim().length < 5) {
      toast.error('Rejection reason must be at least 5 characters');
      return;
    }
    try {
      await api.patch(`/comp-off-requests/${compOffActionModal.request._id}/status`, {
        status: 'Rejected',
        rejectionReason: comment,
      });
      toast.success('Comp-Off request rejected');
      setCompOffActionModal({ open: false, action: 'reject', request: null });
      setComment('');
      fetchCompOffRequests();
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      toast.error(err.response?.data?.message || 'Failed to reject Comp-Off request');
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, 'success' | 'danger' | 'warning' | 'info'> = {
      Pending: 'warning',
      Approved: 'success',
      Rejected: 'danger',
      Cancelled: 'info',
    };
    return <Badge variant={variants[status] || 'default'}>{status}</Badge>;
  };

  const getLeaveTypeName = (leave: Leave) => {
    if (leave.leaveTypeName) return leave.leaveTypeName;
    if (typeof leave.leaveType === 'object' && leave.leaveType !== null) {
      return (leave.leaveType as LeaveType).name;
    }
    return String(leave.leaveType);
  };

  const getLeaveEmployee = (leave: Leave): Employee | undefined =>
    typeof leave.employee === 'object' ? leave.employee : undefined;

  const getBalanceLeaveTypeName = (balance: EmployeeLeaveBalance): string => {
    if (typeof balance.leaveType === 'object') {
      return balance.leaveType.name;
    }
    return 'Leave';
  };

  const columns = [
    {
      key: 'employee',
      header: 'Employee',
      render: (leave: Leave) => {
        const employee = getLeaveEmployee(leave);
        return (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-secondary/10 flex items-center justify-center text-secondary font-bold">
            {employee?.firstName?.charAt(0)}
            {employee?.lastName?.charAt(0)}
          </div>
          <div>
            <p className="font-bold text-slate-900 dark:text-slate-100">
              {employee?.firstName} {employee?.lastName}
            </p>
            <p className="text-xs text-slate-500">{employee?.employeeId}</p>
          </div>
        </div>
      );
      },
    },
    {
      key: 'leaveType',
      header: 'Type',
      render: (leave: Leave) => (
        <Badge variant="primary" size="sm">
          {getLeaveTypeName(leave)}
        </Badge>
      ),
    },
    {
      key: 'dates',
      header: 'Dates',
      render: (leave: Leave) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-slate-100">
            {format(new Date(leave.startDate), 'dd MMM')} -{' '}
            {format(new Date(leave.endDate), 'dd MMM yyyy')}
          </p>
          <div className="flex items-center gap-2 mt-1">
            <p className="text-xs text-slate-500 font-medium">
              {leave.totalDays} day{leave.totalDays > 1 ? 's' : ''}
              {leave.isHalfDay && ' (Half Day)'}
            </p>
            {leave.isLWP && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-danger/10 text-danger uppercase">LWP</span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'reason',
      header: 'Reason',
      render: (leave: Leave) => (
        <p className="text-sm text-slate-500 truncate max-w-xs">{leave.reason}</p>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (leave: Leave) => getStatusBadge(leave.status),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (leave: Leave) =>
        leave.status === 'Pending' &&
        (hasPermission('LEAVE_APPROVE') || hasRole('BRANCH_ADMIN', 'HR', 'JUNIOR_ADMIN', 'ADMIN', 'SUPER_ADMIN')) ? (
          <div className="flex items-center gap-2">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setComment('');
                setActionModal({ open: true, action: 'approve', leave });
              }}
              className="p-2 rounded-lg hover:bg-green-500/20 text-green-500 transition-colors"
              title="Approve"
            >
              <CheckCircle className="w-5 h-5" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setComment('');
                setActionModal({ open: true, action: 'reject', leave });
              }}
              className="p-2 rounded-lg hover:bg-danger/20 text-danger transition-colors"
              title="Reject"
            >
              <XCircle className="w-5 h-5" />
            </button>
          </div>
        ) : null,
    },
  ];

  // const myLeaveColumns = columns.filter(
  //   (col) => col.key !== 'employee' && col.key !== 'actions'
  // );

  const compOffColumns = [
    {
      key: 'employee',
      header: 'Employee',
      render: (req: any) => {
        const emp = req.employee;
        return (
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-secondary/10 flex items-center justify-center text-secondary font-bold">
              {emp?.firstName?.charAt(0)}
              {emp?.lastName?.charAt(0)}
            </div>
            <div>
              <p className="font-bold text-slate-900 dark:text-slate-100">
                {emp?.firstName} {emp?.lastName}
              </p>
              <p className="text-xs text-slate-500">{emp?.employeeId}</p>
            </div>
          </div>
        );
      },
    },
    {
      key: 'leaveType',
      header: 'Leave Type',
      render: (req: any) => (
        <Badge variant="primary" size="sm">
          {req.leaveType?.name || 'Comp-Off'}
        </Badge>
      ),
    },
    {
      key: 'workedDate',
      header: 'Worked Date',
      render: (req: any) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-slate-100">
            {format(new Date(req.workedDate), 'dd MMM yyyy')}
          </p>
          <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            {req.duration}
          </span>
        </div>
      ),
    },
    {
      key: 'expiryDate',
      header: 'Expiry Date',
      render: (req: any) => (
        <span className="text-sm text-slate-500">
          {req.expiryDate ? format(new Date(req.expiryDate), 'dd MMM yyyy') : '—'}
        </span>
      ),
    },
    {
      key: 'notes',
      header: 'Notes',
      render: (req: any) => (
        <p className="text-sm text-slate-500 truncate max-w-xs">{req.notes || '—'}</p>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (req: any) => getStatusBadge(req.status),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (req: any) =>
        req.status === 'Pending' &&
        (hasPermission('LEAVE_APPROVE') || hasRole('BRANCH_ADMIN', 'HR', 'JUNIOR_ADMIN', 'ADMIN', 'SUPER_ADMIN')) ? (
          <div className="flex items-center gap-2">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setComment('');
                setCompOffActionModal({ open: true, action: 'approve', request: req });
              }}
              className="p-2 rounded-lg hover:bg-green-500/20 text-green-500 transition-colors"
              title="Approve"
            >
              <CheckCircle className="w-5 h-5" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setComment('');
                setCompOffActionModal({ open: true, action: 'reject', request: req });
              }}
              className="p-2 rounded-lg hover:bg-danger/20 text-danger transition-colors"
              title="Reject"
            >
              <XCircle className="w-5 h-5" />
            </button>
          </div>
        ) : req.status === 'Rejected' && req.rejectionReason ? (
          <p className="text-xs text-danger font-medium italic">Reason: {req.rejectionReason}</p>
        ) : null,
    },
  ];

  const myCompOffColumns = compOffColumns.filter(
    (col) => col.key !== 'employee' && col.key !== 'actions'
  );

  const leaveTypeOptions = hasRole('EMPLOYEE')
    ? [
        { value: 'LWP', label: 'LWP' },
        ...leaveBalance.map((bal) => {
          const ltId = typeof bal.leaveType === 'object' ? (bal.leaveType as any)._id : bal.leaveType;
          return {
            value: ltId,
            label: `${getBalanceLeaveTypeName(bal)} (Balance: ${bal.remainingLeaves}/${bal.totalLeaves})`,
          };
        }),
      ]
    : [
        { value: 'LWP', label: 'LWP' },
        ...leaveTypes.map((lt) => ({
          value: lt._id,
          label: `${lt.name} (${lt.code})`,
        })),
      ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="animate-fadeIn">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Leave Management
          </h1>
          <p className="text-slate-500 mt-1 text-sm">
            Apply and manage leave requests
          </p>
        </div>
        <div className="flex items-center gap-3 animate-fadeIn" style={{ animationDelay: '100ms' }}>
          {hasRole('EMPLOYEE') && activeTab === 'leaves' && (
            <Button
              onClick={() => setApplyModal(true)}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              Apply Leave
            </Button>
          )}
          {hasRole('EMPLOYEE') && activeTab === 'comp-off' && (
            <Button
              onClick={() => setCompOffModal(true)}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              Claim Comp-Off
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-700">
        <button
          onClick={() => setActiveTab('leaves')}
          className={`px-4 py-2.5 font-semibold text-sm transition-all border-b-2 -mb-[2px] ${
            activeTab === 'leaves'
              ? 'border-primary text-primary'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          Leave Applications
        </button>
        <button
          onClick={() => setActiveTab('comp-off')}
          className={`px-4 py-2.5 font-semibold text-sm transition-all border-b-2 -mb-[2px] ${
            activeTab === 'comp-off'
              ? 'border-primary text-primary'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          Comp-Off Claims
        </button>
      </div>

      {activeTab === 'leaves' && (
        <>
          {/* Leave Type Info Cards – for BRANCH_ADMIN / HR / JUNIOR_ADMIN (admin roles who don't have employee balance) */}
          {hasRole('BRANCH_ADMIN', 'HR', 'JUNIOR_ADMIN', 'ADMIN') && leaveTypes.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {leaveTypes.map((lt, i) => (
                <Card
                  key={lt._id}
                  variant="stat"
                  padding="sm"
                  className="animate-fadeIn"
                  style={{ animationDelay: `${150 + i * 50}ms` }}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                      <Layers className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                        {lt.totalLeaves}
                        <span className="text-sm font-normal text-slate-400 ml-1">days</span>
                      </p>
                      <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                        {lt.name}
                      </p>
                    </div>
                  </div>
                </Card>
              ))}
              {/* Pending count */}
              <Card variant="stat" padding="sm" className="animate-fadeIn">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-amber-500/20 flex items-center justify-center">
                    <Clock className="w-5 h-5 text-amber-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                      {leaves.filter((l) => l.status === 'Pending').length}
                    </p>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Pending</p>
                  </div>
                </div>
              </Card>
            </div>
          )}

          {/* Leave Balance Cards – for EMPLOYEE role only (real remaining balance) */}
          {hasRole('EMPLOYEE') && leaveBalance.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {leaveBalance.map((bal, i) => (
                <Card
                  key={bal._id}
                  variant="stat"
                  padding="sm"
                  className="animate-fadeIn"
                  style={{ animationDelay: `${150 + i * 50}ms` }}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                      <Layers className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                        {bal.remainingLeaves}
                        <span className="text-sm font-normal text-slate-400 ml-1">
                          / {bal.totalLeaves}
                        </span>
                      </p>
                      <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                        {getBalanceLeaveTypeName(bal)}
                      </p>
                    </div>
                  </div>
                </Card>
              ))}
              {/* Pending count card */}
              <Card variant="stat" padding="sm" className="animate-fadeIn">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-amber-500/20 flex items-center justify-center">
                    <Clock className="w-5 h-5 text-amber-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                      {myLeaves.filter((l) => l.status === 'Pending').length}
                    </p>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Pending</p>
                  </div>
                </div>
              </Card>
            </div>
          )}

          {/* Fallback for EMPLOYEE when balance not loaded yet */}
          {hasRole('EMPLOYEE') && leaveBalance.length === 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card variant="stat" padding="sm" className="animate-fadeIn">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                    <Calendar className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">—</p>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Leave Balance</p>
                  </div>
                </div>
              </Card>
              <Card variant="stat" padding="sm" className="animate-fadeIn">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-amber-500/20 flex items-center justify-center">
                    <Clock className="w-5 h-5 text-amber-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                      {myLeaves.filter((l) => l.status === 'Pending').length}
                    </p>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Pending</p>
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
                      {myLeaves.filter((l) => l.status === 'Approved').length}
                    </p>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Approved</p>
                  </div>
                </div>
              </Card>
              <Card variant="stat" padding="sm" className="animate-fadeIn">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-danger/20 flex items-center justify-center">
                    <CalendarOff className="w-5 h-5 text-danger" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                      {myLeaves.filter((l) => l.status === 'Rejected').length}
                    </p>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Rejected</p>
                  </div>
                </div>
              </Card>
            </div>
          )}

          {/* My Leaves */}
          {/* 
          {!hasRole('SUPER_ADMIN') && (
            <Card className="animate-fadeIn" style={{ animationDelay: '350ms' }}>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-4">
                My Leave Applications
              </h3>
              <Table
                data={myLeaves}
                columns={myLeaveColumns}
                isLoading={isLoading}
                emptyMessage="No leave applications found"
              />
            </Card>
          )}
          */}

          {/* All Leaves (Admin Only) */}
          {hasRole('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN', 'BRANCH_ADMIN', 'HR') && (
            <Card className="animate-fadeIn" style={{ animationDelay: '400ms' }}>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div className="flex items-center gap-3">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    All Leave Requests
                  </h3>
                  <Badge variant="warning">
                    {leaves.filter((l) => l.status === 'Pending').length} Pending
                  </Badge>
                </div>
                <div className="w-full md:w-64">
                  <Select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    options={[
                      { value: 'All', label: 'All Status' },
                      { value: 'Pending', label: 'Pending' },
                      { value: 'Approved', label: 'Approved' },
                      { value: 'Rejected', label: 'Rejected' },
                      { value: 'Cancelled', label: 'Cancelled' },
                    ]}
                  />
                </div>
              </div>
              <Table
                data={statusFilter === 'All' ? leaves : leaves.filter((l) => l.status === statusFilter)}
                columns={columns}
                isLoading={isLoading}
                emptyMessage="No leave requests found"
              />
            </Card>
          )}
        </>
      )}

      {activeTab === 'comp-off' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Employee Comp-Off Balance Cards */}
          {hasRole('EMPLOYEE') && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {leaveBalance
                .filter((bal) => typeof bal.leaveType === 'object' && (bal.leaveType as any).isCompOff)
                .map((bal) => (
                  <Card
                    key={bal._id}
                    variant="stat"
                    padding="sm"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-warning/20 flex items-center justify-center">
                        <Layers className="w-5 h-5 text-warning" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                          {bal.remainingLeaves}
                          <span className="text-sm font-normal text-slate-400 ml-1">
                            / {bal.totalLeaves}
                          </span>
                        </p>
                        <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                          {getBalanceLeaveTypeName(bal)} Balance
                        </p>
                      </div>
                    </div>
                  </Card>
                ))}
              <Card variant="stat" padding="sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-amber-500/20 flex items-center justify-center">
                    <Clock className="w-5 h-5 text-amber-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                      {compOffRequests.filter((r) => r.status === 'Pending').length}
                    </p>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Pending Claims</p>
                  </div>
                </div>
              </Card>
            </div>
          )}

          {/* Admin Pending Claims Counter */}
          {hasRole('BRANCH_ADMIN', 'HR', 'JUNIOR_ADMIN', 'ADMIN', 'SUPER_ADMIN') && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card variant="stat" padding="sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-amber-500/20 flex items-center justify-center">
                    <Clock className="w-5 h-5 text-amber-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                      {compOffRequests.filter((r) => r.status === 'Pending').length}
                    </p>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Pending Claims</p>
                  </div>
                </div>
              </Card>
              <Card variant="stat" padding="sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center">
                    <CheckCircle className="w-5 h-5 text-green-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                      {compOffRequests.filter((r) => r.status === 'Approved').length}
                    </p>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Approved Claims</p>
                  </div>
                </div>
              </Card>
            </div>
          )}

          {/* My Comp-Off Requests (Employee) */}
          {hasRole('EMPLOYEE') && (
            <Card>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-4">
                My Comp-Off Claims
              </h3>
              <Table
                data={compOffRequests}
                columns={myCompOffColumns}
                isLoading={isLoading}
                emptyMessage="No Comp-Off claims found"
              />
            </Card>
          )}

          {/* All Comp-Off Requests (Admin Only) */}
          {hasRole('BRANCH_ADMIN', 'HR', 'JUNIOR_ADMIN', 'ADMIN', 'SUPER_ADMIN') && (
            <Card>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div className="flex items-center gap-3">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    Comp-Off Claim Requests
                  </h3>
                  <Badge variant="warning">
                    {compOffRequests.filter((r) => r.status === 'Pending').length} Pending
                  </Badge>
                </div>
                <div className="w-full md:w-64">
                  <Select
                    value={compOffFilter}
                    onChange={(e) => setCompOffFilter(e.target.value)}
                    options={[
                      { value: 'All', label: 'All Status' },
                      { value: 'Pending', label: 'Pending' },
                      { value: 'Approved', label: 'Approved' },
                      { value: 'Rejected', label: 'Rejected' },
                    ]}
                  />
                </div>
              </div>
              <Table
                data={compOffFilter === 'All' ? compOffRequests : compOffRequests.filter((r) => r.status === compOffFilter)}
                columns={compOffColumns}
                isLoading={isLoading}
                emptyMessage="No Comp-Off requests found"
              />
            </Card>
          )}
        </div>
      )}

      {/* Apply Leave Modal */}
      <Modal
        isOpen={applyModal}
        onClose={() => setApplyModal(false)}
        title="Apply for Leave"
        size="md"
      >
        <form onSubmit={handleSubmit(handleApplyLeave)} className="space-y-4">
          <Select
            label="Leave Type"
            options={leaveTypeOptions}
            placeholder="Select leave type"
            error={errors.leaveType?.message}
            {...register('leaveType')}
          />

          {/* Balance hint */}
          {leaveBalance.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {leaveBalance.map((bal) => (
                <div
                  key={bal._id}
                  className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center"
                >
                  <p className="text-xs font-bold text-slate-500 uppercase">{getBalanceLeaveTypeName(bal)}</p>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {bal.remainingLeaves} / {bal.totalLeaves}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Start Date"
              type="date"
              error={errors.startDate?.message}
              {...register('startDate')}
            />
            <Input
              label="End Date"
              type="date"
              error={errors.endDate?.message}
              {...register('endDate')}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-900 dark:text-slate-100 mb-1.5">
              Reason
            </label>
            <textarea
              className="w-full px-4 py-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
              rows={4}
              placeholder="Explain your reason for leave..."
              {...register('reason')}
            />
            {errors.reason && (
              <p className="mt-1.5 text-sm text-danger">{errors.reason.message}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="isHalfDay"
              disabled={!isSameDay}
              className={`w-4 h-4 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-primary ${!isSameDay ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
              {...register('isHalfDay')}
            />
            <label
              htmlFor="isHalfDay"
              className={`text-sm ${!isSameDay ? 'text-slate-300 dark:text-slate-600 cursor-not-allowed' : 'text-slate-500 dark:text-slate-400 cursor-pointer'}`}
            >
              Half Day Leave {!isSameDay && <span className="text-xs">(only for single day leave)</span>}
            </label>
          </div>
          <div className="flex items-center justify-end gap-3 pt-4">
            <Button type="button" variant="ghost" onClick={() => setApplyModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Submit Application</Button>
          </div>
        </form>
      </Modal>

      {/* Approve/Reject Modal */}
      <Modal
        isOpen={actionModal.open}
        onClose={() => { setActionModal({ open: false, action: 'approve', leave: null }); setComment(''); }}
        title={actionModal.action === 'approve' ? 'Approve Leave' : 'Reject Leave'}
        size="sm"
      >
        <div className="space-y-4">
          {actionModal.action === 'approve' ? (
            <>
              <p className="text-slate-500">
                Approving leave for{' '}
                <span className="font-bold text-slate-900 dark:text-slate-100">
                  {actionModal.leave ? getLeaveEmployee(actionModal.leave)?.firstName : ''} {actionModal.leave ? getLeaveEmployee(actionModal.leave)?.lastName : ''}
                </span>
                .
              </p>
              <div>
                <label className="block text-sm font-medium text-slate-900 dark:text-slate-100 mb-1.5">
                  Comment (optional)
                </label>
                <textarea
                  className="w-full px-4 py-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                  rows={3}
                  placeholder="Optional approval comment..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
              </div>
            </>
          ) : (
            <>
              <p className="text-slate-500 text-sm">
                Please provide a reason for rejecting this leave request.
              </p>
              <textarea
                className="w-full px-4 py-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                rows={3}
                placeholder="Rejection reason (required)..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
            </>
          )}
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="ghost"
              onClick={() => { setActionModal({ open: false, action: 'approve', leave: null }); setComment(''); }}
            >
              Cancel
            </Button>
            <Button
              variant={actionModal.action === 'approve' ? 'primary' : 'danger'}
              onClick={actionModal.action === 'approve' ? handleApprove : handleReject}
            >
              {actionModal.action === 'approve' ? 'Approve' : 'Reject'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Claim Comp-Off Modal */}
      <Modal
        isOpen={compOffModal}
        onClose={() => setCompOffModal(false)}
        title="Claim Compensatory Off (Comp-Off)"
        size="md"
      >
        <form onSubmit={handleSubmitCompOff(handleApplyCompOff)} className="space-y-4">
          <Select
            label="Comp-Off Leave Type"
            options={
              leaveTypes
                .filter((lt) => lt.isCompOff)
                .map((lt) => {
                  const balance = leaveBalance.find(
                    (bal) => (typeof bal.leaveType === 'object' ? bal.leaveType._id : bal.leaveType) === lt._id
                  );
                  return {
                    value: lt._id,
                    label: balance
                      ? `${lt.name} (Balance: ${balance.remainingLeaves}/${balance.totalLeaves})`
                      : `${lt.name} (Earned: 0)`,
                  };
                })
            }
            placeholder="Select leave type"
            error={errorsCompOff.leaveType?.message}
            {...registerCompOff('leaveType')}
          />

          <Input
            label="Worked Date"
            type="date"
            error={errorsCompOff.workedDate?.message}
            {...registerCompOff('workedDate')}
          />

          <Select
            label="Duration"
            options={[
              { value: 'Full-Day', label: 'Full-Day' },
              { value: 'Half-Day', label: 'Half-Day' },
            ]}
            error={errorsCompOff.duration?.message}
            {...registerCompOff('duration')}
          />

          <div>
            <label className="block text-sm font-medium text-slate-900 dark:text-slate-100 mb-1.5">
              Notes / Remarks
            </label>
            <textarea
              className="w-full px-4 py-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
              rows={3}
              placeholder="e.g. Worked on Sunday for Project X deployment..."
              {...registerCompOff('notes')}
            />
            {errorsCompOff.notes && (
              <p className="mt-1.5 text-sm text-danger">{errorsCompOff.notes.message}</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4">
            <Button type="button" variant="ghost" onClick={() => setCompOffModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Submit Claim</Button>
          </div>
        </form>
      </Modal>

      {/* Comp-Off Action Modal (Approve/Reject) */}
      <Modal
        isOpen={compOffActionModal.open}
        onClose={() => { setCompOffActionModal({ open: false, action: 'approve', request: null }); setComment(''); }}
        title={compOffActionModal.action === 'approve' ? 'Approve Comp-Off Claim' : 'Reject Comp-Off Claim'}
        size="sm"
      >
        <div className="space-y-4">
          {compOffActionModal.action === 'approve' ? (
            <>
              <p className="text-slate-500">
                Approving Comp-Off claim for{' '}
                <span className="font-bold text-slate-900 dark:text-slate-100">
                  {compOffActionModal.request?.employee?.firstName} {compOffActionModal.request?.employee?.lastName}
                </span>
                .
              </p>
              <p className="text-xs text-slate-400">
                Worked Date: {compOffActionModal.request?.workedDate ? format(new Date(compOffActionModal.request.workedDate), 'dd MMM yyyy') : ''} ({compOffActionModal.request?.duration})
              </p>
            </>
          ) : (
            <>
              <p className="text-slate-500 text-sm">
                Please provide a reason for rejecting this Comp-Off claim request.
              </p>
              <textarea
                className="w-full px-4 py-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                rows={3}
                placeholder="Rejection reason (required)..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
            </>
          )}
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="ghost"
              onClick={() => { setCompOffActionModal({ open: false, action: 'approve', request: null }); setComment(''); }}
            >
              Cancel
            </Button>
            <Button
              variant={compOffActionModal.action === 'approve' ? 'primary' : 'danger'}
              onClick={compOffActionModal.action === 'approve' ? handleCompOffApprove : handleCompOffReject}
            >
              {compOffActionModal.action === 'approve' ? 'Approve' : 'Reject'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default LeaveList;
