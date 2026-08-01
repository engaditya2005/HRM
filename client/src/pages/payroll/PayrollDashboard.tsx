import { useCallback, useEffect, useState } from 'react';
import {
  Users, CheckCircle, Clock, TrendingUp, IndianRupee,
  RefreshCw, Eye, Download, CreditCard, Trash2,
  Lock, LockOpen, AlertTriangle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Button, Card, Modal, Select, Input } from '../../components/ui';
import type { Payroll, Employee } from '../../types';
import { useApiClient } from '../../hooks/useApiClient';
import { useAuthStore } from '../../store/authStore';

const MONTHS = [
  { value: '1', label: 'January' }, { value: '2', label: 'February' },
  { value: '3', label: 'March' },   { value: '4', label: 'April' },
  { value: '5', label: 'May' },     { value: '6', label: 'June' },
  { value: '7', label: 'July' },    { value: '8', label: 'August' },
  { value: '9', label: 'September' },{ value: '10', label: 'October' },
  { value: '11', label: 'November' },{ value: '12', label: 'December' },
];

const fmt = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

const statusColor: Record<string, string> = {
  Paid: 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/30',
  Processing: 'bg-blue-500/15 text-blue-600 border border-blue-500/30',
  Pending: 'bg-amber-500/15 text-amber-600 border border-amber-500/30',
  Failed: 'bg-red-500/15 text-red-600 border border-red-500/30',
};

