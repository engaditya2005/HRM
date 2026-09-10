import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Receipt,
  Plus,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  Upload,
  RefreshCw,
  ExternalLink,
  IndianRupee,
} from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { Button, Card, Badge, Modal, Input, Select } from '../../components/ui';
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
  includeInPayroll?: boolean;
  isReimbursed?: boolean;
}

const CATEGORIES = ['Travel', 'Food', 'Internet', 'Client Meeting', 'Medical', 'Other'];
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
    Approved: 'success',
    Rejected: 'danger',
    Pending:  'warning',
  };
  return <Badge variant={map[status] || 'warning'}>{status}</Badge>;
};

const buildReceiptUrl = (url: string) =>
  url.startsWith('http://') || url.startsWith('https://')
    ? url
    : `${SERVER_BASE}${url.startsWith('/') ? '' : '/'}${url}`;

/* ─── Main Component ─────────────────────────────────── */
const MyExpenses = () => {
  const api = useApiClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [claims, setClaims]           = useState<ExpenseClaim[]>([]);
  const [isLoading, setIsLoading]     = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');

  /* Submit modal */
  const [submitModal, setSubmitModal] = useState(false);
  const [submitting, setSubmitting]   = useState(false);
  const [form, setForm] = useState({
    title: '', category: 'Travel', amount: '', expenseDate: '', description: '', includeInPayroll: true,
  });
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  /* Resubmit modal */
  const [resubmitModal, setResubmitModal] = useState<{ open: boolean; claim: ExpenseClaim | null }>({
    open: false, claim: null,
  });
  const [resubmitForm, setResubmitForm] = useState({
    title: '', category: 'Travel', amount: '', expenseDate: '', description: '', includeInPayroll: true,
  });
  const [resubmitFile, setResubmitFile] = useState<File | null>(null);
  const resubmitFileRef = useRef<HTMLInputElement>(null);

  /* ─── Fetch ─── */
  const fetchClaims = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/expenses/my');
      setClaims(Array.isArray(res.data.data) ? res.data.data : []);
    } catch {
      toast.error('Failed to fetch expense claims');
    } finally {
      setIsLoading(false);
    }
  }, [api]);

  useEffect(() => { fetchClaims(); }, [fetchClaims]);

  /* ─── Submit New Claim ─── */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title || !form.amount || !form.expenseDate) {
      toast.error('Please fill all required fields');
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('title',       form.title);
      fd.append('category',    form.category);
      fd.append('amount',      form.amount);
      fd.append('expenseDate', form.expenseDate);
      fd.append('description', form.description);
      fd.append('includeInPayroll', String(form.includeInPayroll));
      if (receiptFile) fd.append('receipt', receiptFile);

      await api.post('/expenses/my', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Expense claim submitted successfully!');
      setSubmitModal(false);
      setForm({ title: '', category: 'Travel', amount: '', expenseDate: '', description: '', includeInPayroll: true });
      setReceiptFile(null);
      fetchClaims();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to submit claim');
    } finally {
      setSubmitting(false);
    }
  };

  /* ─── Open Resubmit Modal ─── */
  const openResubmit = (claim: ExpenseClaim) => {
    setResubmitForm({
      title:       claim.title,
      category:    claim.category,
      amount:      String(claim.amount),
      expenseDate: claim.expenseDate?.slice(0, 10),
      description: claim.description || '',
      includeInPayroll: claim.includeInPayroll !== false,
    });
    setResubmitFile(null);
    setResubmitModal({ open: true, claim });
  };

  /* ─── Resubmit Rejected Claim ─── */
  const handleResubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resubmitModal.claim) return;
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('title',       resubmitForm.title);
      fd.append('category',    resubmitForm.category);
      fd.append('amount',      resubmitForm.amount);
      fd.append('expenseDate', resubmitForm.expenseDate);
      fd.append('description', resubmitForm.description);
      fd.append('includeInPayroll', String(resubmitForm.includeInPayroll));
      if (resubmitFile) fd.append('receipt', resubmitFile);

      await api.patch(`/expenses/my/${resubmitModal.claim._id}/resubmit`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Claim resubmitted successfully! Awaiting HR review.');
      setResubmitModal({ open: false, claim: null });
      fetchClaims();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to resubmit claim');
    } finally {
      setSubmitting(false);
    }
  };

  /* ─── Derived Data ─── */
  const filtered = statusFilter === 'All' ? claims : claims.filter((c) => c.status === statusFilter);
  const pending  = claims.filter((c) => c.status === 'Pending').length;
  const approved = claims.filter((c) => c.status === 'Approved').length;
  const rejected = claims.filter((c) => c.status === 'Rejected').length;
  const totalApproved = claims
    .filter((c) => c.status === 'Approved')
    .reduce((sum, c) => sum + c.amount, 0);

  /* ─── Render ─── */
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="animate-fadeIn">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">My Expense Claims</h1>
          <p className="text-slate-500 mt-1 text-sm">Submit and track your expense reimbursement requests</p>
        </div>
        <div className="flex items-center gap-3 animate-fadeIn" style={{ animationDelay: '100ms' }}>
          <Button onClick={() => setSubmitModal(true)} leftIcon={<Plus className="w-4 h-4" />}>
            New Claim
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Pending',  value: pending,  color: 'amber',  Icon: Clock         },
          { label: 'Approved', value: approved, color: 'green',  Icon: CheckCircle   },
          { label: 'Rejected', value: rejected, color: 'red',    Icon: XCircle       },
          { label: 'Total Approved (₹)', value: `₹${totalApproved.toLocaleString('en-IN')}`, color: 'blue', Icon: IndianRupee },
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

      {/* Claims Table */}
      <Card className="animate-fadeIn" style={{ animationDelay: '300ms' }}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">My Claims</h3>
          <div className="w-full md:w-52">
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

        {isLoading ? (
          <div className="flex items-center justify-center py-12 text-slate-400">
            <RefreshCw className="w-5 h-5 animate-spin mr-2" /> Loading...
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-slate-400">
            <Receipt className="w-10 h-10 mb-3 opacity-40" />
            <p className="font-medium">No expense claims found</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((claim) => (
              <div
                key={claim._id}
                className="flex flex-col md:flex-row md:items-center gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 hover:shadow-sm transition-all"
              >
                {/* Icon */}
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <Receipt className="w-5 h-5 text-primary" />
                </div>

                {/* Main Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-slate-900 dark:text-slate-100 truncate">{claim.title}</p>
                    <Badge variant="primary" size="sm">{claim.category}</Badge>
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
                    Date: {format(new Date(claim.expenseDate), 'dd MMM yyyy')} &nbsp;·&nbsp;
                    Submitted: {format(new Date(claim.submittedAt || claim.createdAt), 'dd MMM yyyy')}
                  </p>

                  {/* Rejection note shown prominently to employee */}
                  {claim.status === 'Rejected' && claim.rejectionReason && (
                    <div className="mt-2 flex items-start gap-2 p-2 rounded-lg bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800/30">
                      <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-xs font-semibold text-red-600 dark:text-red-400">HR Rejection Note:</p>
                        <p className="text-xs text-red-600 dark:text-red-400">{claim.rejectionReason}</p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Amount */}
                <div className="text-right shrink-0">
                  <p className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    ₹{claim.amount.toLocaleString('en-IN')}
                  </p>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0">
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
                  {claim.status === 'Rejected' && (
                    <Button size="sm" variant="outline" onClick={() => openResubmit(claim)}>
                      <RefreshCw className="w-3 h-3 mr-1" /> Resubmit
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* ── Submit New Claim Modal ── */}
      <Modal isOpen={submitModal} onClose={() => setSubmitModal(false)} title="Submit New Expense Claim" size="md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Title *"
            placeholder="e.g. Client site travel"
            value={form.title}
            onChange={(e: any) => setForm({ ...form, title: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Category *"
              value={form.category}
              onChange={(e: any) => setForm({ ...form, category: e.target.value })}
              options={CATEGORIES.map((c) => ({ value: c, label: c }))}
            />
            <Input
              label="Amount (₹) *"
              type="number"
              min="1"
              placeholder="0"
              value={form.amount}
              onChange={(e: any) => setForm({ ...form, amount: e.target.value })}
            />
          </div>
          <Input
            label="Expense Date *"
            type="date"
            value={form.expenseDate}
            onChange={(e: any) => setForm({ ...form, expenseDate: e.target.value })}
          />
          <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40">
            <div className="space-y-0.5">
              <label className="text-sm font-semibold text-slate-800 dark:text-slate-200">Reimburse with Salary</label>
              <p className="text-xs text-slate-400">If ON, this expense will be processed with your monthly salary</p>
            </div>
            <button
              type="button"
              onClick={() => setForm({ ...form, includeInPayroll: !form.includeInPayroll })}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                form.includeInPayroll ? 'bg-primary' : 'bg-slate-300 dark:bg-slate-600'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  form.includeInPayroll ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Description</label>
            <textarea
              className="w-full px-4 py-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all text-sm"
              rows={3}
              placeholder="Add any additional details..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          {/* Receipt Upload */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Receipt / Bill <span className="text-slate-400 font-normal">(PDF, JPG, PNG — max 5MB)</span>
            </label>
            <input ref={fileInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden"
              onChange={(e) => setReceiptFile(e.target.files?.[0] || null)} />
            <button type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-600 hover:border-primary hover:bg-primary/5 text-slate-500 hover:text-primary transition-all text-sm font-medium"
            >
              <Upload className="w-4 h-4" />
              {receiptFile ? receiptFile.name : 'Click to upload receipt'}
            </button>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setSubmitModal(false)}>Cancel</Button>
            <Button type="submit" isLoading={submitting}>Submit Claim</Button>
          </div>
        </form>
      </Modal>

      {/* ── Resubmit Modal ── */}
      <Modal
        isOpen={resubmitModal.open}
        onClose={() => setResubmitModal({ open: false, claim: null })}
        title="Correct & Resubmit Claim"
        size="md"
      >
        {resubmitModal.claim && (
          <div className="space-y-4">
            {/* Show HR note */}
            <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800/30">
              <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-red-600 dark:text-red-400">HR Rejection Note:</p>
                <p className="text-sm text-red-600 dark:text-red-400">{resubmitModal.claim.rejectionReason}</p>
              </div>
            </div>

            <form onSubmit={handleResubmit} className="space-y-4">
              <Input label="Title *" value={resubmitForm.title}
                onChange={(e: any) => setResubmitForm({ ...resubmitForm, title: e.target.value })} />
              <div className="grid grid-cols-2 gap-4">
                <Select label="Category *" value={resubmitForm.category}
                  onChange={(e: any) => setResubmitForm({ ...resubmitForm, category: e.target.value })}
                  options={CATEGORIES.map((c) => ({ value: c, label: c }))} />
                <Input label="Amount (₹) *" type="number" min="1" value={resubmitForm.amount}
                  onChange={(e: any) => setResubmitForm({ ...resubmitForm, amount: e.target.value })} />
              </div>
              <Input label="Expense Date *" type="date" value={resubmitForm.expenseDate}
                onChange={(e: any) => setResubmitForm({ ...resubmitForm, expenseDate: e.target.value })} />
              <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40">
                <div className="space-y-0.5">
                  <label className="text-sm font-semibold text-slate-800 dark:text-slate-200">Reimburse with Salary</label>
                  <p className="text-xs text-slate-400">If ON, this expense will be processed with your monthly salary</p>
                </div>
                <button
                  type="button"
                  onClick={() => setResubmitForm({ ...resubmitForm, includeInPayroll: !resubmitForm.includeInPayroll })}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    resubmitForm.includeInPayroll ? 'bg-primary' : 'bg-slate-300 dark:bg-slate-600'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      resubmitForm.includeInPayroll ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Description</label>
                <textarea
                  className="w-full px-4 py-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-primary transition-all"
                  rows={3}
                  value={resubmitForm.description}
                  onChange={(e) => setResubmitForm({ ...resubmitForm, description: e.target.value })}
                />
              </div>

              {/* New Receipt Upload */}
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Upload Corrected Receipt <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input ref={resubmitFileRef} type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden"
                  onChange={(e) => setResubmitFile(e.target.files?.[0] || null)} />
                <button type="button" onClick={() => resubmitFileRef.current?.click()}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-600 hover:border-primary hover:bg-primary/5 text-slate-500 hover:text-primary transition-all text-sm font-medium"
                >
                  <Upload className="w-4 h-4" />
                  {resubmitFile ? resubmitFile.name : 'Upload new receipt / bill'}
                </button>
                {resubmitModal.claim.receiptOriginalName && !resubmitFile && (
                  <p className="text-xs text-slate-400 mt-1">
                    Current: {resubmitModal.claim.receiptOriginalName}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <Button type="button" variant="ghost" onClick={() => setResubmitModal({ open: false, claim: null })}>
                  Cancel
                </Button>
                <Button type="submit" isLoading={submitting}>
                  <RefreshCw className="w-4 h-4 mr-1" /> Resubmit for Review
                </Button>
              </div>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default MyExpenses;
