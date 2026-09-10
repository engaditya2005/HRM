import { useState, useEffect, useCallback } from 'react';
import {
  Receipt,
  Clock,
  CheckCircle,
  XCircle,
  RefreshCw,
  ExternalLink,
  AlertCircle,
  IndianRupee,
} from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { Button, Card, Badge, Modal, Select } from '../../components/ui';
import { useApiClient } from '../../hooks/useApiClient';


/* ─── Types ─────────────────────────────────────────── */
interface ExpenseClaim {
  _id: string;
  title: string;
  category: string;
  amount: number;
  expenseDate: string;
  description?: string;
  receiptUrl?: string;
  receiptOriginalName?: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  rejectionReason?: string;
  submittedAt: string;
  createdAt: string;
  employee?: {
    _id: string;
    employeeId: string;
    firstName: string;
    lastName: string;
    department?: { name: string };
  };
  approvedBy?: { name: string; email: string };
  approvedAt?: string;
  revisionHistory?: { changedAt: string; oldStatus: string; note?: string }[];
  includeInPayroll?: boolean;
  isReimbursed?: boolean;
}

const SERVER_BASE = (() => {
  const apiUrl = import.meta.env.VITE_API_URL;
  if (!apiUrl) return 'http://localhost:5000';
  try {
    return new URL(apiUrl).origin;
  } catch {
    return apiUrl.replace(/\/api\/?$/, '');
  }
})();

/* ─── Helpers ───────────────────────────────────────── */
const getStatusBadge = (status: string) => {
  const map: Record<string, 'success' | 'danger' | 'warning'> = {
    Approved: 'success', Rejected: 'danger', Pending: 'warning',
  };
  return <Badge variant={map[status] || 'warning'}>{status}</Badge>;
};

const buildReceiptUrl = (url: string) =>
  url.startsWith('http://') || url.startsWith('https://')
    ? url
    : `${SERVER_BASE}${url.startsWith('/') ? '' : '/'}${url}`;