export default function PayrollDashboard() {
  const api = useApiClient();
  const { hasRole } = useAuthStore();
  const isAdmin = hasRole('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN', 'HR');

  const [payrolls, setPayrolls] = useState<Payroll[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [viewModal, setViewModal] = useState(false);
  const [selectedPayroll, setSelectedPayroll] = useState<Payroll | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [filters, setFilters] = useState({
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
    status: '',
    search: '',
  });

  // ── Month Closing State ──
  const [monthStatus, setMonthStatus]   = useState<any>(null);
  const [closingModal, setClosingModal] = useState(false);
  const [closingNote, setClosingNote]   = useState('');
  const [closingAction, setClosingAction] = useState<'close' | 'reopen'>('close');
  const [closingLoading, setClosingLoading] = useState(false);

  // ── Bank Payout Export State ──
  const [bankModal, setBankModal] = useState(false);
  const [selectedBank, setSelectedBank] = useState('HDFC');

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setSelectedIds([]);
    try {
      const params = new URLSearchParams({
        month: filters.month.toString(),
        year: filters.year.toString(),
        ...(filters.status && { paymentStatus: filters.status }),
      });
      const [payrollRes, summaryRes, statusRes] = await Promise.all([
        api.get(`/payroll?${params}`),
        isAdmin ? api.get(`/payroll/summary?month=${filters.month}&year=${filters.year}`) : Promise.resolve(null),
        isAdmin ? api.get(`/month-closing/status?month=${filters.month}&year=${filters.year}`) : Promise.resolve(null),
      ]);
      const data = payrollRes.data?.data?.payrolls ?? payrollRes.data?.data?.data ?? payrollRes.data?.data ?? [];
      setPayrolls(Array.isArray(data) ? data : []);
      if (summaryRes) setSummary(summaryRes.data?.data ?? null);
      if (statusRes)  setMonthStatus(statusRes.data?.data ?? null);
    } catch {
      toast.error('Failed to fetch payroll data');
    } finally {
      setIsLoading(false);
    }
  }, [api, filters.month, filters.year, filters.status, isAdmin]);

  useEffect(() => { fetchData(); }, [fetchData]);

  useEffect(() => {
    setSelectedIds([]);
  }, [filters]);

  /*
  const handleMarkPaid = async (p: Payroll) => {
    try {
      await api.patch(`/payroll/${p._id}/paid`, { paymentMethod: 'Bank Transfer' });
      toast.success('Marked as paid!');
      fetchData();
    } catch { toast.error('Failed'); }
  };

  const handleApprove = async (p: Payroll) => {
    try {
      await api.patch(`/payroll/${p._id}/approve`);
      toast.success('Approved!');
      fetchData();
    } catch { toast.error('Failed'); }
  };

  const handleDelete = async (p: Payroll) => {
    if (!window.confirm('Are you sure you want to delete this payroll record?')) return;
    try {
      await api.delete(`/payroll/${p._id}`);
      toast.success('Payroll deleted successfully!');
      fetchData();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to delete payroll');
    }
  };
  */

  const handleDownload = async (p: Payroll) => {
    const tid = toast.loading('Generating PDF…');
    try {
      const res = await api.get(`/payroll/${p._id}/payslip`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      const emp = typeof p.employee === 'object' ? p.employee as Employee : null;
      a.href = url; a.download = `Payslip_${emp?.firstName}_${MONTHS[p.month-1]?.label}_${p.year}.pdf`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Downloaded!', { id: tid });
    } catch { toast.error('Failed', { id: tid }); }
  };

  const handleExportCSV = async (bank?: string) => {
    const tid = toast.loading('Exporting Payroll Report…');
    try {
      const params = new URLSearchParams({
        month: filters.month.toString(),
        year: filters.year.toString(),
        ...(filters.status && { paymentStatus: filters.status }),
        ...(bank && { bank }),
      });
      const res = await api.get(`/payroll/export?${params}`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
      const a = document.createElement('a');
      a.href = url;
      const bankSuffix = bank ? `_${bank}` : '';
      a.download = `Payroll_Report${bankSuffix}_${MONTHS[filters.month - 1]?.label}_${filters.year}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Exported successfully!', { id: tid });
    } catch {
      toast.error('Failed to export payroll report', { id: tid });
    }
  };

  // ── Month Closing / Reopening ──
  const handleMonthAction = async () => {
    setClosingLoading(true);
    try {
      const endpoint = closingAction === 'close' ? '/month-closing/close' : '/month-closing/reopen';
      await api.post(endpoint, {
        month: filters.month,
        year:  filters.year,
        ...(closingAction === 'close' ? { closingNote } : { reopenNote: closingNote }),
      });
      toast.success(
        closingAction === 'close'
          ? `${MONTHS[filters.month - 1]?.label} ${filters.year} closed successfully!`
          : `${MONTHS[filters.month - 1]?.label} ${filters.year} reopened successfully!`
      );
      setClosingModal(false);
      setClosingNote('');
      fetchData();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Action failed');
    } finally {
      setClosingLoading(false);
    }
  };

  const isClosed = monthStatus?.isClosed === true;

  const filteredPayrolls = payrolls.filter(p => {
    if (!filters.search) return true;
    const emp = typeof p.employee === 'object' ? p.employee as Employee : null;
    const name = `${emp?.firstName || ''} ${emp?.lastName || ''} ${emp?.employeeId || ''}`.toLowerCase();
    return name.includes(filters.search.toLowerCase());
  });

  const handleSelectOne = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === filteredPayrolls.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredPayrolls.map(p => p._id));
    }
  };

  const handleBulkApprove = async () => {
    if (selectedIds.length === 0) return;
    const eligiblePayrolls = filteredPayrolls.filter(p => selectedIds.includes(p._id) && (p.paymentStatus === 'Pending' || (p.paymentStatus as string) === 'Draft'));
    if (eligiblePayrolls.length === 0) {
      toast.error('No pending or draft payrolls selected');
      return;
    }
    const idsToApprove = eligiblePayrolls.map(p => p._id);
    const firstPayroll = eligiblePayrolls[0];
    const companyId = typeof firstPayroll.company === 'object' ? firstPayroll.company?._id : firstPayroll.company;
    const tid = toast.loading('Approving payrolls in bulk…');
    try {
      await api.post('/payroll/bulk-approve', { ids: idsToApprove }, {
        headers: { 'x-company-id': companyId }
      });
      toast.success(`Approved ${idsToApprove.length} payrolls!`, { id: tid });
      setSelectedIds([]);
      fetchData();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to bulk approve', { id: tid });
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const eligiblePayrolls = filteredPayrolls.filter(p => selectedIds.includes(p._id) && p.paymentStatus !== 'Paid');
    if (eligiblePayrolls.length === 0) {
      toast.error('No deletable payrolls selected (Paid payrolls cannot be deleted)');
      return;
    }
    if (!window.confirm(`Are you sure you want to delete ${eligiblePayrolls.length} selected payroll records?`)) return;
    const idsToDelete = eligiblePayrolls.map(p => p._id);
    const firstPayroll = eligiblePayrolls[0];
    const companyId = typeof firstPayroll.company === 'object' ? firstPayroll.company?._id : firstPayroll.company;
    const tid = toast.loading('Deleting payrolls in bulk…');
    try {
      await api.post('/payroll/bulk-delete', { ids: idsToDelete }, {
        headers: { 'x-company-id': companyId }
      });
      toast.success(`Deleted ${idsToDelete.length} payrolls!`, { id: tid });
      setSelectedIds([]);
      fetchData();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to bulk delete', { id: tid });
    }
  };

  const handleBulkMarkPaid = async () => {
    if (selectedIds.length === 0) return;
    const eligiblePayrolls = filteredPayrolls.filter(p => selectedIds.includes(p._id) && p.paymentStatus === 'Processing');
    if (eligiblePayrolls.length === 0) {
      toast.error('No processing payrolls selected');
      return;
    }
    if (!window.confirm(`Are you sure you want to mark ${eligiblePayrolls.length} selected payrolls as Paid?`)) return;
    const idsToPay = eligiblePayrolls.map(p => p._id);
    const firstPayroll = eligiblePayrolls[0];
    const companyId = typeof firstPayroll.company === 'object' ? firstPayroll.company?._id : firstPayroll.company;
    const tid = toast.loading('Marking payrolls as Paid…');
    try {
      await api.post('/payroll/bulk-paid', { ids: idsToPay, paymentMethod: 'Bank Transfer' }, {
        headers: { 'x-company-id': companyId }
      });
      toast.success(`Marked ${idsToPay.length} payrolls as Paid!`, { id: tid });
      setSelectedIds([]);
      fetchData();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to bulk mark as paid', { id: tid });
    }
  };

  const statCards = [
    {
      label: 'Total Employees',
      value: summary?.totalEmployees ?? payrolls.length,
      sub: 'This Month',
      icon: <Users className="w-5 h-5" />,
      color: 'from-blue-500/20 to-blue-600/10 text-blue-500',
    },
    {
      label: 'Processed',
      value: summary ? (summary.processing + summary.paid) : payrolls.filter(p => p.paymentStatus === 'Paid' || p.paymentStatus === 'Processing').length,
      sub: `${summary ? Math.round(((summary.processing + summary.paid) / (summary.totalEmployees || 1)) * 100) : 0}%`,
      icon: <CheckCircle className="w-5 h-5" />,
      color: 'from-emerald-500/20 to-emerald-600/10 text-emerald-500',
    },
    {
      label: 'Pending',
      value: summary?.pending ?? payrolls.filter(p => p.paymentStatus === 'Pending').length,
      sub: `${summary ? Math.round(((summary.pending) / (summary.totalEmployees || 1)) * 100) : 0}%`,
      icon: <Clock className="w-5 h-5" />,
      color: 'from-amber-500/20 to-amber-600/10 text-amber-500',
    },
    {
      label: 'Total Payroll Cost',
      value: fmt(summary?.totalGrossEarnings ?? payrolls.reduce((s, p) => s + (p.grossEarnings ?? 0), 0)),
      sub: 'This Month',
      icon: <TrendingUp className="w-5 h-5" />,
      color: 'from-purple-500/20 to-purple-600/10 text-purple-500',
      large: true,
    },
    {
      label: 'Paid',
      value: fmt(summary?.totalNetSalary ?? payrolls.filter(p => p.paymentStatus === 'Paid').reduce((s, p) => s + p.netSalary, 0)),
      sub: 'This Month',
      icon: <IndianRupee className="w-5 h-5" />,
      color: 'from-teal-500/20 to-teal-600/10 text-teal-500',
      large: true,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fadeIn">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Payroll Dashboard</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {MONTHS[filters.month - 1]?.label} {filters.year} — {payrolls.length} records
          </p>
        </div>
        {/* Month Closing Controls (Admin only) */}
        {isAdmin && (
          <div className="flex items-center gap-2">
            {isClosed ? (
              <>
                <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600 text-xs font-semibold">
                  <Lock className="w-3.5 h-3.5" /> Month Closed
                </span>
                {hasRole('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN', 'HR') && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => { setClosingAction('reopen'); setClosingNote(''); setClosingModal(true); }}
                  >
                    <LockOpen className="w-4 h-4 mr-1" /> Reopen Month
                  </Button>
                )}
              </>
            ) : (
              <Button
                size="sm"
                variant="outline"
                className="border-amber-500/50 text-amber-600 hover:bg-amber-500/10"
                onClick={() => { setClosingAction('close'); setClosingNote(''); setClosingModal(true); }}
              >
                <Lock className="w-4 h-4 mr-1" /> Close Month
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Month Closed Warning Banner */}
      {isClosed && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-red-500/8 border border-red-500/25 animate-fadeIn">
          <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-red-700 dark:text-red-400 text-sm">
              This month is closed — {MONTHS[filters.month - 1]?.label} {filters.year}
            </p>
            <p className="text-xs text-red-600/80 dark:text-red-400/80 mt-0.5">
              Attendance edits, leave approvals, and payroll changes are locked.
              {monthStatus?.closedBy?.name && ` Closed by: ${monthStatus.closedBy.name}`}
              {monthStatus?.closedAt && ` on ${new Date(monthStatus.closedAt).toLocaleDateString('en-IN')}.`}
              {monthStatus?.closingNote && ` Note: ${monthStatus.closingNote}`}
            </p>
          </div>
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {statCards.map((s, i) => (
          <Card
            key={s.label}
            className="animate-fadeIn p-4 flex flex-col gap-3 relative overflow-hidden border border-border/60"
            style={{ animationDelay: `${i * 80}ms` }}
          >
            <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${s.color} flex items-center justify-center`}>
              {s.icon}
            </div>
            <div>
              <p className={`font-bold ${s.large ? 'text-lg' : 'text-2xl'} text-foreground leading-tight`}>
                {s.value}
              </p>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mt-0.5">{s.label}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{s.sub}</p>
            </div>
          </Card>
        ))}
      </div>

      {/* Filters */}
      {isAdmin && (
        <Card className="animate-fadeIn p-4" style={{ animationDelay: '400ms' }}>
          <div className="flex flex-wrap gap-3 items-end">
            <div className="min-w-[130px]">
              <Select
                label="Month"
                options={MONTHS}
                value={filters.month.toString()}
                onChange={e => setFilters(f => ({ ...f, month: +e.target.value }))}
              />
            </div>
            <div className="min-w-[100px]">
              <Input
                type="number"
                label="Year"
                value={filters.year}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setFilters(f => ({ ...f, year: +e.target.value }))}
              />
            </div>
            <div className="min-w-[130px]">
              <Select
                label="Status"
                placeholder="All Status"
                options={[
                  { value: 'Pending', label: 'Pending' },
                  { value: 'Processing', label: 'Processing' },
                  { value: 'Paid', label: 'Paid' },
                  { value: 'Failed', label: 'Failed' },
                ]}
                value={filters.status}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                  setFilters(f => ({ ...f, status: e.target.value }))}
              />
            </div>
            <div className="flex-1 min-w-[180px]">
              <Input
                label="Search Employee"
                placeholder="Name or ID…"
                value={filters.search}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setFilters(f => ({ ...f, search: e.target.value }))}
              />
            </div>
            <Button variant="outline" onClick={fetchData} title="Refresh">
              <RefreshCw className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              className="border-emerald-500/50 text-emerald-600 hover:bg-emerald-500/10 font-semibold"
              onClick={() => handleExportCSV()}
              title="Export to Excel"
            >
              <Download className="w-4 h-4 mr-1.5" /> Export Excel
            </Button>
            <Button
              variant="outline"
              className="border-blue-500/50 text-blue-600 hover:bg-blue-500/10 font-semibold"
              onClick={() => setBankModal(true)}
              title="Export Bank Payout"
            >
              <CreditCard className="w-4 h-4 mr-1.5" /> Bank Payout
            </Button>
          </div>
        </Card>
      )}

      {/* Payroll Summary Table */}
      <Card className="animate-fadeIn overflow-hidden" style={{ animationDelay: '480ms' }}>
        <div className="px-5 py-4 border-b border-border/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <h2 className="text-base font-semibold text-foreground">
            Payroll Summary ({MONTHS[filters.month - 1]?.label} {filters.year})
          </h2>
          {isAdmin && (
            <div className="flex flex-wrap gap-2 items-center">
              <span className="text-xs text-muted-foreground mr-2 font-medium bg-muted px-2.5 py-1 rounded-lg">
                Selected: {selectedIds.length}
              </span>
              <button
                onClick={handleBulkApprove}
                disabled={selectedIds.length === 0}
                className={`px-3 py-1.5 text-xs font-semibold text-white bg-green-600 hover:bg-green-700 rounded-lg flex items-center gap-1 transition-colors ${selectedIds.length === 0 ? 'opacity-50 cursor-not-allowed bg-green-600/60' : ''}`}
              >
                <CheckCircle className="w-3.5 h-3.5" /> Approve
              </button>
              <button
                onClick={handleBulkMarkPaid}
                disabled={selectedIds.length === 0}
                className={`px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg flex items-center gap-1 transition-colors ${selectedIds.length === 0 ? 'opacity-50 cursor-not-allowed bg-blue-600/60' : ''}`}
              >
                <CreditCard className="w-3.5 h-3.5" /> Pay
              </button>
              <button
                onClick={handleBulkDelete}
                disabled={selectedIds.length === 0}
                className={`px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg flex items-center gap-1 transition-colors ${selectedIds.length === 0 ? 'opacity-50 cursor-not-allowed bg-red-600/60' : ''}`}
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wider">
                {isAdmin && (
                  <th className="px-5 py-3 text-center w-10">
                    <input
                      type="checkbox"
                      className="rounded border-border text-primary focus:ring-primary w-4 h-4 cursor-pointer"
                      checked={filteredPayrolls.length > 0 && selectedIds.length === filteredPayrolls.length}
                      onChange={handleSelectAll}
                    />
                  </th>
                )}
                <th className="px-5 py-3 text-left font-semibold">Employee</th>
                <th className="px-5 py-3 text-left font-semibold">Department</th>
                <th className="px-5 py-3 text-right font-semibold">Gross Salary</th>
                <th className="px-5 py-3 text-right font-semibold">Deductions</th>
                <th className="px-5 py-3 text-right font-semibold">Net Salary</th>
                <th className="px-5 py-3 text-center font-semibold">Status</th>
                <th className="px-5 py-3 text-center font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    {Array.from({ length: isAdmin ? 8 : 7 }).map((_, j) => (
                      <td key={j} className="px-5 py-4">
                        <div className="h-4 bg-muted rounded" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : filteredPayrolls.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 8 : 7} className="px-5 py-16 text-center text-muted-foreground">
                    <IndianRupee className="w-10 h-10 mx-auto mb-3 opacity-30" />
                    <p className="font-medium">No payroll records found</p>
                    <p className="text-xs mt-1">Generate payroll to see records here</p>
                  </td>
                </tr>
              ) : (
                filteredPayrolls.map(p => {
                  const emp = typeof p.employee === 'object' ? p.employee as Employee : null;
                  const status = p.paymentStatus || 'Pending';
                  return (
                    <tr key={p._id} className="hover:bg-muted/30 transition-colors">
                      {isAdmin && (
                        <td className="px-5 py-3.5 text-center">
                          <input
                            type="checkbox"
                            className="rounded border-border text-primary focus:ring-primary w-4 h-4 cursor-pointer"
                            checked={selectedIds.includes(p._id)}
                            onChange={() => handleSelectOne(p._id)}
                          />
                        </td>
                      )}
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary text-xs font-bold shrink-0">
                            {emp?.firstName?.[0]}{emp?.lastName?.[0]}
                          </div>
                          <div>
                            <p className="font-semibold text-foreground text-sm">{emp?.firstName} {emp?.lastName}</p>
                            <p className="text-xs text-muted-foreground">{emp?.employeeId}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-muted-foreground text-sm">
                        {typeof emp?.department === 'object' && emp?.department
                          ? (emp.department as any).name || '—'
                          : '—'}
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold text-foreground">{fmt(p.grossEarnings ?? p.grossSalary ?? 0)}</td>
                      <td className="px-5 py-3.5 text-right text-red-500 font-semibold">{fmt(p.totalDeductions)}</td>
                      <td className="px-5 py-3.5 text-right text-primary font-bold">{fmt(p.netSalary)}</td>
                      <td className="px-5 py-3.5 text-center">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${statusColor[status] || statusColor.Pending}`}>
                          {status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => { setSelectedPayroll(p); setViewModal(true); }}
                            className="p-1.5 rounded-lg hover:bg-blue-500/10 text-blue-500 transition-colors"
                            title="View"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDownload(p)}
                            className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                            title="Download Payslip"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          {/* 
                          {hasRole('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN', 'HR') && (
                            <>
                              {((status as string) === 'Pending' || (status as string) === 'Draft') && (
                                <button
                                  onClick={() => handleApprove(p)}
                                  className="p-1.5 rounded-lg hover:bg-emerald-500/10 text-emerald-500 transition-colors"
                                  title="Approve"
                                >
                                  <CheckCircle className="w-4 h-4" />
                                </button>
                              )}
                              {status === 'Processing' && (
                                <button
                                  onClick={() => handleMarkPaid(p)}
                                  className="p-1.5 rounded-lg hover:bg-primary/10 text-primary transition-colors"
                                  title="Mark as Paid"
                                >
                                  <CreditCard className="w-4 h-4" />
                                </button>
                              )}
                              {status !== 'Paid' && (
                                <button
                                  onClick={() => handleDelete(p)}
                                  className="p-1.5 rounded-lg hover:bg-red-500/10 text-red-500 transition-colors"
                                  title="Delete"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </>
                          )}
                          */}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {filteredPayrolls.length > 0 && (
          <div className="px-5 py-3 border-t border-border/40 text-xs text-muted-foreground">
            Showing {filteredPayrolls.length} of {payrolls.length} entries
          </div>
        )}
      </Card>



      {/* Month Closing / Reopening Confirmation Modal */}
      <Modal
        isOpen={closingModal}
        onClose={() => setClosingModal(false)}
        title={closingAction === 'close' ? `Close Month — ${MONTHS[filters.month - 1]?.label} ${filters.year}` : `Reopen Month — ${MONTHS[filters.month - 1]?.label} ${filters.year}`}
        size="sm"
      >
        <div className="space-y-4">
          {closingAction === 'close' ? (
            <div className="flex items-start gap-3 p-3 rounded-xl bg-amber-500/8 border border-amber-500/25">
              <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-semibold text-amber-700 dark:text-amber-400">Are you sure you want to close this month?</p>
                <p className="text-amber-600/80 dark:text-amber-400/80 mt-1">
                  After closing: Attendance cannot be edited, Leaves cannot be approved, and Payroll cannot be generated or modified for <strong>{MONTHS[filters.month - 1]?.label} {filters.year}</strong>.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3 p-3 rounded-xl bg-blue-500/8 border border-blue-500/25">
              <LockOpen className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
              <p className="text-sm text-blue-700 dark:text-blue-400">
                This will reopen <strong>{MONTHS[filters.month - 1]?.label} {filters.year}</strong> and allow edits to attendance, leave, and payroll.
              </p>
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              {closingAction === 'close' ? 'Closing Note' : 'Reason for Reopening'}
              <span className="text-muted-foreground font-normal ml-1">(optional)</span>
            </label>
            <textarea
              className="w-full px-4 py-2.5 rounded-lg bg-background border border-border text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary text-sm"
              rows={3}
              placeholder={closingAction === 'close' ? 'e.g. All payrolls finalized and approved.' : 'e.g. Attendance correction required for 3 employees.'}
              value={closingNote}
              onChange={(e) => setClosingNote(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setClosingModal(false)}>Cancel</Button>
            <Button
              variant={closingAction === 'close' ? 'danger' : 'primary'}
              isLoading={closingLoading}
              onClick={handleMonthAction}
            >
              {closingAction === 'close'
                ? <><Lock className="w-4 h-4 mr-1" /> Confirm Close Month</>
                : <><LockOpen className="w-4 h-4 mr-1" /> Confirm Reopen</>
              }
            </Button>
          </div>
        </div>
      </Modal>

      {/* View Payslip Modal */}
      {selectedPayroll && (
        <Modal isOpen={viewModal} onClose={() => { setViewModal(false); setSelectedPayroll(null); }} title="Payslip Details" size="lg">
          {(() => {
            const emp = typeof selectedPayroll.employee === 'object' ? selectedPayroll.employee as Employee : null;
            return (
              <div className="space-y-5">
                <div className="flex items-center justify-between pb-4 border-b border-border">
                  <div>
                    <h4 className="font-bold text-foreground text-lg">{emp?.firstName} {emp?.lastName}</h4>
                    <p className="text-sm text-muted-foreground">{emp?.employeeId}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">Period</p>
                    <p className="font-bold text-foreground">{MONTHS[selectedPayroll.month - 1]?.label} {selectedPayroll.year}</p>
                  </div>
                </div>
                {/* Earnings */}
                <div>
                  <h5 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" /> Earnings
                  </h5>
                  <div className="space-y-2">
                    {[
                      ['Basic Salary', selectedPayroll.basicSalary],
                      ['HRA', selectedPayroll.hra],
                      ['DA', selectedPayroll.da],
                      ['Conveyance', selectedPayroll.conveyanceAllowance],
                      ['Medical', selectedPayroll.medicalAllowance],
                      ['Special Allowance', selectedPayroll.specialAllowance],
                    ].filter(([, v]) => v).map(([label, val]) => (
                      <div key={String(label)} className="flex justify-between text-sm">
                        <span className="text-muted-foreground">{label}</span>
                        <span className="font-medium text-foreground">{fmt(Number(val))}</span>
                      </div>
                    ))}
                    {Array.isArray(selectedPayroll.customEarnings) && selectedPayroll.customEarnings.map((item: any) => (
                      <div key={item.name} className="flex justify-between text-sm">
                        <span className="text-muted-foreground">{item.name}</span>
                        <span className="font-medium text-foreground">{fmt(Number(item.amount || 0))}</span>
                      </div>
                    ))}
                    <div className="flex justify-between font-bold pt-2 border-t border-border text-sm">
                      <span>Gross Earnings</span>
                      <span className="text-emerald-500">{fmt(selectedPayroll.grossEarnings ?? selectedPayroll.grossSalary ?? 0)}</span>
                    </div>
                    {selectedPayroll.expenseReimbursement ? (
                      <div className="flex justify-between font-semibold text-emerald-600 text-sm">
                        <span>Reimbursement</span>
                        <span>{fmt(selectedPayroll.expenseReimbursement)}</span>
                      </div>
                    ) : null}
                  </div>
                </div>
                {/* Deductions */}
                <div>
                  <h5 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-red-500 inline-block" /> Deductions
                  </h5>
                  <div className="space-y-2">
                    {[
                      ['PF', selectedPayroll.pf],
                      ['ESI', selectedPayroll.esi],
                      ['Professional Tax', selectedPayroll.professionalTax],
                      ['TDS', selectedPayroll.tds],
                      [selectedPayroll.lop ? `LOP / Unpaid Days (${selectedPayroll.lop} Days)` : 'Other Deductions', selectedPayroll.otherDeductions],
                    ].filter(([, v]) => v).map(([label, val]) => (
                      <div key={String(label)} className="flex justify-between text-sm">
                        <span className="text-muted-foreground">{label}</span>
                        <span className="font-medium text-red-500">-{fmt(Number(val))}</span>
                      </div>
                    ))}
                    <div className="flex justify-between font-bold pt-2 border-t border-border text-sm">
                      <span>Total Deductions</span>
                      <span className="text-red-500">-{fmt(selectedPayroll.totalDeductions)}</span>
                    </div>
                  </div>
                </div>
                {/* Net */}
                <div className="rounded-xl bg-primary/10 border border-primary/30 p-4 flex justify-between items-center">
                  <span className="font-bold text-foreground">Net Salary</span>
                  <span className="text-2xl font-bold text-primary">{fmt(selectedPayroll.netSalary)}</span>
                </div>
                <div className="flex justify-end gap-3">
                  <Button variant="outline" onClick={() => handleDownload(selectedPayroll)}>
                    <Download className="w-4 h-4 mr-2" /> Download PDF
                  </Button>
                  <Button onClick={() => { setViewModal(false); setSelectedPayroll(null); }}>Close</Button>
                </div>
              </div>
            );
          })()}
        </Modal>
      )}

      {/* Bank Payout Modal */}
      <Modal
        isOpen={bankModal}
        onClose={() => setBankModal(false)}
        title="Export Bank Payout Sheet"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Select the target bank format to download a simplified transfer sheet containing only the beneficiary accounts, names, IFSC, and net salaries.
          </p>
          <div>
            <Select
              label="Select Bank Template"
              options={[
                { value: 'HDFC', label: 'HDFC Bank Bulk Upload' },
                { value: 'ICICI', label: 'ICICI Bank CMS Sheet' },
                { value: 'SBI', label: 'SBI Corporate Banking' },
                { value: 'AXIS', label: 'Axis Bank Payout Sheet' },
              ]}
              value={selectedBank}
              onChange={(e) => setSelectedBank(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => setBankModal(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={async () => {
                setBankModal(false);
                await handleExportCSV(selectedBank);
              }}
            >
              <Download className="w-4 h-4 mr-1.5" /> Download Template
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
