import { useState, useEffect } from 'react';
import { Modal, Button, Input } from '../../components/ui';
import { useApiClient } from '../../hooks/useApiClient';
import toast from 'react-hot-toast';

interface LeaveBalanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  employeeId: string | null;
  employeeName: string;
}

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

const FULL_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export const LeaveBalanceModal = ({ isOpen, onClose, employeeId, employeeName }: LeaveBalanceModalProps) => {
  const api = useApiClient();
  const [balances, setBalances] = useState<any[]>([]);
  const [monthlyUsage, setMonthlyUsage] = useState<Record<string, number[]>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTotalValue, setEditTotalValue] = useState<number>(0);
  const [editCapValue, setEditCapValue] = useState<string>('');
  const [editMonthCapsValue, setEditMonthCapsValue] = useState<string[]>(new Array(12).fill(''));
  const [expandedType, setExpandedType] = useState<string | null>(null);

  // Apply leave form state
  const [applyForm, setApplyForm] = useState<{
    leaveTypeId: string;
    leaveTypeName: string;
    monthIdx: number;
  } | null>(null);
  const [applyStartDate, setApplyStartDate] = useState('');
  const [applyEndDate, setApplyEndDate] = useState('');
  const [applyReason, setApplyReason] = useState('');
  const [applyReplaceLWP, setApplyReplaceLWP] = useState(true);
  const [applyAutoApprove, setApplyAutoApprove] = useState(true);
  const [isApplying, setIsApplying] = useState(false);

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth();

  useEffect(() => {
    if (isOpen && employeeId) {
      fetchBalances();
      fetchMonthlyUsage();
      setApplyForm(null);
    }
  }, [isOpen, employeeId]);

  const fetchBalances = async () => {
    setIsLoading(true);
    try {
      const res = await api.get(`/leaves/balance/employee/${employeeId}`);
      setBalances(res.data.data || []);
    } catch (error) {
      toast.error('Failed to fetch leave balances');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchMonthlyUsage = async () => {
    try {
      const res = await api.get(`/leaves?employee=${employeeId}&limit=200&startDate=${currentYear}-01-01&endDate=${currentYear}-12-31`);
      const responseData = res.data.data || {};
      const leaves = responseData.leaves || responseData || [];

      const usage: Record<string, number[]> = {};

      for (const leave of leaves) {
        if (leave.status !== 'Approved' && leave.status !== 'Pending') continue;

        const ltId = typeof leave.leaveType === 'object'
          ? leave.leaveType?._id
          : leave.leaveType;

        if (!ltId) continue;
        if (!usage[ltId]) usage[ltId] = new Array(12).fill(0);

        const startDate = new Date(leave.startDate);
        const endDate = new Date(leave.endDate);

        for (
          let d = new Date(startDate);
          d <= endDate;
          d.setDate(d.getDate() + 1)
        ) {
          if (d.getFullYear() === currentYear) {
            const monthIdx = d.getMonth();
            usage[ltId][monthIdx] += leave.isHalfDay ? 0.5 : 1;
          }
        }
        if (leave.isHalfDay) {
          // half day already counted 0.5 correctly in loop
        }
      }

      setMonthlyUsage(usage);
    } catch (error) {
      console.warn('Failed to fetch monthly usage', error);
    }
  };

  const handleUpdate = async (balanceId: string) => {
    try {
      const payload: any = { totalLeaves: editTotalValue };
      if (editCapValue === '' || editCapValue === null) {
        payload.monthlyCap = null;
      } else {
        const parsed = Number(editCapValue);
        if (!isNaN(parsed) && parsed >= 0) {
          payload.monthlyCap = parsed;
        }
      }

      const monthWiseCaps = editMonthCapsValue.map(v => {
        if (v === '' || v === null) return null;
        const parsed = Number(v);
        return (!isNaN(parsed) && parsed >= 0) ? parsed : null;
      });
      payload.monthWiseCaps = monthWiseCaps;

      await api.patch(`/leaves/balance/${balanceId}`, payload);
      toast.success('Leave balance updated successfully');
      setEditingId(null);
      fetchBalances();
    } catch (error) {
      toast.error('Failed to update leave balance');
    }
  };

  const startEdit = (bal: any) => {
    setEditingId(bal._id);
    setEditTotalValue(bal.totalLeaves);
    setEditCapValue(bal.monthlyCap != null ? String(bal.monthlyCap) : '');

    const initialCaps = new Array(12).fill('');
    if (bal.monthWiseCaps && bal.monthWiseCaps.length === 12) {
      for (let i = 0; i < 12; i++) {
        if (bal.monthWiseCaps[i] != null) {
          initialCaps[i] = String(bal.monthWiseCaps[i]);
        }
      }
    }
    setEditMonthCapsValue(initialCaps);
    setExpandedType(getLeaveTypeId(bal)); // Auto expand to show inputs
  };

  const handleMonthCapChange = (idx: number, value: string) => {
    const newCaps = [...editMonthCapsValue];
    newCaps[idx] = value;
    setEditMonthCapsValue(newCaps);
  };

  const getLeaveTypeId = (bal: any) => {
    return typeof bal.leaveType === 'object' ? bal.leaveType?._id : bal.leaveType;
  };

  const getMonthUsage = (bal: any): number[] => {
    const ltId = getLeaveTypeId(bal);
    return monthlyUsage[ltId] || new Array(12).fill(0);
  };

  const getTotalMonthUsage = (bal: any): number => {
    return getMonthUsage(bal).reduce((a, b) => a + b, 0);
  };

  // Open apply leave form for a specific month
  const openApplyForm = (bal: any, monthIdx: number) => {
    const ltId = getLeaveTypeId(bal);
    const ltName = bal.leaveType?.name || 'Leave';

    // Default dates: first and last of that month
    const year = currentYear;
    const firstDay = `${year}-${String(monthIdx + 1).padStart(2, '0')}-01`;
    const lastDay = new Date(year, monthIdx + 1, 0).getDate();
    const lastDayStr = `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

    setApplyForm({ leaveTypeId: ltId, leaveTypeName: ltName, monthIdx });
    setApplyStartDate(firstDay);
    setApplyEndDate(firstDay);
    setApplyReason(`${ltName} granted by admin for ${FULL_MONTHS[monthIdx]} ${year}`);
    setApplyReplaceLWP(true);
    setApplyAutoApprove(true);
  };

  const handleApplyLeave = async () => {
    if (!applyForm || !employeeId) return;

    if (!applyStartDate || !applyEndDate) {
      toast.error('Please select start and end dates');
      return;
    }

    setIsApplying(true);
    try {
      await api.post(`/leaves/admin/apply/${employeeId}`, {
        leaveType: applyForm.leaveTypeId,
        startDate: applyStartDate,
        endDate: applyEndDate,
        reason: applyReason || 'Admin granted leave',
        replaceLWP: applyReplaceLWP,
        autoApprove: applyAutoApprove,
      });

      toast.success(`Leave applied for ${FULL_MONTHS[applyForm.monthIdx]} successfully!`);
      setApplyForm(null);
      fetchBalances();
      fetchMonthlyUsage();
    } catch (error: any) {
      const msg = error?.response?.data?.message || error?.response?.data?.errorMessage || 'Failed to apply leave';
      toast.error(msg);
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Manage Leave Balance: ${employeeName}`} size="xl">
      <div className="space-y-4">
        {balances.length === 0 && !isLoading ? (
          <p className="text-slate-500 text-center py-4">
            No leave balances found for this employee yet.
          </p>
        ) : (
          <div className="space-y-3">
            {balances.map((bal: any) => {
              const ltId = getLeaveTypeId(bal);
              const isExpanded = expandedType === ltId;
              const isEditing = editingId === bal._id;
              const monthUsage = getMonthUsage(bal);

              return (
                <div key={bal._id} className="border border-slate-200 rounded-lg overflow-hidden">
                  {/* Main row */}
                  <div className="flex items-center justify-between px-4 py-3 bg-white hover:bg-slate-50">
                    <div className="flex items-center gap-3 flex-1">
                      <button
                        onClick={() => setExpandedType(isExpanded ? null : ltId)}
                        className="text-slate-400 hover:text-slate-600 transition-colors"
                        title="Show monthly breakdown"
                      >
                        <svg className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </button>

                      <div>
                        <span className="font-semibold text-slate-800">{bal.leaveType?.name || '-'}</span>
                        {bal.leaveType?.code && (
                          <span className="ml-1.5 text-xs text-slate-400 font-mono">({bal.leaveType.code})</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-6 text-sm">
                      {isEditing ? (
                        <>
                          <div className="flex flex-col items-center">
                            <span className="text-[10px] text-slate-400 uppercase">Total</span>
                            <Input type="number" min="0" value={editTotalValue} onChange={(e) => setEditTotalValue(Number(e.target.value))} className="w-16 text-center" />
                          </div>
                          <div className="flex flex-col items-center">
                            <span className="text-[10px] text-slate-400 uppercase">Cap/Mo (Global)</span>
                            <Input type="number" min="0" value={editCapValue} onChange={(e) => setEditCapValue(e.target.value)} placeholder="—" className="w-20 text-center" />
                          </div>
                          <div className="flex gap-1">
                            <Button size="sm" onClick={() => handleUpdate(bal._id)}>Save</Button>
                            <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>✕</Button>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex flex-col items-center">
                            <span className="text-[10px] text-slate-400 uppercase">Total</span>
                            <span className="font-bold text-slate-700">{bal.totalLeaves}</span>
                          </div>
                          <div className="flex flex-col items-center">
                            <span className="text-[10px] text-slate-400 uppercase">Used</span>
                            <span className="font-bold text-orange-500">{bal.usedLeaves || 0}</span>
                          </div>
                          <div className="flex flex-col items-center">
                            <span className="text-[10px] text-slate-400 uppercase">Left</span>
                            <span className="font-bold text-emerald-600">{bal.remainingLeaves || 0}</span>
                          </div>
                          <div className="flex flex-col items-center">
                            <span className="text-[10px] text-slate-400 uppercase">Cap/Mo</span>
                            <span className={`font-bold ${bal.monthlyCap != null ? 'text-blue-600' : 'text-slate-300'}`}>
                              {bal.monthlyCap != null ? bal.monthlyCap : '—'}
                            </span>
                          </div>
                          <Button size="sm" variant="outline" onClick={() => startEdit(bal)}>Edit</Button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Monthly breakdown */}
                  {isExpanded && (
                    <div className="border-t border-slate-100 bg-slate-50 px-4 py-3">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-[11px] text-slate-400 uppercase font-semibold tracking-wider">
                          Monthly Breakdown — {currentYear}
                        </p>
                        {!isEditing && (
                          <p className="text-[10px] text-blue-500">Click any month to apply leave</p>
                        )}
                        {isEditing && (
                          <p className="text-[10px] text-amber-500">Edit per-month caps below</p>
                        )}
                      </div>
                      <div className="grid grid-cols-6 gap-2">
                        {SHORT_MONTHS.map((month, idx) => {
                          const used = monthUsage[idx] || 0;
                          const isPast = idx < currentMonth;
                          const isCurrent = idx === currentMonth;
                          const specificCap = bal.monthWiseCaps?.[idx];
                          const cap = specificCap != null ? specificCap : bal.monthlyCap;
                          const isSelected = applyForm?.monthIdx === idx && applyForm?.leaveTypeId === ltId;

                          if (isEditing) {
                            return (
                              <div key={month} className="rounded-lg px-2 py-2 text-center border border-amber-200 bg-amber-50/30">
                                <p className="text-[10px] font-semibold uppercase text-slate-500 mb-1">{month}</p>
                                <Input
                                  type="number"
                                  min="0"
                                  value={editMonthCapsValue[idx]}
                                  onChange={(e) => handleMonthCapChange(idx, e.target.value)}
                                  placeholder="Cap"
                                  className="w-full text-center h-7 text-xs"
                                />
                                <p className="text-[9px] text-slate-400 mt-1">
                                  {used > 0 ? `${used} used` : '0 used'}
                                </p>
                              </div>
                            );
                          }

                          return (
                            <button
                              key={month}
                              type="button"
                              onClick={() => openApplyForm(bal, idx)}
                              className={`rounded-lg px-2 py-2 text-center border transition-all cursor-pointer hover:shadow-md hover:border-blue-300 ${
                                isSelected
                                  ? 'border-blue-500 bg-blue-100 ring-2 ring-blue-300'
                                  : isCurrent
                                  ? 'border-blue-300 bg-blue-50 ring-1 ring-blue-200'
                                  : isPast
                                  ? 'border-slate-200 bg-white hover:bg-blue-50'
                                  : 'border-slate-100 bg-slate-50/50 opacity-60 hover:opacity-100'
                              }`}
                            >
                              <div className="flex justify-between items-start mb-0.5">
                                <p className={`text-[10px] font-semibold uppercase ${
                                  isSelected ? 'text-blue-700' : isCurrent ? 'text-blue-600' : 'text-slate-400'
                                }`}>
                                  {month}
                                </p>
                                {specificCap != null && (
                                  <span className="text-[8px] bg-blue-100 text-blue-700 px-1 rounded-sm" title="Month-specific cap">
                                    Cap:{specificCap}
                                  </span>
                                )}
                              </div>
                              <p className={`text-lg font-bold ${
                                used > 0
                                  ? (cap != null && used > cap ? 'text-red-500' : 'text-orange-500')
                                  : 'text-slate-300'
                              }`}>
                                {used > 0 ? used : '0'}
                              </p>
                              <p className="text-[9px] text-slate-400">
                                {used > 0 ? 'used' : '—'}
                              </p>
                            </button>
                          );
                        })}
                      </div>

                      <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
                        <span>Total used: <strong className="text-slate-600">{getTotalMonthUsage(bal)}</strong> days</span>
                        {bal.monthlyCap != null && (
                          <span>Global Monthly cap: <strong className="text-blue-600">{bal.monthlyCap}</strong>/month</span>
                        )}
                      </div>

                      {/* Apply leave form - appears when a month is clicked */}
                      {applyForm && applyForm.leaveTypeId === ltId && !isEditing && (
                        <div className="mt-3 p-3 bg-white rounded-lg border border-blue-200 shadow-sm">
                          <div className="flex items-center justify-between mb-3">
                            <h4 className="text-sm font-semibold text-blue-700">
                              Apply {applyForm.leaveTypeName} — {FULL_MONTHS[applyForm.monthIdx]} {currentYear}
                            </h4>
                            <button
                              onClick={() => setApplyForm(null)}
                              className="text-slate-400 hover:text-slate-600 text-lg leading-none"
                            >×</button>
                          </div>

                          <div className="grid grid-cols-2 gap-3 mb-3">
                            <div>
                              <label className="block text-xs font-medium text-slate-500 mb-1">Start Date</label>
                              <input
                                type="date"
                                value={applyStartDate}
                                onChange={(e) => setApplyStartDate(e.target.value)}
                                className="w-full px-2 py-1.5 text-sm border border-slate-200 rounded-md focus:ring-2 focus:ring-blue-300 focus:border-blue-400 outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-slate-500 mb-1">End Date</label>
                              <input
                                type="date"
                                value={applyEndDate}
                                onChange={(e) => setApplyEndDate(e.target.value)}
                                className="w-full px-2 py-1.5 text-sm border border-slate-200 rounded-md focus:ring-2 focus:ring-blue-300 focus:border-blue-400 outline-none"
                              />
                            </div>
                          </div>

                          <div className="mb-3">
                            <label className="block text-xs font-medium text-slate-500 mb-1">Reason</label>
                            <input
                              type="text"
                              value={applyReason}
                              onChange={(e) => setApplyReason(e.target.value)}
                              placeholder="Reason for leave"
                              className="w-full px-2 py-1.5 text-sm border border-slate-200 rounded-md focus:ring-2 focus:ring-blue-300 focus:border-blue-400 outline-none"
                            />
                          </div>

                          <div className="flex items-center gap-4 mb-3">
                            <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={applyReplaceLWP}
                                onChange={(e) => setApplyReplaceLWP(e.target.checked)}
                                className="rounded border-slate-300"
                              />
                              Replace existing LWP
                            </label>
                            <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={applyAutoApprove}
                                onChange={(e) => setApplyAutoApprove(e.target.checked)}
                                className="rounded border-slate-300"
                              />
                              Auto-approve
                            </label>
                          </div>

                          <div className="flex justify-end gap-2">
                            <Button size="sm" variant="ghost" onClick={() => setApplyForm(null)}>Cancel</Button>
                            <Button size="sm" onClick={handleApplyLeave} disabled={isApplying}>
                              {isApplying ? 'Applying...' : 'Apply Leave'}
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        <p className="text-xs text-slate-400">
          Click <strong>Edit</strong> to set month-wise leave limits. Click any month box to apply leave for that period directly.
        </p>
        <div className="flex justify-end pt-2">
          <Button variant="ghost" onClick={onClose}>Close</Button>
        </div>
      </div>
    </Modal>
  );
};