/* ─── Main Component ─────────────────────────────────── */
const ExpenseManagement = () => {
  const api = useApiClient();

  const [claims, setClaims]             = useState<ExpenseClaim[]>([]);
  const [isLoading, setIsLoading]       = useState(true);
  const [statusFilter, setStatusFilter] = useState('Pending');

  /* Detail + Action modal */
  const [detailModal, setDetailModal] = useState<{ open: boolean; claim: ExpenseClaim | null }>({
    open: false, claim: null,
  });
  const [actionModal, setActionModal] = useState<{
    open: boolean; action: 'approve' | 'reject'; claim: ExpenseClaim | null;
  }>({ open: false, action: 'approve', claim: null });
  const [rejectionReason, setRejectionReason] = useState('');
  const [processing, setProcessing] = useState(false);

  /* ─── Fetch ─── */
  const fetchClaims = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = statusFilter !== 'All' ? `?status=${statusFilter}` : '';
      const res = await api.get(`/expenses${params}`);
      const data = res.data.data;
      setClaims(Array.isArray(data?.claims) ? data.claims : Array.isArray(data) ? data : []);
    } catch {
      toast.error('Failed to fetch expense claims');
    } finally {
      setIsLoading(false);
    }
  }, [api, statusFilter]);

  useEffect(() => { fetchClaims(); }, [fetchClaims]);

  /* ─── Approve ─── */
  const handleApprove = async () => {
    if (!actionModal.claim) return;
    setProcessing(true);
    try {
      await api.patch(`/expenses/${actionModal.claim._id}/approve`, {
        includeInPayroll: actionModal.claim.includeInPayroll !== false
      });
      toast.success('Expense claim approved!');
      setActionModal({ open: false, action: 'approve', claim: null });
      fetchClaims();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to approve claim');
    } finally {
      setProcessing(false);
    }
  };

  /* ─── Reject ─── */
  const handleReject = async () => {
    if (!actionModal.claim) return;
    if (!rejectionReason || rejectionReason.trim().length < 5) {
      toast.error('Rejection reason must be at least 5 characters');
      return;
    }
    setProcessing(true);
    try {
      await api.patch(`/expenses/${actionModal.claim._id}/reject`, { rejectionReason });
      toast.success('Expense claim rejected and employee notified.');
      setActionModal({ open: false, action: 'approve', claim: null });
      setRejectionReason('');
      fetchClaims();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to reject claim');
    } finally {
      setProcessing(false);
    }
  };

  /* ─── Pay Direct ─── */
  const handlePayDirect = async (claimId: string) => {
    if (!window.confirm('Are you sure you want to mark this claim as paid directly? This will exclude it from payroll.')) return;
    try {
      await api.patch(`/expenses/${claimId}/pay-direct`);
      toast.success('Marked as paid directly!');
      fetchClaims();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to mark as paid');
    }
  };

  /* ─── Derived Data ─── */
  const pendingCount  = claims.filter((c) => c.status === 'Pending').length;
  const approvedCount = claims.filter((c) => c.status === 'Approved').length;
  const rejectedCount = claims.filter((c) => c.status === 'Rejected').length;
  const totalPending  = claims.filter((c) => c.status === 'Pending').reduce((s, c) => s + c.amount, 0);

  /* ─── Render ─── */
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fadeIn">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Expense Management</h1>
          <p className="text-slate-500 mt-1 text-sm">Review and approve employee expense reimbursement requests</p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Pending Review', value: pendingCount,  color: 'amber', Icon: Clock        },
          { label: 'Approved',       value: approvedCount, color: 'green', Icon: CheckCircle  },
          { label: 'Rejected',       value: rejectedCount, color: 'red',   Icon: XCircle      },
          { label: 'Pending Amount', value: `₹${totalPending.toLocaleString('en-IN')}`, color: 'blue', Icon: IndianRupee },
        ].map(({ label, value, color, Icon }, i) => (
          <Card key={label} variant="stat" padding="sm" className="animate-fadeIn" style={{ animationDelay: `${150 + i * 50}ms` }}>
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-lg bg-${color}-500/20 flex items-center justify-center`}>
                <Icon className={`w-5 h-5 text-${color}-500`} />
              </div>
              <div>
                <p className="text-xl font-bold text-slate-900 dark:text-slate-100">{value}</p>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">{label}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Claims List */}
      <Card className="animate-fadeIn" style={{ animationDelay: '300ms' }}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Expense Claims</h3>
            {pendingCount > 0 && <Badge variant="warning">{pendingCount} Pending</Badge>}
          </div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={fetchClaims}>
              <RefreshCw className="w-4 h-4 mr-1" /> Refresh
            </Button>
            <div className="w-48">
              <Select
                value={statusFilter}
                onChange={(e: any) => setStatusFilter(e.target.value)}
                options={[
                  { value: 'All',      label: 'All Status'  },
                  { value: 'Pending',  label: 'Pending'     },
                  { value: 'Approved', label: 'Approved'    },
                  { value: 'Rejected', label: 'Rejected'    },
                ]}
              />
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12 text-slate-400">
            <RefreshCw className="w-5 h-5 animate-spin mr-2" /> Loading...
          </div>
        ) : claims.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-slate-400">
            <Receipt className="w-10 h-10 mb-3 opacity-40" />
            <p className="font-medium">No expense claims found</p>
          </div>
        ) : (
          <div className="space-y-3">
            {claims.map((claim) => {
              const emp = claim.employee;
              return (
                <div key={claim._id}
                  className="flex flex-col md:flex-row md:items-center gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 hover:shadow-sm transition-all"
                >
                  {/* Avatar */}
                  <div className="w-10 h-10 rounded-full bg-secondary/10 flex items-center justify-center text-secondary font-bold shrink-0 text-sm">
                    {emp?.firstName?.charAt(0)}{emp?.lastName?.charAt(0)}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-slate-900 dark:text-slate-100">
                        {emp?.firstName} {emp?.lastName}
                      </p>
                      <span className="text-xs text-slate-400">{emp?.employeeId}</span>
                      {emp?.department?.name && (
                        <Badge variant="primary" size="sm">{emp.department.name}</Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{claim.title}</p>
                      <Badge variant="info" size="sm">{claim.category}</Badge>
                      {getStatusBadge(claim.status)}
                      {claim.includeInPayroll !== false ? (
                        <Badge variant="success" size="sm">
                          With Salary
                        </Badge>
                      ) : (
                        <Badge variant="info" size="sm">
                          Direct Payout
                        </Badge>
                      )}
                      {claim.isReimbursed && (
                        <Badge variant="default" size="sm">Reimbursed</Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Expense Date: {format(new Date(claim.expenseDate), 'dd MMM yyyy')} &nbsp;·&nbsp;
                      Submitted: {format(new Date(claim.submittedAt || claim.createdAt), 'dd MMM yyyy')}
                    </p>
                  </div>

                  {/* Amount */}
                  <div className="text-right shrink-0">
                    <p className="text-lg font-bold text-slate-900 dark:text-slate-100">
                      ₹{claim.amount.toLocaleString('en-IN')}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    {/* View receipt */}
                    {claim.receiptUrl && (
                      <a
                        href={buildReceiptUrl(claim.receiptUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg hover:bg-primary/10 text-primary transition-colors"
                        title="View Receipt"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                    {/* View details */}
                    <Button size="sm" variant="ghost"
                      onClick={() => setDetailModal({ open: true, claim })}
                    >
                      Details
                    </Button>
                    {/* Pay direct for approved but unpaid */}
                    {claim.status === 'Approved' && !claim.isReimbursed && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handlePayDirect(claim._id)}
                      >
                        Pay Direct
                      </Button>
                    )}
                    {/* Approve / Reject (only for pending) */}
                    {claim.status === 'Pending' && (
                      <>
                        <button
                          onClick={() => { setRejectionReason(''); setActionModal({ open: true, action: 'approve', claim }); }}
                          className="p-2 rounded-lg hover:bg-green-500/20 text-green-500 transition-colors"
                          title="Approve"
                        >
                          <CheckCircle className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => { setRejectionReason(''); setActionModal({ open: true, action: 'reject', claim }); }}
                          className="p-2 rounded-lg hover:bg-red-500/20 text-red-500 transition-colors"
                          title="Reject"
                        >
                          <XCircle className="w-5 h-5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* ── Detail Modal ── */}
      <Modal
        isOpen={detailModal.open}
        onClose={() => setDetailModal({ open: false, claim: null })}
        title="Expense Claim Details"
        size="md"
      >
        {detailModal.claim && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              {[
                ['Employee',     `${detailModal.claim.employee?.firstName || ''} ${detailModal.claim.employee?.lastName || ''}`],
                ['Employee ID',  detailModal.claim.employee?.employeeId || '-'],
                ['Title',        detailModal.claim.title],
                ['Category',     detailModal.claim.category],
                ['Amount',       `₹${detailModal.claim.amount.toLocaleString('en-IN')}`],
                ['Expense Date', format(new Date(detailModal.claim.expenseDate), 'dd MMM yyyy')],
                ['Status',       detailModal.claim.status],
                ['Payout Mode',  detailModal.claim.includeInPayroll !== false ? 'With Salary' : 'Direct Payout'],
                ['Reimbursed',   detailModal.claim.isReimbursed ? 'Yes' : 'No'],
                ['Submitted',    format(new Date(detailModal.claim.submittedAt || detailModal.claim.createdAt), 'dd MMM yyyy')],
              ].map(([label, value]) => (
                <div key={label} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800">
                  <p className="text-xs text-slate-500 uppercase tracking-wide font-semibold">{label}</p>
                  <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{value}</p>
                </div>
              ))}
            </div>

            {detailModal.claim.description && (
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800">
                <p className="text-xs text-slate-500 uppercase tracking-wide font-semibold mb-1">Description</p>
                <p className="text-sm text-slate-700 dark:text-slate-300">{detailModal.claim.description}</p>
              </div>
            )}

            {detailModal.claim.rejectionReason && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800/30">
                <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-red-600 dark:text-red-400">Rejection Reason:</p>
                  <p className="text-sm text-red-600 dark:text-red-400">{detailModal.claim.rejectionReason}</p>
                </div>
              </div>
            )}

            {detailModal.claim.receiptUrl && (
              <a
                href={buildReceiptUrl(detailModal.claim.receiptUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-primary hover:bg-primary/5 text-sm font-medium text-primary transition-all"
              >
                <ExternalLink className="w-4 h-4" />
                View Uploaded Receipt ({detailModal.claim.receiptOriginalName || 'file'})
              </a>
            )}

            {/* Revision History */}
            {detailModal.claim.revisionHistory && detailModal.claim.revisionHistory.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Revision History</p>
                <div className="space-y-2">
                  {detailModal.claim.revisionHistory.map((rev, i) => (
                    <div key={i} className="flex items-start gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs">
                      <span className="text-slate-400">{format(new Date(rev.changedAt), 'dd MMM yyyy, hh:mm a')}</span>
                      <span className="text-slate-600 dark:text-slate-300">{rev.note}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Inline approve/reject from detail modal if still pending */}
            {detailModal.claim.status === 'Pending' && (
              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <Button variant="danger" size="sm"
                  onClick={() => {
                    setDetailModal({ open: false, claim: null });
                    setRejectionReason('');
                    setActionModal({ open: true, action: 'reject', claim: detailModal.claim });
                  }}
                >
                  <XCircle className="w-4 h-4 mr-1" /> Reject
                </Button>
                <Button size="sm"
                  onClick={() => {
                    setDetailModal({ open: false, claim: null });
                    setActionModal({ open: true, action: 'approve', claim: detailModal.claim });
                  }}
                >
                  <CheckCircle className="w-4 h-4 mr-1" /> Approve
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* ── Approve / Reject Confirmation Modal ── */}
      <Modal
        isOpen={actionModal.open}
        onClose={() => { setActionModal({ open: false, action: 'approve', claim: null }); setRejectionReason(''); }}
        title={actionModal.action === 'approve' ? 'Approve Expense Claim' : 'Reject Expense Claim'}
        size="sm"
      >
        {actionModal.claim && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 text-sm">
              <p className="font-semibold text-slate-900 dark:text-slate-100">{actionModal.claim.title}</p>
              <p className="text-slate-500">
                {actionModal.claim.employee?.firstName} {actionModal.claim.employee?.lastName} &nbsp;·&nbsp;
                ₹{actionModal.claim.amount.toLocaleString('en-IN')}
              </p>
            </div>

            {actionModal.action === 'approve' ? (
              <div className="space-y-4">
                <p className="text-sm text-slate-500">
                  Are you sure you want to approve this expense claim?
                </p>
                <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40">
                  <div className="space-y-0.5">
                    <label className="text-sm font-semibold text-slate-800 dark:text-slate-200">Reimburse with Salary</label>
                    <p className="text-xs text-slate-400">Include in next payroll cycle</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActionModal(prev => {
                        if (!prev.claim) return prev;
                        return {
                          ...prev,
                          claim: {
                            ...prev.claim,
                            includeInPayroll: prev.claim.includeInPayroll === false ? true : false
                          }
                        };
                      });
                    }}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      actionModal.claim.includeInPayroll !== false ? 'bg-primary' : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        actionModal.claim.includeInPayroll !== false ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Rejection Reason <span className="text-red-500">*</span>
                  <span className="text-slate-400 font-normal ml-1">(employee will see this note)</span>
                </label>
                <textarea
                  className="w-full px-4 py-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-red-400 focus:border-transparent transition-all"
                  rows={4}
                  placeholder="e.g. Receipt is not clear. Please upload a legible copy of the bill."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                />
                {rejectionReason.length > 0 && rejectionReason.trim().length < 5 && (
                  <p className="text-xs text-red-500 mt-1">Please write at least 5 characters</p>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-3">
              <Button variant="ghost"
                onClick={() => { setActionModal({ open: false, action: 'approve', claim: null }); setRejectionReason(''); }}
              >
                Cancel
              </Button>
              <Button
                variant={actionModal.action === 'approve' ? 'primary' : 'danger'}
                isLoading={processing}
                onClick={actionModal.action === 'approve' ? handleApprove : handleReject}
              >
                {actionModal.action === 'approve' ? (
                  <><CheckCircle className="w-4 h-4 mr-1" /> Approve</>
                ) : (
                  <><XCircle className="w-4 h-4 mr-1" /> Reject</>
                )}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ExpenseManagement;
