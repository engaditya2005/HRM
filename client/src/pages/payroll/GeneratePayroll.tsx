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
  { value: '3', label: 'March' }, { value: '4', label: 'April' },
  { value: '5', label: 'May' }, { value: '6', label: 'June' },
  { value: '7', label: 'July' }, { value: '8', label: 'August' },
  { value: '9', label: 'September' }, { value: '10', label: 'October' },
  { value: '11', label: 'November' }, { value: '12', label: 'December' },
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
  const [generatedEmployeeIds, setGeneratedEmployeeIds] = useState<Set<string>>(new Set());
  const [searchTerm, setSearchTerm] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [genPage, setGenPage] = useState(1);

  const fetchEmployees = useCallback(async () => {
    setIsLoadingEmp(true);
    try {
      const res = await api.get('/employees?limit=1000&isActive=true&isOfferAccepted=true');
      const data = res.data?.data?.employees ?? res.data?.data?.data ?? res.data?.data ?? [];
      const emps = Array.isArray(data) ? data : [];
      setEmployees(emps);
      setSelectedEmployees(emps.map(e => e._id));
    } catch { /* silent */ }
    finally { setIsLoadingEmp(false); }
  }, [api]);

  const fetchGeneratedPayrolls = useCallback(async (month: number, year: number) => {
    try {
      const res = await api.get(`/payroll?month=${month}&year=${year}&limit=1000`);
      const payrolls = res.data?.data?.payrolls ?? res.data?.data?.data ?? res.data?.data ?? [];
      const ids = new Set<string>(
        (Array.isArray(payrolls) ? payrolls : []).map((p: any) => {
          const emp = p.employee;
          return typeof emp === 'object' ? emp._id : emp;
        }).filter(Boolean)
      );
      setGeneratedEmployeeIds(ids);
    } catch { /* silent */ }
  }, [api]);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  useEffect(() => {
    fetchGeneratedPayrolls(bulkForm.month, bulkForm.year);
  }, [fetchGeneratedPayrolls, bulkForm.month, bulkForm.year]);

  useEffect(() => {
    setGenPage(1);
  }, [bulkForm.month, bulkForm.year, searchTerm, deptFilter]);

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

  const pendingEmps = employees.filter(e => !generatedEmployeeIds.has(e._id));
  const generatedEmps = employees.filter(e => generatedEmployeeIds.has(e._id));

  const filteredPendingEmps = pendingEmps.filter(emp => {
    const nameStr = `${emp.firstName} ${emp.lastName} ${emp.employeeId}`.toLowerCase();
    const matchesSearch = nameStr.includes(searchTerm.toLowerCase());
    const deptName = typeof emp.department === 'object' && emp.department ? (emp.department as any).name : '—';
    const matchesDept = !deptFilter || deptName === deptFilter;
    return matchesSearch && matchesDept;
  });

  const filteredGeneratedEmps = generatedEmps.filter(emp => {
    const nameStr = `${emp.firstName} ${emp.lastName} ${emp.employeeId}`.toLowerCase();
    const matchesSearch = nameStr.includes(searchTerm.toLowerCase());
    const deptName = typeof emp.department === 'object' && emp.department ? (emp.department as any).name : '—';
    const matchesDept = !deptFilter || deptName === deptFilter;
    return matchesSearch && matchesDept;
  });

  const genPerPage = 10;
  const totalGenPages = Math.ceil(filteredGeneratedEmps.length / genPerPage);
  const displayedGenEmps = filteredGeneratedEmps.slice((genPage - 1) * genPerPage, genPage * genPerPage);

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
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all ${tab === key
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
            <>
              <Card className="p-6 space-y-4 border border-border/60 animate-fadeIn" style={{ animationDelay: '200ms' }}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border/60">
                  <div>
                    <h3 className="font-semibold text-foreground text-base">Select Employees ({selectedEmployees.length} selected)</h3>
                    <p className="text-muted-foreground text-xs mt-0.5">Select the active employees you want to generate payroll for</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const filteredIds = filteredPendingEmps.map(e => e._id);
                        setSelectedEmployees(prev => {
                          const next = [...prev];
                          filteredIds.forEach(id => {
                            if (!next.includes(id)) next.push(id);
                          });
                          return next;
                        });
                      }}
                      className="text-xs font-semibold text-primary hover:underline"
                    >
                      Select All
                    </button>
                    <span className="text-muted-foreground/30 text-xs">|</span>
                    <button
                      type="button"
                      onClick={() => {
                        const filteredIds = filteredPendingEmps.map(e => e._id);
                        setSelectedEmployees(prev => prev.filter(id => !filteredIds.includes(id)));
                      }}
                      className="text-xs font-semibold text-muted-foreground hover:underline"
                    >
                      Deselect All
                    </button>
                  </div>
                </div>

                {/* Filters row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <input
                    type="text"
                    placeholder="🔍 Search employee name or ID..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="px-3 py-2 text-sm border border-border/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 bg-background"
                  />
                  <select
                    value={deptFilter}
                    onChange={(e) => setDeptFilter(e.target.value)}
                    className="px-3 py-2 text-sm border border-border/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 bg-background text-foreground"
                  >
                    <option value=""> All Departments</option>
                    {Array.from(
                      new Set(
                        employees
                          .map(emp => typeof emp.department === 'object' && emp.department ? (emp.department as any).name : '')
                          .filter(Boolean)
                      )
                    ).sort().map(dept => (
                      <option key={dept} value={dept}>{dept}</option>
                    ))}
                  </select>
                </div>

                {isLoadingEmp ? (
                  <div className="py-8 text-center text-muted-foreground text-sm animate-pulse">Loading employee list...</div>
                ) : employees.length === 0 ? (
                  <div className="py-8 text-center text-muted-foreground text-sm">No active employees found.</div>
                ) : (
                  <div className="max-h-80 overflow-y-auto border border-border/60 rounded-xl divide-y divide-border/40">
                    {filteredPendingEmps.length === 0 && (
                      <div className="py-5 text-center text-sm text-muted-foreground">
                        No matching pending employees found.
                      </div>
                    )}
                    {filteredPendingEmps.map(emp => {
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
                            onChange={() => { }}
                            className="rounded border-border text-primary focus:ring-primary w-4 h-4"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-foreground text-sm truncate">{emp.firstName} {emp.lastName}</p>
                            <p className="text-xs text-muted-foreground truncate">{emp.employeeId} • {desig}</p>
                          </div>
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-muted text-muted-foreground shrink-0">
                            {dept}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>

              {/* Already Generated — separate card outside the selection box */}
              {filteredGeneratedEmps.length > 0 && (
                <Card className="p-5 border border-emerald-500/20 bg-emerald-500/5 animate-fadeIn">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      <h3 className="font-semibold text-emerald-700 text-sm">
                        Already Generated ({filteredGeneratedEmps.length})
                      </h3>
                      <span className="text-xs text-emerald-600/70 ml-1">— These will be skipped automatically</span>
                    </div>

                    {/* Pagination Controls */}
                    {totalGenPages > 1 && (
                      <div className="flex items-center gap-1.5 self-end sm:self-auto">
                        <button
                          type="button"
                          disabled={genPage === 1}
                          onClick={() => setGenPage(prev => Math.max(prev - 1, 1))}
                          className="px-2 py-1 text-xs font-semibold rounded bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        >
                          Prev
                        </button>
                        <span className="text-xs text-emerald-700 font-medium">
                          Page {genPage} of {totalGenPages}
                        </span>
                        <button
                          type="button"
                          disabled={genPage === totalGenPages}
                          onClick={() => setGenPage(prev => Math.min(prev + 1, totalGenPages))}
                          className="px-2 py-1 text-xs font-semibold rounded bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        >
                          Next
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="space-y-1">
                    {displayedGenEmps.map(emp => {
                      const dept = typeof emp.department === 'object' && emp.department ? (emp.department as any).name : '—';
                      const desig = typeof emp.designation === 'object' && emp.designation ? (emp.designation as any).title : '—';
                      return (
                        <div key={emp._id} className="flex items-center gap-3 px-3 py-2 rounded-lg bg-white/50 dark:bg-black/10">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          <div className="flex-1 min-w-0">
                            <span className="font-semibold text-foreground text-sm">{emp.firstName} {emp.lastName}</span>
                            <span className="text-xs text-muted-foreground ml-2">{emp.employeeId} • {desig}</span>
                          </div>
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-muted text-muted-foreground shrink-0">
                            {dept}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              )}
            </>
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
