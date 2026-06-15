import { useCallback, useEffect, useState } from 'react';
import { Download, Eye, FileText, IndianRupee, Calendar } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button, Card, Select, Modal } from '../../components/ui';
import type { Payroll } from '../../types';
import { useApiClient } from '../../hooks/useApiClient';

const MONTHS = [
  { value: '1', label: 'January' }, { value: '2', label: 'February' },
  { value: '3', label: 'March' },   { value: '4', label: 'April' },
  { value: '5', label: 'May' },     { value: '6', label: 'June' },
  { value: '7', label: 'July' },    { value: '8', label: 'August' },
  { value: '9', label: 'September' },{ value: '10', label: 'October' },
  { value: '11', label: 'November' },{ value: '12', label: 'December' },
];

const YEARS = Array.from({ length: 5 }, (_, i) => {
  const y = new Date().getFullYear() - i;
  return { value: y.toString(), label: y.toString() };
});

const fmt = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

const STATUS_STYLES: Record<string, string> = {
  Paid: 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/30',
  Processing: 'bg-blue-500/15 text-blue-600 border border-blue-500/30',
  Pending: 'bg-amber-500/15 text-amber-600 border border-amber-500/30',
};

export default function Payslips() {
  const api = useApiClient();
  const [payslips, setPayslips] = useState<Payroll[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [yearFilter, setYearFilter] = useState(new Date().getFullYear().toString());
  const [viewModal, setViewModal] = useState(false);
  const [selected, setSelected] = useState<Payroll | null>(null);

  const fetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await api.get(`/payroll/my?year=${yearFilter}`);
      const data = res.data?.data?.data ?? res.data?.data ?? [];
      setPayslips(Array.isArray(data) ? data : []);
    } catch (e: any) {
      // 404 = no employee profile linked to this user (e.g. admin accounts)
      // Show empty state silently instead of error toast
      if (e.response?.status === 404) {
        setPayslips([]);
      } else {
        toast.error('Failed to fetch payslips');
      }
    } finally { setIsLoading(false); }
  }, [api, yearFilter]);

  useEffect(() => { fetch(); }, [fetch]);

  const handleDownload = async (p: Payroll) => {
    const tid = toast.loading('Generating PDF…');
    try {
      const res = await api.get(`/payroll/${p._id}/payslip`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `Payslip_${MONTHS[p.month - 1]?.label}_${p.year}.pdf`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Downloaded!', { id: tid });
    } catch { toast.error('Failed to download', { id: tid }); }
  };

  const totalNet = payslips.reduce((s, p) => s + p.netSalary, 0);
  const paidCount = payslips.filter(p => p.paymentStatus === 'Paid').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between animate-fadeIn">
        <div>
          <h1 className="text-2xl font-bold text-foreground">My Payslips</h1>
          <p className="text-muted-foreground text-sm mt-0.5">View and download your salary slips</p>
        </div>
        <Select
          label=""
          options={YEARS}
          value={yearFilter}
          onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setYearFilter(e.target.value)}
        />
      </div>

      {/* Summary Cards */}
      {!isLoading && payslips.length > 0 && (
        <div className="grid grid-cols-3 gap-4 animate-fadeIn" style={{ animationDelay: '80ms' }}>
          {[
            { label: 'Total Payslips', value: payslips.length, icon: FileText, color: 'text-blue-500 bg-blue-500/10' },
            { label: 'Total Earned', value: fmt(totalNet), icon: IndianRupee, color: 'text-emerald-500 bg-emerald-500/10', large: true },
            { label: 'Paid', value: paidCount, icon: Calendar, color: 'text-primary bg-primary/10' },
          ].map(({ label, value, icon: Icon, color, large }) => (
            <Card key={label} className="p-4 flex items-center gap-3 border border-border/60">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color.split(' ')[1]}`}>
                <Icon className={`w-5 h-5 ${color.split(' ')[0]}`} />
              </div>
              <div>
                <p className={`font-bold ${large ? 'text-lg' : 'text-2xl'} text-foreground`}>{value}</p>
                <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">{label}</p>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Payslip Timeline */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-20 rounded-xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : payslips.length === 0 ? (
        <Card className="p-16 text-center animate-fadeIn">
          <FileText className="w-12 h-12 mx-auto mb-4 text-muted-foreground/30" />
          <h3 className="font-semibold text-foreground">No Payslips Found</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Your payslips will appear here once payroll is processed for your employee profile.
          </p>
        </Card>
      ) : (
        <div className="space-y-3 animate-fadeIn" style={{ animationDelay: '160ms' }}>
          {payslips.map((p, i) => {
            const status = p.paymentStatus || 'Pending';
            return (
              <Card
                key={p._id}
                className="animate-fadeIn hover:border-primary/30 transition-all border border-border/60"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <div className="px-5 py-4 flex items-center gap-4">
                  {/* Month Icon */}
                  <div className="w-14 h-14 rounded-2xl bg-primary/10 flex flex-col items-center justify-center shrink-0 border border-primary/20">
                    <span className="text-primary text-xs font-bold uppercase">{MONTHS[p.month - 1]?.label?.slice(0, 3)}</span>
                    <span className="text-primary text-sm font-bold">{p.year}</span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-foreground">{MONTHS[p.month - 1]?.label} {p.year}</p>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${STATUS_STYLES[status] || STATUS_STYLES.Pending}`}>
                        {status}
                      </span>
                    </div>
                    <div className="flex gap-4 mt-1 text-sm text-muted-foreground">
                      <span>Net: <strong className="text-primary">{fmt(p.netSalary)}</strong></span>
                      {p.paymentDate && (
                        <span>Paid: {new Date(p.paymentDate).toLocaleDateString('en-IN')}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => { setSelected(p); setViewModal(true); }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-sm hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                    >
                      <Eye className="w-4 h-4" /> View
                    </button>
                    <button
                      onClick={() => handleDownload(p)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-sm hover:opacity-90 transition-opacity font-semibold"
                    >
                      <Download className="w-4 h-4" /> PDF
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* View Modal */}
      {selected && (
        <Modal isOpen={viewModal} onClose={() => { setViewModal(false); setSelected(null); }} title={`Payslip — ${MONTHS[selected.month - 1]?.label} ${selected.year}`} size="lg">
          <div className="space-y-5">
            <div className="rounded-xl bg-primary/10 border border-primary/20 p-4 flex justify-between items-center">
              <div>
                <p className="text-sm text-muted-foreground">Net Salary</p>
                <p className="text-3xl font-bold text-primary">{fmt(selected.netSalary)}</p>
              </div>
              <span className={`px-3 py-1 rounded-full text-sm font-semibold ${STATUS_STYLES[selected.paymentStatus || 'Pending'] || STATUS_STYLES.Pending}`}>
                {selected.paymentStatus || 'Pending'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-5">
              <div className="space-y-2 text-sm">
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">Earnings</p>
                {[['Basic Salary', selected.basicSalary],['HRA', selected.hra],['DA', selected.da],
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
              <div className="space-y-2 text-sm">
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">Deductions</p>
                {[['PF', selected.pf],['ESI', selected.esi],['Prof. Tax', selected.professionalTax],
                  ['TDS', selected.tds],['LOP/Other', selected.otherDeductions]].filter(([,v])=>v).map(([k,v])=>(
                  <div key={String(k)} className="flex justify-between">
                    <span className="text-muted-foreground">{k}</span>
                    <span className="font-medium text-red-500">-{fmt(Number(v))}</span>
                  </div>
                ))}
                <div className="flex justify-between font-bold pt-2 border-t border-border text-red-500">
                  <span>Total</span><span>-{fmt(selected.totalDeductions)}</span>
                </div>
              </div>
            </div>
            {selected.totalWorkingDays && (
              <div className="grid grid-cols-5 gap-3 text-center text-sm">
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
            <div className="flex justify-end gap-3 pt-2 border-t border-border">
              <Button variant="outline" onClick={() => handleDownload(selected)}>
                <Download className="w-4 h-4 mr-2" /> Download PDF
              </Button>
              <Button onClick={() => { setViewModal(false); setSelected(null); }}>Close</Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
