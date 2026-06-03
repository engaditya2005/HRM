import { useCallback, useEffect, useState } from 'react';
import {
  Zap, Users, User, CheckCircle2, AlertCircle, SkipForward,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Button, Card, Select, Input } from '../../components/ui';
import type { Employee } from '../../types';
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

export default function GeneratePayroll() {
  const api = useApiClient();
  const { hasPermission } = useAuthStore();

  const [tab, setTab] = useState<'bulk' | 'single'>('bulk');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployees, setSelectedEmployees] = useState<string[]>([]);
  const [isLoadingEmp, setIsLoadingEmp] = useState(false);

  const [bulkForm, setBulkForm] = useState({
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
    salaryStructureId: '',
  });

  const [singleForm, setSingleForm] = useState({
    employee: '',
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
    salaryStructureId: '',
  });

  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState<{ success: number; failed: number; skipped: number; errors?: string[] } | null>(null);

  const fetchEmployees = useCallback(async () => {
    setIsLoadingEmp(true);
    try {
      const res = await api.get('/employees?limit=100&isActive=true&isOfferAccepted=true');
      const data = res.data?.data?.employees ?? res.data?.data?.data ?? res.data?.data ?? [];
      const emps = Array.isArray(data) ? data : [];
      setEmployees(emps);
      setSelectedEmployees(emps.map(e => e._id));
    } catch { /* silent */ }
    finally { setIsLoadingEmp(false); }
  }, [api]);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  const handleBulkGenerate = async () => {
    if (selectedEmployees.length === 0) {
      toast.error('Please select at least one employee!');
      return;
    }
    setIsGenerating(true);
    setResult(null);
    try {
      const payload: any = { 
        month: bulkForm.month, 
        year: bulkForm.year,
        employeeIds: selectedEmployees
      };
      if (bulkForm.salaryStructureId) payload.salaryStructureId = bulkForm.salaryStructureId;
      const res = await api.post('/payroll/bulk-generate', payload);
      const data = res.data?.data;
      setResult(data);
      toast.success(`Payroll generated! Success: ${data?.success}, Skipped: ${data?.skipped}`);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Generation failed');
    } finally { setIsGenerating(false); }
  };

  const handleSingleGenerate = async () => {
    if (!singleForm.employee) { toast.error('Select an employee'); return; }
    setIsGenerating(true);
    setResult(null);
    try {
      const payload: any = { employee: singleForm.employee, month: singleForm.month, year: singleForm.year };
      if (singleForm.salaryStructureId) payload.salaryStructureId = singleForm.salaryStructureId;
      await api.post('/payroll/generate', payload);
      setResult({ success: 1, failed: 0, skipped: 0 });
      toast.success('Payroll generated successfully!');
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Generation failed');
    } finally { setIsGenerating(false); }
  };

  if (!hasPermission('PAYROLL_GENERATE')) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">You don't have permission to generate payroll.</p>
      </div>
    );
  }



  const monthLabel = MONTHS[(tab === 'bulk' ? bulkForm : singleForm).month - 1]?.label;
  const yearVal = (tab === 'bulk' ? bulkForm : singleForm).year;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="animate-fadeIn">
        <h1 className="text-2xl font-bold text-foreground">Generate Payroll</h1>
        <p className="text-muted-foreground text-sm mt-0.5">Generate payroll for all employees or an individual</p>
      </div>

      {/* Tab Toggle */}
      <div className="flex gap-2 animate-fadeIn" style={{ animationDelay: '80ms' }}>
        {([['bulk', 'Bulk Generate', Users], ['single', 'Single Employee', User]] as const).map(([key, label, Icon]) => (
          <button
            key={key}
            onClick={() => { setTab(key); setResult(null); }}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all ${
              tab === key
                ? 'bg-primary text-primary-foreground shadow-md'
                : 'bg-muted text-muted-foreground hover:bg-muted/80'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Form */}
        <div className="lg:col-span-2 space-y-4 animate-fadeIn" style={{ animationDelay: '160ms' }}>
          <Card className="p-6 space-y-4">
            <h2 className="font-semibold text-foreground">
              {tab === 'bulk' ? 'Bulk Payroll Generation' : 'Single Employee Payroll'}
            </h2>

            {tab === 'single' && (
              <Select
                label="Employee *"
                placeholder={isLoadingEmp ? 'Loading…' : 'Select Employee'}
                options={employees.map(e => ({
                  value: e._id,
                  label: `${e.firstName} ${e.lastName} (${e.employeeId})`,
                }))}
                value={singleForm.employee}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                  setSingleForm(f => ({ ...f, employee: e.target.value }))}
              />
            )}

            <div className="grid grid-cols-2 gap-4">
              <Select
                label="Month"
                options={MONTHS}
                value={tab === 'bulk' ? bulkForm.month.toString() : singleForm.month.toString()}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                  const val = +e.target.value;
                  if (tab === 'bulk') setBulkForm(f => ({ ...f, month: val }));
                  else setSingleForm(f => ({ ...f, month: val }));
                }}
              />
              <Input
                type="number"
                label="Year"
                value={tab === 'bulk' ? bulkForm.year : singleForm.year}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                  const val = +e.target.value;
                  if (tab === 'bulk') setBulkForm(f => ({ ...f, year: val }));
                  else setSingleForm(f => ({ ...f, year: val }));
                }}
              />
            </div>



            <div className="pt-2">
              <Button
                onClick={tab === 'bulk' ? handleBulkGenerate : handleSingleGenerate}
                isLoading={isGenerating}
                className="w-full"
              >
                <Zap className="w-4 h-4 mr-2" />
                {tab === 'bulk' ? `Generate Payroll for ${monthLabel} ${yearVal}` : 'Generate Payroll'}
              </Button>
            </div>
          </Card>

          {tab === 'bulk' && (
            <Card className="p-6 space-y-4 border border-border/60 animate-fadeIn" style={{ animationDelay: '200ms' }}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border/60">
                <div>
                  <h3 className="font-semibold text-foreground text-base">Select Employees ({selectedEmployees.length} selected)</h3>
                  <p className="text-muted-foreground text-xs mt-0.5">Select the active employees you want to generate payroll for</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedEmployees(employees.map(e => e._id))}
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    Select All
                  </button>
                  <span className="text-muted-foreground/30 text-xs">|</span>
                  <button
                    type="button"
                    onClick={() => setSelectedEmployees([])}
                    className="text-xs font-semibold text-muted-foreground hover:underline"
                  >
                    Deselect All
                  </button>
                </div>
              </div>

              {isLoadingEmp ? (
                <div className="py-8 text-center text-muted-foreground text-sm animate-pulse">Loading employee list...</div>
              ) : employees.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground text-sm">No active employees found.</div>
              ) : (
                <div className="max-h-80 overflow-y-auto border border-border/60 rounded-xl divide-y divide-border/40">
                  {employees.map(emp => {
                    const isChecked = selectedEmployees.includes(emp._id);
                    const dept = typeof emp.department === 'object' && emp.department ? (emp.department as any).name : '—';
                    const desig = typeof emp.designation === 'object' && emp.designation ? (emp.designation as any).title : '—';
                    return (
                      <div
                        key={emp._id}
                        onClick={() => {
                          setSelectedEmployees(prev =>
                            isChecked ? prev.filter(id => id !== emp._id) : [...prev, emp._id]
                          );
                        }}
                        className={`flex items-center gap-3 px-4 py-3 hover:bg-muted/40 cursor-pointer transition-colors ${isChecked ? 'bg-primary/5' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {}} // handled by row onClick
                          className="rounded border-border text-primary focus:ring-primary w-4 h-4"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-foreground text-sm truncate">{emp.firstName} {emp.lastName}</p>
                          <p className="text-xs text-muted-foreground truncate">{emp.employeeId} • {desig}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-muted text-muted-foreground">
                            {dept}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          )}

          {/* Result */}
          {result && (
            <Card className="p-5 animate-fadeIn border border-border/60">
              <h3 className="font-semibold text-foreground mb-4">Generation Result</h3>
              <div className="grid grid-cols-3 gap-4 mb-4">
                {[
                  { label: 'Success', value: result.success, icon: CheckCircle2, color: 'text-emerald-500 bg-emerald-500/10' },
                  { label: 'Skipped', value: result.skipped, icon: SkipForward, color: 'text-amber-500 bg-amber-500/10' },
                  { label: 'Failed', value: result.failed, icon: AlertCircle, color: 'text-red-500 bg-red-500/10' },
                ].map(({ label, value, icon: Icon, color }) => (
                  <div key={label} className={`rounded-xl p-4 flex flex-col items-center gap-2 ${color.split(' ')[1]}`}>
                    <Icon className={`w-6 h-6 ${color.split(' ')[0]}`} />
                    <p className={`text-2xl font-bold ${color.split(' ')[0]}`}>{value}</p>
                    <p className="text-xs text-muted-foreground font-semibold">{label}</p>
                  </div>
                ))}
              </div>
              {result.errors && result.errors.length > 0 && (
                <div className="bg-red-500/5 border border-red-500/20 rounded-lg p-3">
                  <p className="text-sm font-semibold text-red-500 mb-2">Errors:</p>
                  <ul className="space-y-1">
                    {result.errors.map((err, i) => (
                      <li key={i} className="text-xs text-muted-foreground">• {err}</li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          )}
        </div>

        {/* Info Panel */}
        <div className="space-y-4 animate-fadeIn" style={{ animationDelay: '240ms' }}>
          <Card className="p-5 space-y-4 border border-border/60">
            <h3 className="font-semibold text-foreground">How It Works</h3>
            {[
              { step: '1', title: 'Salary Structure', desc: 'System picks the salary structure (or uses default)' },
              { step: '2', title: 'Attendance Data', desc: 'Fetches present days, leaves & LOP for the month' },
              { step: '3', title: 'Gross Calculation', desc: 'Basic + HRA + DA + Allowances' },
              { step: '4', title: 'Deductions', desc: 'PF + ESI + Professional Tax + TDS' },
              { step: '5', title: 'Net Salary', desc: 'Gross − Deductions − LOP deduction' },
            ].map((item, i) => (
              <div key={i} className="flex gap-3">
                <div className="w-6 h-6 rounded-full bg-primary/20 text-primary text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {item.step}
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">{item.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
                </div>
              </div>
            ))}
          </Card>

          <Card className="p-5 border border-amber-500/20 bg-amber-500/5">
            <p className="text-sm font-semibold text-amber-600 mb-2">⚠ Important Notes</p>
            <ul className="text-xs text-muted-foreground space-y-1.5">
              <li>• Payroll for a month can only be generated once per employee</li>
              <li>• Already-generated payrolls will be skipped automatically</li>
              <li>• Employee must have a valid salary set</li>
              <li>• Attendance data must be complete before generating</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
