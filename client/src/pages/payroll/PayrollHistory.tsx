import { useCallback, useEffect, useState } from 'react';
import { Download, Eye, CheckCircle, CreditCard, IndianRupee, Filter } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button, Card, Select, Input, Modal } from '../../components/ui';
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

const STATUS_STYLES: Record<string, string> = {
  Paid: 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/30',
  Processing: 'bg-blue-500/15 text-blue-600 border border-blue-500/30',
  Pending: 'bg-amber-500/15 text-amber-600 border border-amber-500/30',
  Failed: 'bg-red-500/15 text-red-600 border border-red-500/30',
};

export default function PayrollHistory() {
  const api = useApiClient();
  const { hasRole } = useAuthStore();

  const [payrolls, setPayrolls] = useState<Payroll[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [viewModal, setViewModal] = useState(false);
  const [selected, setSelected] = useState<Payroll | null>(null);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [filters, setFilters] = useState({
    month: 0, // 0 = all months
    year: new Date().getFullYear(),
    status: '',
  });

  const fetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        year: filters.year.toString(),
        page: page.toString(),
        limit: '15',
        ...(filters.month > 0 && { month: filters.month.toString() }),
        ...(filters.status && { paymentStatus: filters.status }),
      });
      const res = await api.get(`/payroll?${params}`);
      const data = res.data?.data?.payrolls ?? res.data?.data?.data ?? res.data?.data ?? [];
      setPayrolls(Array.isArray(data) ? data : []);
      setTotal(res.data?.data?.total ?? data.length);
      setTotalPages(res.data?.data?.totalPages ?? 1);
    } catch { toast.error('Failed to fetch payroll history'); }
    finally { setIsLoading(false); }
  }, [api, filters, page]);

  useEffect(() => { fetch(); }, [fetch]);

  const handleDownload = async (p: Payroll) => {
    const tid = toast.loading('Generating PDF…');
    try {
      const res = await api.get(`/payroll/${p._id}/payslip`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      const emp = typeof p.employee === 'object' ? p.employee as Employee : null;
      a.href = url;
      a.download = `Payslip_${emp?.firstName}_${MONTHS[p.month - 1]?.label}_${p.year}.pdf`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Downloaded!', { id: tid });
    } catch { toast.error('Failed', { id: tid }); }
  };

  const handleMarkPaid = async (p: Payroll) => {
    try {
      await api.patch(`/payroll/${p._id}/paid`, { paymentMethod: 'Bank Transfer' });
      toast.success('Marked as paid!');
      fetch();
    } catch { toast.error('Failed'); }
  };

  const handleApprove = async (p: Payroll) => {
    try {
      await api.patch(`/payroll/${p._id}/approve`);
      toast.success('Approved!');
      fetch();
    } catch { toast.error('Failed'); }
  };

  // Group payrolls by month-year for history view
  const grouped = payrolls.reduce<Record<string, Payroll[]>>((acc, p) => {
    const key = `${MONTHS[p.month - 1]?.label} ${p.year}`;
    if (!acc[key]) acc[key] = [];
    acc[key].push(p);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between animate-fadeIn">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Payroll History</h1>
          <p className="text-muted-foreground text-sm mt-0.5">{total} total records</p>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4 animate-fadeIn" style={{ animationDelay: '80ms' }}>
        <div className="flex flex-wrap gap-3 items-end">
          <Filter className="w-4 h-4 text-muted-foreground self-center mb-1" />
          <div className="min-w-[130px]">
            <Select
              label="Month"
              placeholder="All Months"
              options={MONTHS}
              value={filters.month > 0 ? filters.month.toString() : ''}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                setFilters(f => ({ ...f, month: +e.target.value }))
              }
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
          <Button variant="outline" onClick={() => { setFilters({ month: 0, year: new Date().getFullYear(), status: '' }); setPage(1); }}>
            Reset
          </Button>
        </div>
      </Card>

      {/* Payroll Records */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-16 rounded-xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : payrolls.length === 0 ? (
        <Card className="p-16 text-center animate-fadeIn">
          <IndianRupee className="w-12 h-12 mx-auto mb-4 text-muted-foreground/30" />
          <h3 className="font-semibold text-foreground">No Payroll Records</h3>
          <p className="text-sm text-muted-foreground mt-1">No payroll records found for the selected filters.</p>
        </Card>
      ) : (
        <div className="space-y-6 animate-fadeIn" style={{ animationDelay: '240ms' }}>
          {Object.entries(grouped).map(([period, records]) => (
            <Card key={period} className="overflow-hidden border border-border/60">
              <div className="px-5 py-3.5 bg-muted/40 border-b border-border/40 flex items-center justify-between">
                <h3 className="font-semibold text-foreground">{period}</h3>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="text-emerald-600 font-semibold">
                    {records.filter(r => r.paymentStatus === 'Paid').length} Paid
                  </span>
                  <span className="text-amber-600 font-semibold">
                    {records.filter(r => r.paymentStatus === 'Pending').length} Pending
                  </span>
                  <span className="font-bold text-foreground">
                    Net: {fmt(records.reduce((s, r) => s + r.netSalary, 0))}
                  </span>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-muted-foreground uppercase tracking-wider border-b border-border/30">
                      <th className="px-5 py-2.5 text-left font-semibold">Employee</th>
                      <th className="px-5 py-2.5 text-right font-semibold">Gross</th>
                      <th className="px-5 py-2.5 text-right font-semibold">Deductions</th>
                      <th className="px-5 py-2.5 text-right font-semibold">Net Salary</th>
                      <th className="px-5 py-2.5 text-center font-semibold">Status</th>
                      <th className="px-5 py-2.5 text-center font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30">
                    {records.map(p => {
                      const emp = typeof p.employee === 'object' ? p.employee as Employee : null;
                      const status = p.paymentStatus || 'Pending';
                      return (
                        <tr key={p._id} className="hover:bg-muted/30 transition-colors">
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-2.5">
                              <div className="w-7 h-7 rounded-full bg-primary/15 text-primary text-xs font-bold flex items-center justify-center shrink-0">
                                {emp?.firstName?.[0]}{emp?.lastName?.[0]}
                              </div>
                              <div>
                                <p className="font-medium text-foreground">{emp?.firstName} {emp?.lastName}</p>
                                <p className="text-xs text-muted-foreground">{emp?.employeeId}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-3 text-right font-semibold text-foreground">{fmt(p.grossEarnings ?? p.grossSalary ?? 0)}</td>
                          <td className="px-5 py-3 text-right text-red-500">{fmt(p.totalDeductions)}</td>
                          <td className="px-5 py-3 text-right text-primary font-bold">{fmt(p.netSalary)}</td>
                          <td className="px-5 py-3 text-center">
                            <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${STATUS_STYLES[status] || STATUS_STYLES.Pending}`}>
                              {status}
                            </span>
                          </td>
                          <td className="px-5 py-3">
                            <div className="flex items-center justify-center gap-1">
                              <button onClick={() => { setSelected(p); setViewModal(true); }} className="p-1.5 rounded hover:bg-blue-500/10 text-blue-500" title="View">
                                <Eye className="w-4 h-4" />
                              </button>
                              <button onClick={() => handleDownload(p)} className="p-1.5 rounded hover:bg-muted text-muted-foreground" title="Download">
                                <Download className="w-4 h-4" />
                              </button>
                              {((status === 'Pending' || (status as string) === 'Draft')) && hasRole('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN', 'HR') && (
                                <button onClick={() => handleApprove(p)} className="p-1.5 rounded hover:bg-emerald-500/10 text-emerald-500" title="Approve">
                                  <CheckCircle className="w-4 h-4" />
                                </button>
                              )}
                              {status === 'Processing' && hasRole('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN', 'HR') && (
                                <button onClick={() => handleMarkPaid(p)} className="p-1.5 rounded hover:bg-primary/10 text-primary" title="Mark Paid">
                                  <CreditCard className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button variant="outline" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
            Previous
          </Button>
          <span className="text-sm text-muted-foreground px-3">
            Page {page} of {totalPages}
          </span>
          <Button variant="outline" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
            Next
          </Button>
        </div>
      )}

      {/* View Modal */}
      {selected && (
        <Modal isOpen={viewModal} onClose={() => { setViewModal(false); setSelected(null); }} title="Payslip Details" size="lg">
          {(() => {
            const emp = typeof selected.employee === 'object' ? selected.employee as Employee : null;
            return (
              <div className="space-y-5">
                <div className="flex justify-between pb-4 border-b border-border">
                  <div>
                    <h4 className="font-bold text-foreground text-lg">{emp?.firstName} {emp?.lastName}</h4>
                    <p className="text-sm text-muted-foreground">{emp?.employeeId}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Period</p>
                    <p className="font-bold">{MONTHS[selected.month - 1]?.label} {selected.year}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-muted-foreground uppercase">Earnings</p>
                    {[['Basic', selected.basicSalary],['HRA', selected.hra],['DA', selected.da],
                      ['Conveyance', selected.conveyanceAllowance],['Medical', selected.medicalAllowance],
                      ['Special', selected.specialAllowance]].filter(([,v])=>v).map(([k,v])=>(
                      <div key={String(k)} className="flex justify-between">
                        <span className="text-muted-foreground">{k}</span>
                        <span className="font-medium">{fmt(Number(v))}</span>
                      </div>
                    ))}
                    <div className="flex justify-between font-bold pt-2 border-t border-border text-emerald-500">
                      <span>Gross</span><span>{fmt(selected.grossEarnings ?? selected.grossSalary ?? 0)}</span>
                    </div>
                    {selected.expenseReimbursement ? (
                      <div className="flex justify-between font-semibold text-emerald-600">
                        <span>Reimbursement</span><span>{fmt(selected.expenseReimbursement)}</span>
                      </div>
                    ) : null}
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-muted-foreground uppercase">Deductions</p>
                    {[['PF', selected.pf],['ESI', selected.esi],['Prof. Tax', selected.professionalTax],
                      ['TDS', selected.tds],['LOP/Other', selected.otherDeductions]].filter(([,v])=>v).map(([k,v])=>(
                      <div key={String(k)} className="flex justify-between">
                        <span className="text-muted-foreground">{k}</span>
                        <span className="font-medium text-red-500">-{fmt(Number(v))}</span>
                      </div>
                    ))}
                    <div className="flex justify-between font-bold pt-2 border-t border-border text-red-500">
                      <span>Total Deductions</span><span>-{fmt(selected.totalDeductions)}</span>
                    </div>
                  </div>
                </div>
                {selected.totalWorkingDays && (
                  <div className="grid grid-cols-5 gap-3 text-center text-sm border-t border-border pt-4">
                    {[
                      { label: 'Working Days', value: selected.totalWorkingDays },
                      { label: 'Days Worked', value: selected.daysWorked },
                      { label: 'Paid Leaves', value: selected.paidLeaves },
                      { label: 'LOP Days', value: selected.lop },
                      {
                        label: 'Week Offs',
                        value: Math.max(0, Number((selected.totalWorkingDays - ((selected.daysWorked ?? 0) + (selected.paidLeaves ?? 0) + (selected.lop ?? 0) + (selected.holidays ?? 0))).toFixed(1))),
                      },
                    ].map(item => (
                      <div key={item.label} className="bg-muted/50 rounded-lg p-2.5">
                        <p className="font-bold text-foreground text-lg">{item.value ?? '-'}</p>
                        <p className="text-xs text-muted-foreground">{item.label}</p>
                      </div>
                    ))}
                  </div>
                )}
                <div className="rounded-xl bg-primary/10 border border-primary/30 p-4 flex justify-between items-center">
                  <span className="font-bold">Net Salary</span>
                  <span className="text-2xl font-bold text-primary">{fmt(selected.netSalary)}</span>
                </div>
                <div className="flex justify-end gap-3">
                  <Button variant="outline" onClick={() => handleDownload(selected)}>
                    <Download className="w-4 h-4 mr-2" /> Download PDF
                  </Button>
                  <Button onClick={() => { setViewModal(false); setSelected(null); }}>Close</Button>
                </div>
              </div>
            );
          })()}
        </Modal>
      )}
    </div>
  );
}
