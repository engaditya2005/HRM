import { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
   Plus, Pencil, Trash2, Star, Check, ChevronDown, ChevronUp, IndianRupee,
   Users, Search, ShieldAlert, FileText, X, Printer
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Button, Card, Modal, Input } from '../../components/ui';
import type { SalaryStructure, Employee } from '../../types';
import { useApiClient } from '../../hooks/useApiClient';
import { useAuthStore } from '../../store/authStore';

const DEFAULT_FORM = {
  name: '', description: '',
  hraPercent: 0, daPercent: 0, specialAllowancePercent: 0,
  conveyanceAllowance: 0, medicalAllowance: 0, otherAllowances: 0,
  hraType: 'Flat' as 'Flat' | 'Percentage',
  daType: 'Flat' as 'Flat' | 'Percentage',
  specialAllowanceType: 'Flat' as 'Flat' | 'Percentage',
  conveyanceAllowanceType: 'Flat' as 'Flat' | 'Percentage',
  medicalAllowanceType: 'Flat' as 'Flat' | 'Percentage',
  otherAllowancesType: 'Flat' as 'Flat' | 'Percentage',
  customAllowances: [] as { name: string; amount: number; type: 'Flat' | 'Percentage' }[],
  pfPercent: 12, esiPercent: 0.75, esiThreshold: 21000,
  professionalTax: 0, professionalTaxState: 'None', tds: 0,
  isDefault: false, isActive: true,
};

const INDIAN_STATES = [
  'None',
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'West Bengal'
];

const LWF_STATE_RULES: Record<string, { employee: number; employer: number }> = {
  'None': { employee: 0, employer: 0 },
  'Andhra Pradesh': { employee: 2.50, employer: 5.83 },
  'Telangana': { employee: 0.17, employer: 0.42 },
  'Maharashtra': { employee: 4.17, employer: 12.50 },
  'Karnataka': { employee: 4.17, employer: 8.33 },
  'Delhi': { employee: 0.75, employer: 2.25 },
  'Haryana': { employee: 25.00, employer: 50.00 },
  'Gujarat': { employee: 1.00, employer: 2.00 },
  'Tamil Nadu': { employee: 1.67, employer: 3.33 },
  'Madhya Pradesh': { employee: 0.83, employer: 2.50 },
  'West Bengal': { employee: 0.50, employer: 1.50 },
  'Kerala': { employee: 1.67, employer: 1.67 },
  'Goa': { employee: 10.00, employer: 30.00 },
  'Odisha': { employee: 10.00, employer: 20.00 },
  'Punjab': { employee: 5.00, employer: 20.00 },
  'Chandigarh': { employee: 5.00, employer: 20.00 },
};

const PT_STATES = [
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Gujarat',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'West Bengal'
];

const numberToWords = (num: number): string => {
  if (num === 0) return 'Zero';
  const a = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'
  ];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const numString = num.toString();
  if (numString.length > 9) return 'Overflow';

  const n = ('000000000' + numString).slice(-9);
  const crore = parseInt(n.slice(0, 2));
  const lakh = parseInt(n.slice(2, 4));
  const thousand = parseInt(n.slice(4, 6));
  const hundred = parseInt(n.charAt(6));
  const tens = parseInt(n.slice(7, 9));

  let str = '';
  if (crore) {
    str += (crore < 20 ? a[crore] : b[Math.floor(crore / 10)] + ' ' + a[crore % 10]) + ' Crore ';
  }
  if (lakh) {
    str += (lakh < 20 ? a[lakh] : b[Math.floor(lakh / 10)] + ' ' + a[lakh % 10]) + ' Lakh ';
  }
  if (thousand) {
    str += (thousand < 20 ? a[thousand] : b[Math.floor(thousand / 10)] + ' ' + a[thousand % 10]) + ' Thousand ';
  }
  if (hundred) {
    str += a[hundred] + ' Hundred ';
  }
  if (tens) {
    if (str !== '') str += 'and ';
    str += (tens < 20 ? a[tens] : b[Math.floor(tens / 10)] + ' ' + a[tens % 10]) + ' ';
  }
  return str.trim() + ' Rupees Only';
};

const getFormattedMonthYear = (dateStr?: string) => {
  const d = dateStr ? new Date(dateStr + '-01') : new Date();
  const monthsFull = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  return `${monthsFull[d.getMonth()]} ${d.getFullYear()}`;
};

const getLastDayOfMonthDate = (dateStr?: string) => {
  const d = dateStr ? new Date(dateStr + '-01') : new Date();
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${lastDay}-${mm}-${d.getFullYear()}`;
};

type FormState = typeof DEFAULT_FORM;

export default function SalaryStructurePage() {
  const api = useApiClient();
  const { hasRole } = useAuthStore();
  const canEdit = hasRole('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN', 'HR');

  // Routing hooks
  const { employeeId } = useParams<{ employeeId?: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as 'structures' | 'assignments') || 'structures';

  // Tabs
  const [activeTab, setActiveTab] = useState<'structures' | 'assignments'>(initialTab);

  const handleTabChange = (tab: 'structures' | 'assignments') => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  // Structures State
  const [structures, setStructures] = useState<SalaryStructure[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [modal, setModal] = useState<'create' | 'edit' | null>(null);
  const [selected, setSelected] = useState<SalaryStructure | null>(null);
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteModal, setDeleteModal] = useState<SalaryStructure | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [structureVisibleEarnings, setStructureVisibleEarnings] = useState<string[]>([]);
  const [showAddStructureAllowanceModal, setShowAddStructureAllowanceModal] = useState(false);
  const [newStructureAllowanceName, setNewStructureAllowanceName] = useState('');

  // Employee Assignment State
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employeesLoading, setEmployeesLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [showDeductionsDropdown, setShowDeductionsDropdown] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [pickerYear, setPickerYear] = useState(new Date().getFullYear());
  const [visibleEarnings, setVisibleEarnings] = useState<string[]>(['basic', 'hra', 'conveyance', 'medical', 'special']);
  const [showAddAllowanceModal, setShowAddAllowanceModal] = useState(false);
  const [newAllowanceName, setNewAllowanceName] = useState('');
  const [customEarningsList, setCustomEarningsList] = useState<{ name: string; amount: number }[]>([]);
  const [showPrintSlipModal, setShowPrintSlipModal] = useState(false);
  const [payslipCompany, setPayslipCompany] = useState('Acme Corporation');
  const [payslipAddress, setPayslipAddress] = useState('123 Corporate Blvd, Suite 100, City, State');
  const [payslipPayPeriod, setPayslipPayPeriod] = useState('June 2026');
  const [payslipPayDate, setPayslipPayDate] = useState('30-06-2026');

  // Assignment Form State
  const [assignForm, setAssignForm] = useState({
    salaryType: 'Per Month',
    salaryStructureId: '',
    ctc: 0,
    employerPF: '12% Variable',
    employerPFIncluded: true,
    employerESI: '3.25% Variable',
    employerESIIncluded: true,
    employerEDLI: 'None',
    employerLWF: 'None',
    employeePF: '12% Variable',
    employeeESI: '0.75% Variable',
    employeePT: 'None',
    employeeLWF: 'None',
    employeeTDS: 'None',
    customDeductions: [] as { name: string; calculation: string; amount: number }[],
    salaryEffectiveDate: new Date().toISOString().slice(0, 7), // e.g. "2026-06"
    uanNumber: '',
    esicNumber: '',
    customSalary: {
      basic: 0,
      hra: 0,
      conveyance: 0,
      medical: 0,
      special: 0,
      other: 0
    }
  });

  const fetchStructures = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/payroll/salary-structure');
      const data = res.data?.data ?? [];
      setStructures(Array.isArray(data) ? data : []);
    } catch { toast.error('Failed to fetch salary structures'); }
    finally { setIsLoading(false); }
  }, [api]);

  const fetchEmployees = useCallback(async () => {
    setEmployeesLoading(true);
    try {
      const res = await api.get('/employees?isOfferAccepted=true&limit=100');
      const data = res.data?.data?.data ?? res.data?.data ?? [];
      setEmployees(Array.isArray(data) ? data : []);
    } catch {
      toast.error('Failed to fetch employees list');
    } finally {
      setEmployeesLoading(false);
    }
  }, [api]);

  useEffect(() => {
    fetchStructures();
  }, [fetchStructures]);

  // Handle URL parameter based assignment initialization
  useEffect(() => {
    if (employeeId) {
      const loadEmployeeForAssignment = async () => {
        try {
          // If structures are not loaded, fetch them first
          if (structures.length === 0) {
            const structRes = await api.get('/payroll/salary-structure');
            const structData = structRes.data?.data ?? [];
            setStructures(Array.isArray(structData) ? structData : []);
          }

          const res = await api.get(`/employees/${employeeId}`);
          const emp = res.data?.data;
          if (emp) {
            setSelectedEmployee(emp);
            const effDate = emp.salaryEffectiveDate || new Date().toISOString().slice(0, 7);
            const effYear = parseInt(effDate.split('-')[0]) || new Date().getFullYear();
            setPickerYear(effYear);

            // Set editable payslip fields
            setPayslipCompany((emp.company as any)?.name || 'Acme Corporation');
            setPayslipAddress((emp.branch as any)?.name || (emp.branch as any)?.address || '123 Corporate Blvd, Suite 100, City, State');
            setPayslipPayPeriod(getFormattedMonthYear(effDate));
            setPayslipPayDate(getLastDayOfMonthDate(effDate));

            const structId = emp.salaryStructureId || 'custom';
            
            // Calculate mock values
            const mockCalc = calc(
              Math.round((emp.ctc || 0) / 12),
              emp.salaryStructureId || 'custom',
              emp.employerPF || '12% Variable',
              emp.employeePF || '12% Variable',
              emp.employerESI || '3.25% Variable',
              emp.employeeESI || '0.75% Variable',
              emp.employerEDLI || 'None',
              emp.employerPFIncluded !== false,
              emp.employerESIIncluded !== false,
              emp.employerLWF || 'None',
              emp.employeeLWF || 'None',
              emp.employeePT || 'None',
              emp.customDeductions || [],
              emp.salary
            );

            const customSalary = {
              basic: emp.salary?.basic ?? mockCalc.basic ?? 0,
              hra: emp.salary?.hra ?? mockCalc.hra ?? 0,
              da: (emp.salary as any)?.da ?? (mockCalc as any).da ?? 0,
              conveyance: emp.salary?.conveyance ?? mockCalc.conveyance ?? 0,
              medical: emp.salary?.medical ?? mockCalc.medical ?? 0,
              special: emp.salary?.special ?? mockCalc.special ?? 0,
              other: (emp.salary as any)?.other ?? (mockCalc as any).other ?? 0
            };

            const activeKeys = ['basic'];
            if (customSalary.hra > 0) activeKeys.push('hra');
            if (customSalary.da > 0) activeKeys.push('da');
            if (customSalary.conveyance > 0) activeKeys.push('conveyance');
            if (customSalary.medical > 0) activeKeys.push('medical');
            if (customSalary.special > 0) activeKeys.push('special');
            if (customSalary.other > 0) activeKeys.push('other');
            setVisibleEarnings(activeKeys);

            if ((emp as any).customEarnings && (emp as any).customEarnings.length > 0) {
              setCustomEarningsList((emp as any).customEarnings);
            } else {
              const savedEarnings = localStorage.getItem(`customEarnings_${emp._id}`);
              if (savedEarnings) {
                setCustomEarningsList(JSON.parse(savedEarnings));
              } else {
                setCustomEarningsList([]);
              }
            }

            setAssignForm({
              salaryType: emp.salaryType || 'Per Month',
              salaryStructureId: structId,
              ctc: Math.round((emp.ctc || 0) / 12),
              employerPF: emp.employerPF || '12% Variable',
              employerPFIncluded: emp.employerPFIncluded !== false,
              employerESI: emp.employerESI || '3.25% Variable',
              employerESIIncluded: emp.employerESIIncluded !== false,
              employerEDLI: emp.employerEDLI || 'None',
              employerLWF: emp.employerLWF || 'None',
              employeePF: emp.employeePF || '12% Variable',
              employeeESI: emp.employeeESI || '0.75% Variable',
              employeePT: emp.employeePT || 'None',
              employeeLWF: emp.employeeLWF || 'None',
              employeeTDS: emp.employeeTDS || 'None',
              customDeductions: emp.customDeductions || [],
              salaryEffectiveDate: effDate,
              uanNumber: (emp as any).uanNumber || '',
              esicNumber: (emp as any).esicNumber || '',
              customSalary
            });
          } else {
            toast.error('Employee not found');
            navigate('/payroll/salary-structure?tab=assignments');
          }
        } catch (err) {
          toast.error('Failed to load employee details');
          navigate('/payroll/salary-structure?tab=assignments');
        }
      };
      loadEmployeeForAssignment();
    } else {
      setSelectedEmployee(null);
    }
  }, [employeeId, api, navigate]);

  useEffect(() => {
    if (activeTab === 'assignments') {
      fetchEmployees();
    }
  }, [activeTab, employeeId, fetchEmployees]);

  const openCreate = () => {
    setForm(DEFAULT_FORM);
    setStructureVisibleEarnings([]);
    setSelected(null);
    setModal('create');
  };

  const openEdit = (s: SalaryStructure) => {
    setSelected(s);
    
    // Determine visible earnings based on values
    const activeKeys = [];
    if ((s.hraPercent ?? 0) > 0) activeKeys.push('hra');
    if ((s.daPercent ?? 0) > 0) activeKeys.push('da');
    if ((s.conveyanceAllowance ?? 0) > 0) activeKeys.push('conveyance');
    if ((s.medicalAllowance ?? 0) > 0) activeKeys.push('medical');
    if ((s.specialAllowancePercent ?? 0) > 0) activeKeys.push('special');
    if ((s.otherAllowances ?? 0) > 0) activeKeys.push('other');
    setStructureVisibleEarnings(activeKeys);

    setForm({
      name: s.name,
      description: s.description || '',
      hraPercent: s.hraPercent,
      daPercent: s.daPercent,
      specialAllowancePercent: s.specialAllowancePercent,
      conveyanceAllowance: s.conveyanceAllowance,
      medicalAllowance: s.medicalAllowance,
      otherAllowances: s.otherAllowances,
      hraType: s.hraType || 'Flat',
      daType: s.daType || 'Flat',
      specialAllowanceType: s.specialAllowanceType || 'Flat',
      conveyanceAllowanceType: s.conveyanceAllowanceType || 'Flat',
      medicalAllowanceType: s.medicalAllowanceType || 'Flat',
      otherAllowancesType: s.otherAllowancesType || 'Flat',
      customAllowances: s.customAllowances || [],
      pfPercent: s.pfPercent,
      esiPercent: s.esiPercent,
      esiThreshold: s.esiThreshold,
      professionalTax: s.professionalTax,
      professionalTaxState: s.professionalTaxState || 'None',
      tds: s.tds,
      isDefault: s.isDefault,
      isActive: s.isActive,
    });
    setModal('edit');
  };

  const handleAddStructureCustomAllowance = () => {
    const name = newStructureAllowanceName.trim();
    if (!name) {
      toast.error('Please enter a name');
      return;
    }

    const standardMatches = [
      { name: 'HRA', key: 'hra' },
      { name: 'Travel Allowance', key: 'conveyance' },
      { name: 'Conveyance', key: 'conveyance' },
      { name: 'Medical Allowance', key: 'medical' },
      { name: 'Medical', key: 'medical' },
      { name: 'Special Allowance', key: 'special' },
      { name: 'Special', key: 'special' },
      { name: 'Other Allowance', key: 'other' },
      { name: 'Other', key: 'other' },
      { name: 'DA', key: 'da' }
    ];

    const match = standardMatches.find(m => m.name.toLowerCase() === name.toLowerCase());
    if (match) {
      if (!structureVisibleEarnings.includes(match.key)) {
        setStructureVisibleEarnings(prev => [...prev, match.key]);
      } else {
        toast.error('Allowance already exists');
      }
    } else {
      if (form.customAllowances.some(e => e.name.toLowerCase() === name.toLowerCase())) {
        toast.error('Allowance already exists');
        return;
      }
      setForm(f => ({
        ...f,
        customAllowances: [...f.customAllowances, { name, amount: 0, type: 'Flat' }]
      }));
    }

    setShowAddStructureAllowanceModal(false);
    setNewStructureAllowanceName('');
  };

  const handleSave = async () => {
    if (!form.name.trim()) { toast.error('Name is required'); return; }
    setSaving(true);
    try {
      if (modal === 'create') {
        await api.post('/payroll/salary-structure', form);
        toast.success('Salary structure created!');
      } else {
        await api.put(`/payroll/salary-structure/${selected?._id}`, form);
        toast.success('Updated successfully!');
      }
      setModal(null);
      fetchStructures();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to save');
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!deleteModal) return;
    try {
      await api.delete(`/payroll/salary-structure/${deleteModal._id}`);
      toast.success('Deleted!');
      setDeleteModal(null);
      fetchStructures();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Cannot delete');
    }
  };

  // Live calculation utility for a custom CTC configuration
  const calc = (
    ctcVal: number,
    structId: string,
    employerPF: string,
    employeePF: string,
    employerESI: string,
    employeeESI: string,
    employerEDLI: string,
    pfInc: boolean,
    esiInc: boolean,
    employerLWFState: string = 'None',
    employeeLWFState: string = 'None',
    employeePTState: string = 'None',
    customDeductions: { name: string; calculation: string; amount: number }[] = [],
    empSalaryRecord?: any
  ) => {
    const monthlyCTC = Math.round(ctcVal) || 0;

    // Lookup dynamic state-wise LWF rates
    const empLwf = LWF_STATE_RULES[employeeLWFState] || { employee: 0, employer: 0 };
    const employeeLWFVal = empLwf.employee;
    const employerLWFVal = LWF_STATE_RULES[employerLWFState]?.employer || 0;
    const ptVal = (employeePTState && PT_STATES.includes(employeePTState)) ? 200 : 0;

    const isCustom = structId === 'custom' || !structures.some(x => x._id === structId);

    let hra = 0;
    let da = 0;
    let special = 0;
    let conveyance = 0;
    let medical = 0;
    let other = 0;
    let basic = 0;
    let gross = 0;
    let customAllowancesVal: { name: string; amount: number }[] = [];

    if (isCustom && empSalaryRecord) {
      basic = Number(empSalaryRecord.basic || 0);
      hra = Number(empSalaryRecord.hra || 0);
      conveyance = Number(empSalaryRecord.conveyance || 0);
      medical = Number(empSalaryRecord.medical || 0);
      special = Number(empSalaryRecord.special || 0);
      other = Number(empSalaryRecord.other || 0);
      gross = empSalaryRecord.gross || (basic + hra + conveyance + medical + special + other);
    } else {
      const s = structures.find(x => x._id === structId) || structures[0] || DEFAULT_FORM;

      const hraType = s.hraType || 'Flat';
      const daType = s.daType || 'Flat';
      const specialAllowanceType = s.specialAllowanceType || 'Flat';
      const conveyanceAllowanceType = s.conveyanceAllowanceType || 'Flat';
      const medicalAllowanceType = s.medicalAllowanceType || 'Flat';
      const otherAllowancesType = s.otherAllowancesType || 'Flat';

      const hraVal = s.hraPercent ?? 0;
      const daVal = s.daPercent ?? 0;
      const specialVal = s.specialAllowancePercent ?? 0;
      const conveyanceVal = s.conveyanceAllowance ?? 0;
      const medicalVal = s.medicalAllowance ?? 0;
      const otherVal = s.otherAllowances ?? 0;

      let pctFactor = 1;
      if (hraType === 'Percentage') pctFactor += hraVal / 100;
      if (daType === 'Percentage') pctFactor += daVal / 100;
      if (specialAllowanceType === 'Percentage') pctFactor += specialVal / 100;
      if (conveyanceAllowanceType === 'Percentage') pctFactor += conveyanceVal / 100;
      if (medicalAllowanceType === 'Percentage') pctFactor += medicalVal / 100;
      if (otherAllowancesType === 'Percentage') pctFactor += otherVal / 100;
      
      const customPcts = (s.customAllowances || []).filter(c => c.type === 'Percentage');
      for (const cp of customPcts) {
        pctFactor += (cp.amount || 0) / 100;
      }

      let flatTotal = 0;
      if (hraType !== 'Percentage') flatTotal += hraVal;
      if (daType !== 'Percentage') flatTotal += daVal;
      if (specialAllowanceType !== 'Percentage') flatTotal += specialVal;
      if (conveyanceAllowanceType !== 'Percentage') flatTotal += conveyanceVal;
      if (medicalAllowanceType !== 'Percentage') flatTotal += medicalVal;
      if (otherAllowancesType !== 'Percentage') flatTotal += otherVal;

      const customFlats = (s.customAllowances || []).filter(c => c.type !== 'Percentage');
      for (const cf of customFlats) {
        flatTotal += (cf.amount || 0);
      }

      // Incorporate ESI inclusion logic to utilize esiInc variable safely
      let estimatedESI = 0;
      if (employerESI === '3.25% Variable' && esiInc && monthlyCTC <= 21000) {
        estimatedESI = Math.round(monthlyCTC * 0.0325);
      }

      // Estimate basic salary factoring in employer PF and EDLI
      // Assume basic limit is 15000 for under-cap check
      const basic_under = Math.round((monthlyCTC - flatTotal - estimatedESI - employerLWFVal) / (pctFactor + (pfInc && employerPF === '12% Variable' ? 0.12 : (pfInc && employerPF === '₹1800 Limit' ? 0.12 : 0))));
      
      if (pfInc && employerPF === '₹1800 Limit' && basic_under > 15000) {
        let capPF = 1800;
        let capEDLI = 0;
        if (employerEDLI === '1% Variable') capEDLI = 150;
        else if (employerEDLI === '0.5% Variable') capEDLI = 75;
        basic = Math.max(0, Math.round((monthlyCTC - flatTotal - estimatedESI - employerLWFVal - capPF - capEDLI) / pctFactor));
      } else {
        let factor = pctFactor;
        if (pfInc) {
          if (employerPF === '12% Variable' || employerPF === '₹1800 Limit') {
            factor += 0.12;
          }
        }
        if (employerEDLI === '1% Variable') {
          factor += 0.01;
        } else if (employerEDLI === '0.5% Variable') {
          factor += 0.005;
        }
        basic = Math.max(0, Math.round((monthlyCTC - flatTotal - estimatedESI - employerLWFVal) / factor));
      }

      hra = hraType === 'Percentage' ? Math.round(basic * hraVal / 100) : hraVal;
      da = daType === 'Percentage' ? Math.round(basic * daVal / 100) : daVal;
      special = specialAllowanceType === 'Percentage' ? Math.round(basic * specialVal / 100) : specialVal;
      conveyance = conveyanceAllowanceType === 'Percentage' ? Math.round(basic * conveyanceVal / 100) : conveyanceVal;
      medical = medicalAllowanceType === 'Percentage' ? Math.round(basic * medicalVal / 100) : medicalVal;
      other = otherAllowancesType === 'Percentage' ? Math.round(basic * otherVal / 100) : otherVal;
      
      let customAllowancesTotal = 0;
      customAllowancesVal = (s.customAllowances || []).map(c => {
        const amt = c.type === 'Percentage' ? Math.round(basic * (c.amount || 0) / 100) : (c.amount || 0);
        customAllowancesTotal += amt;
        return { name: c.name, amount: amt };
      });

      gross = basic + hra + da + conveyance + medical + other + special + customAllowancesTotal;
    }
    const employerPFVal = employerPF === '12% Variable'
      ? Math.round(basic * 0.12)
      : employerPF === '₹1800 Limit'
        ? Math.min(1800, Math.round(basic * 0.12))
        : 0;

    const employeePFVal = employeePF === '12% Variable'
      ? Math.round(basic * 0.12)
      : employeePF === '₹1800 Limit'
        ? Math.min(1800, Math.round(basic * 0.12))
        : 0;

    const employerESIVal = (employerESI === '3.25% Variable' && gross <= 21000) ? Math.round(gross * 0.0325) : 0;
    const employeeESIVal = (employeeESI === '0.75% Variable' && gross <= 21000) ? Math.round(gross * 0.0075) : 0;

    const employerEDLIVal = employerEDLI === '1% Variable'
      ? Math.min(150, Math.round(basic * 0.01))
      : employerEDLI === '0.5% Variable'
        ? Math.min(75, Math.round(basic * 0.005))
        : 0;

    const customDeductionsSum = customDeductions.reduce((acc, curr) => acc + (curr.amount || 0), 0);
    const totalDeductions = employeePFVal + employeeESIVal + employeeLWFVal + ptVal + customDeductionsSum;
    const net = gross - totalDeductions;

    return {
      basic, hra, da, conveyance, medical, other, special, gross, customAllowancesVal,
      employerPFVal, employeePFVal, employerESIVal, employeeESIVal,
      employerLWFVal, employeeLWFVal, employerEDLIVal, ptVal, net, ctc: monthlyCTC
    };
  };



  const handleSaveAssignment = async () => {
    if (!selectedEmployee) return;

    // Validate custom deductions
    for (let i = 0; i < assignForm.customDeductions.length; i++) {
      if (!assignForm.customDeductions[i].name.trim()) {
        toast.error(`Please enter a name for deduction #${i + 1}`);
        return;
      }
    }

    setSaving(true);
    try {
      const computed = getLiveCalc();

      const payload = {
        ...assignForm,
        ctc: (assignForm.salaryStructureId === 'custom' ? (computed.ctc || 0) : assignForm.ctc) * 12,
        salaryStructureId: assignForm.salaryStructureId,
        basicSalary: computed.basic,
        salary: {
          basic: computed.basic,
          hra: computed.hra,
          conveyance: computed.conveyance,
          medical: computed.medical,
          special: computed.special,
          gross: computed.gross
        },
        customEarnings: customEarningsList
      };

      await api.patch(`/employees/${selectedEmployee._id}`, payload);
      localStorage.setItem(`customEarnings_${selectedEmployee._id}`, JSON.stringify(customEarningsList));
      toast.success('Employee salary & compliance configurations updated!');
      if (employeeId) {
        navigate('/payroll/salary-structure?tab=assignments');
      } else {
        setSelectedEmployee(null);
        fetchEmployees();
      }
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to update employee salary details');
    } finally {
      setSaving(false);
    }
  };

  // Preview calculation
  const previewBasic = 30000;
  const preview = {
    hra: form.hraPercent || 0,
    da: form.daPercent || 0,
    special: form.specialAllowancePercent || 0,
    gross: 0, pf: 0, esi: 0,
  };
  preview.gross = previewBasic + preview.hra + preview.da + form.conveyanceAllowance + form.medicalAllowance + preview.special + form.otherAllowances;
  preview.pf = Math.round(previewBasic * form.pfPercent / 100);
  preview.esi = preview.gross <= form.esiThreshold ? Math.round(preview.gross * form.esiPercent / 100) : 0;
  const previewNet = preview.gross - preview.pf - preview.esi - form.professionalTax - form.tds;

  const F = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

  const formatMonthDisplay = (dateStr: string) => {
    if (!dateStr) return '';
    const [year, month] = dateStr.split('-');
    const monthsShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const mIndex = parseInt(month) - 1;
    return `${monthsShort[mIndex] || month} ${year}`;
  };

  const filteredEmployees = employees.filter(emp => {
    const fullName = `${emp.firstName} ${emp.lastName}`.toLowerCase();
    const dept = typeof emp.department === 'object' ? (emp.department as any)?.name?.toLowerCase() || '' : '';
    return fullName.includes(searchQuery.toLowerCase()) || dept.includes(searchQuery.toLowerCase());
  });

  const getLiveCalc = () => {
    if (assignForm.salaryStructureId === 'custom') {
      const basic = Number(assignForm.customSalary?.basic || 0);
      const hra = Number(assignForm.customSalary?.hra || 0);
      const conveyance = Number(assignForm.customSalary?.conveyance || 0);
      const medical = Number(assignForm.customSalary?.medical || 0);
      const other = Number(assignForm.customSalary?.other || 0);
      const special = Number(assignForm.customSalary?.special || 0);
      const customEarningsSum = customEarningsList.reduce((acc, curr) => acc + Number(curr.amount || 0), 0);
      const gross = basic + hra + conveyance + medical + other + special + customEarningsSum;

      const employerPFVal = assignForm.employerPF === '12% Variable'
        ? Math.round(basic * 0.12)
        : assignForm.employerPF === '₹1800 Limit'
          ? Math.min(1800, Math.round(basic * 0.12))
          : 0;

      const employeePFVal = assignForm.employeePF === '12% Variable'
        ? Math.round(basic * 0.12)
        : assignForm.employeePF === '₹1800 Limit'
          ? Math.min(1800, Math.round(basic * 0.12))
          : 0;

      const employerESIVal = (assignForm.employerESI === '3.25% Variable' && gross <= 21000) ? Math.round(gross * 0.0325) : 0;
      const employeeESIVal = (assignForm.employeeESI === '0.75% Variable' && gross <= 21000) ? Math.round(gross * 0.0075) : 0;

      const employerEDLIVal = assignForm.employerEDLI === '1% Variable'
        ? Math.min(150, Math.round(basic * 0.01))
        : assignForm.employerEDLI === '0.5% Variable'
          ? Math.min(75, Math.round(basic * 0.005))
          : 0;

      const employeeLWFVal = LWF_STATE_RULES[assignForm.employeeLWF]?.employee || 0;
      const employerLWFVal = LWF_STATE_RULES[assignForm.employerLWF]?.employer || 0;
      const ptVal = (assignForm.employeePT && PT_STATES.includes(assignForm.employeePT)) ? 200 : 0;

      const customDeductionsSum = assignForm.customDeductions.reduce((acc, curr) => acc + Number(curr.amount || 0), 0);
      const totalDeductions = employeePFVal + employeeESIVal + employeeLWFVal + ptVal + customDeductionsSum;
      const net = gross - totalDeductions;

      const ctc = gross + (assignForm.employerPFIncluded ? employerPFVal : 0) + (assignForm.employerESIIncluded ? employerESIVal : 0) + employerLWFVal + employerEDLIVal;

      return {
        basic, hra, da: 0, conveyance, medical, other, special, gross,
        customAllowancesVal: [] as { name: string; amount: number }[],
        employerPFVal, employeePFVal, employerESIVal, employeeESIVal,
        employerLWFVal, employeeLWFVal, employerEDLIVal, ptVal, net, ctc
      };
    } else {
      return calc(
        assignForm.ctc,
        assignForm.salaryStructureId,
        assignForm.employerPF,
        assignForm.employeePF,
        assignForm.employerESI,
        assignForm.employeeESI,
        assignForm.employerEDLI,
        assignForm.employerPFIncluded,
        assignForm.employerESIIncluded,
        assignForm.employerLWF,
        assignForm.employeeLWF,
        assignForm.employeePT,
        assignForm.customDeductions
      );
    }
  };

  const liveCalc = getLiveCalc();

  const handleSalaryStructureChange = (structureId: string) => {
    if (structureId === 'custom') {
      const activeKeys = ['basic'];
      if (liveCalc.hra > 0) activeKeys.push('hra');
      if (liveCalc.da > 0) activeKeys.push('da');
      if (liveCalc.conveyance > 0) activeKeys.push('conveyance');
      if (liveCalc.medical > 0) activeKeys.push('medical');
      if (liveCalc.special > 0) activeKeys.push('special');
      if (liveCalc.other > 0) activeKeys.push('other');
      setVisibleEarnings(activeKeys);

      setCustomEarningsList(liveCalc.customAllowancesVal ? liveCalc.customAllowancesVal.map((c: any) => ({ name: c.name, amount: Math.round(c.amount) })) : []);

      setAssignForm(f => ({
        ...f,
        salaryStructureId: 'custom',
        customSalary: {
          basic: Math.round(liveCalc.basic),
          hra: Math.round(liveCalc.hra),
          da: Math.round(liveCalc.da),
          conveyance: Math.round(liveCalc.conveyance),
          medical: Math.round(liveCalc.medical),
          special: Math.round(liveCalc.special),
          other: Math.round(liveCalc.other)
        }
      }));
    } else {
      // Auto-populate visible earnings based on structure's current values
      const struct = structures.find(x => x._id === structureId);
      const activeKeys = ['basic'];
      if (struct) {
        if ((struct.hraPercent ?? 0) > 0) activeKeys.push('hra');
        if ((struct.daPercent ?? 0) > 0) activeKeys.push('da');
        if ((struct.conveyanceAllowance ?? 0) > 0) activeKeys.push('conveyance');
        if ((struct.medicalAllowance ?? 0) > 0) activeKeys.push('medical');
        if ((struct.specialAllowancePercent ?? 0) > 0) activeKeys.push('special');
        if ((struct.otherAllowances ?? 0) > 0) activeKeys.push('other');
      } else {
        activeKeys.push('hra', 'conveyance', 'medical', 'special');
      }
      setVisibleEarnings(activeKeys);
      setAssignForm(f => ({ 
        ...f, 
        salaryStructureId: structureId,
        ...(struct ? { 
          employeePT: struct.professionalTaxState || 'None',
          employerLWF: struct.professionalTaxState || 'None',
          employeeLWF: struct.professionalTaxState || 'None'
        } : {})
      }));
    }
  };

  const handleAddCustomAllowance = () => {
    const name = newAllowanceName.trim();
    if (!name) {
      toast.error('Please enter a name');
      return;
    }
    
    const standardMatches = [
      { name: 'HRA', key: 'hra' },
      { name: 'Travel Allowance', key: 'conveyance' },
      { name: 'Conveyance', key: 'conveyance' },
      { name: 'Medical Allowance', key: 'medical' },
      { name: 'Medical', key: 'medical' },
      { name: 'Special Allowance', key: 'special' },
      { name: 'Special', key: 'special' },
      { name: 'Other Allowance', key: 'other' },
      { name: 'Other', key: 'other' }
    ];
    
    const match = standardMatches.find(m => m.name.toLowerCase() === name.toLowerCase());
    if (match) {
      if (!visibleEarnings.includes(match.key)) {
        setVisibleEarnings(prev => [...prev, match.key]);
      } else {
        toast.error('Allowance already exists');
      }
    } else {
      if (customEarningsList.some(e => e.name.toLowerCase() === name.toLowerCase())) {
        toast.error('Allowance already exists');
        return;
      }
      setCustomEarningsList(prev => [...prev, { name, amount: 0 }]);
    }
    
    setShowAddAllowanceModal(false);
    setNewAllowanceName('');
  };

  if (employeeId) {
    if (!selectedEmployee) {
      return (
        <div className="flex items-center justify-center min-h-[50vh]">
          <div className="text-center space-y-3">
            <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm text-muted-foreground font-medium">Loading employee details...</p>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-6 max-w-[1500px] mx-auto animate-fadeIn pb-12">
        {/* Header Bar */}
        <div className="flex items-center justify-between pb-4 border-b border-border/40">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/payroll/salary-structure?tab=assignments')}
              className="p-2 hover:bg-muted rounded-xl transition-all border border-border/80 text-muted-foreground hover:text-foreground flex items-center justify-center"
            >
              <ChevronDown className="w-5 h-5 rotate-90" />
            </button>
            <div>
              <h1 className="text-xl font-bold text-foreground">Salary Details</h1>
              <p className="text-sm font-semibold text-primary mt-1">
                {selectedEmployee?.firstName} {selectedEmployee?.lastName}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {(selectedEmployee?.designation as any)?.title || 'Staff'} • {(selectedEmployee?.department as any)?.name || 'HR'}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button onClick={handleSaveAssignment} isLoading={saving} className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-6 font-semibold py-2">
              Update Details
            </Button>
          </div>
        </div>

        {/* Flat Single Page Layout Box */}
        <Card className="p-6 border border-border/70 bg-card shadow-sm rounded-2xl space-y-6">
          {/* Parameters Row */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 pb-6 border-b border-border/40">
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1.5">Effective Date of Change</label>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowDatePicker(!showDatePicker);
                    const curYear = parseInt(assignForm.salaryEffectiveDate.split('-')[0]) || new Date().getFullYear();
                    setPickerYear(curYear);
                  }}
                  className="w-full px-3 py-2 border border-border bg-background rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 flex justify-between items-center text-foreground font-medium transition-all hover:border-primary/40"
                >
                  <span>{formatMonthDisplay(assignForm.salaryEffectiveDate)}</span>
                  <span className="text-muted-foreground text-xs">📅</span>
                </button>

                {showDatePicker && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowDatePicker(false)} />
                    <div className="absolute left-0 mt-1.5 w-64 bg-background border border-border rounded-xl shadow-xl z-50 p-3">
                      <div className="flex justify-between items-center pb-2 border-b border-border/40 mb-2">
                        <button
                          type="button"
                          onClick={() => setPickerYear(y => y - 1)}
                          className="p-1 hover:bg-muted rounded-lg text-muted-foreground hover:text-foreground font-bold transition-all text-xs"
                        >
                          &lt;&lt;
                        </button>
                        <span className="text-sm font-bold text-foreground">{pickerYear}</span>
                        <button
                          type="button"
                          onClick={() => setPickerYear(y => y + 1)}
                          className="p-1 hover:bg-muted rounded-lg text-muted-foreground hover:text-foreground font-bold transition-all text-xs"
                        >
                          &gt;&gt;
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { name: 'Jan', val: '01' },
                          { name: 'Feb', val: '02' },
                          { name: 'Mar', val: '03' },
                          { name: 'Apr', val: '04' },
                          { name: 'May', val: '05' },
                          { name: 'Jun', val: '06' },
                          { name: 'Jul', val: '07' },
                          { name: 'Aug', val: '08' },
                          { name: 'Sep', val: '09' },
                          { name: 'Oct', val: '10' },
                          { name: 'Nov', val: '11' },
                          { name: 'Dec', val: '12' }
                        ].map((m) => {
                          const isSelected = assignForm.salaryEffectiveDate === `${pickerYear}-${m.val}`;
                          return (
                            <button
                              key={m.val}
                              type="button"
                              onClick={() => {
                                setAssignForm(f => ({ ...f, salaryEffectiveDate: `${pickerYear}-${m.val}` }));
                                setShowDatePicker(false);
                              }}
                              className={`py-2 text-xs font-semibold rounded-lg transition-all ${
                                isSelected
                                  ? 'bg-primary text-primary-foreground shadow-sm'
                                  : 'hover:bg-muted text-foreground'
                              }`}
                            >
                              {m.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1.5">Salary type</label>
              <select
                value={assignForm.salaryType}
                onChange={(e) => setAssignForm(f => ({ ...f, salaryType: e.target.value }))}
                className="w-full px-3 py-2 border border-border bg-background rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="Per Month">Per Month</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1.5">Salary structure</label>
              <select
                value={assignForm.salaryStructureId}
                onChange={(e) => handleSalaryStructureChange(e.target.value)}
                className="w-full px-3 py-2 border border-border bg-background rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 font-medium"
              >
                {structures.map(s => (
                  <option key={s._id} value={s._id}>{s.name}</option>
                ))}
                <option value="custom">Custom Structure</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1.5">CTC Amount</label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-sm text-muted-foreground font-semibold">₹</span>
                <input
                  type="number"
                  placeholder="e.g. 51975"
                  value={assignForm.salaryStructureId === 'custom' ? Math.round(liveCalc.ctc) : assignForm.ctc}
                  onChange={(e) => setAssignForm(f => ({ ...f, ctc: +e.target.value }))}
                  disabled={assignForm.salaryStructureId === 'custom'}
                  className="w-full pl-7 pr-3 py-2 border border-border bg-background rounded-xl text-sm font-bold text-foreground focus:ring-2 focus:ring-primary/20 focus:outline-none disabled:bg-muted/30 disabled:cursor-not-allowed"
                />
              </div>
            </div>
          </div>

          {/* Earnings Table Header Banner */}
          <div className="space-y-3">
            <div className="bg-muted/40 border-y border-border/30 px-4 py-2 flex items-center">
              <span className="text-xs font-bold text-foreground tracking-wider uppercase">Earnings</span>
            </div>
            
            {/* Headers row */}
            <div className="grid grid-cols-12 gap-4 px-4 py-1.5 text-xs font-bold text-muted-foreground uppercase tracking-wider">
              <div className="col-span-5">Heads</div>
              <div className="col-span-4 text-center">Calculation</div>
              <div className="col-span-3 text-right">Amount</div>
            </div>

            {/* Earnings Component Rows */}
            <div className="space-y-1">
              {[
                { label: 'Basic', key: 'basic', value: liveCalc.basic, customKey: 'basic' },
                { label: 'HRA', key: 'hra', value: liveCalc.hra, customKey: 'hra' },
                { label: 'DA', key: 'da', value: liveCalc.da, customKey: 'da' },
                { label: 'Travel Allowance', key: 'conveyance', value: liveCalc.conveyance, customKey: 'conveyance' },
                { label: 'Medical Allowance', key: 'medical', value: liveCalc.medical, customKey: 'medical' },
                { label: 'Special Allowance', key: 'special', value: liveCalc.special, customKey: 'special' },
                { label: 'Other Allowance', key: 'other', value: liveCalc.other, customKey: 'other' }
              ].filter(item => visibleEarnings.includes(item.customKey)).map((item) => (
                <div key={item.label} className="grid grid-cols-12 gap-4 px-4 py-2 items-center border-b border-border/20 last:border-0 hover:bg-muted/10 transition-colors">
                  <div className="col-span-5 text-sm font-medium text-foreground">{item.label}</div>
                  <div className="col-span-4 flex justify-center">
                    <select disabled className="w-48 px-3 py-1.5 border border-border/50 bg-muted/20 rounded-lg text-xs cursor-not-allowed text-muted-foreground text-center">
                      <option>On Attendance</option>
                    </select>
                  </div>
                  <div className="col-span-3 flex justify-end items-center gap-3">
                    <div className="relative w-40">
                      <span className="absolute left-3 top-2 text-xs text-muted-foreground">₹</span>
                      {assignForm.salaryStructureId === 'custom' ? (
                        <input
                          type="number"
                          value={(assignForm.customSalary as any)[item.customKey] || ''}
                          onChange={(e) => {
                            const val = +e.target.value;
                            setAssignForm(f => ({
                              ...f,
                              customSalary: { ...f.customSalary, [item.customKey]: val }
                            }));
                          }}
                          className="w-full pl-7 pr-3 py-1.5 border border-border bg-background rounded-lg text-sm text-right font-semibold focus:ring-2 focus:ring-primary/20 focus:outline-none"
                        />
                      ) : (
                        <input type="text" disabled value={item.value} className="w-full pl-7 pr-3 py-1.5 border border-border/60 bg-muted/40 rounded-lg text-sm text-right cursor-not-allowed font-semibold text-foreground" />
                      )}
                    </div>
                    {assignForm.salaryStructureId === 'custom' && item.customKey !== 'basic' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setVisibleEarnings(prev => prev.filter(k => k !== item.customKey));
                          setAssignForm(f => ({
                            ...f,
                            customSalary: { ...f.customSalary, [item.customKey]: 0 }
                          }));
                        }}
                        className="p-1.5 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg text-red-500 hover:text-red-600 transition-colors animate-pulse"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : (
                      <div className="w-[32px]" />
                    )}
                  </div>
                </div>
              ))}
              
              {/* Dynamic Custom Allowances */}
              {assignForm.salaryStructureId === 'custom' ? (
                customEarningsList.map((item, index) => (
                  <div key={`custom-earn-${index}`} className="grid grid-cols-12 gap-4 px-4 py-2 items-center border-b border-border/20 last:border-0 hover:bg-muted/10 transition-colors">
                    <div className="col-span-5 text-sm font-medium text-foreground">{item.name}</div>
                    <div className="col-span-4 flex justify-center">
                      <select disabled className="w-48 px-3 py-1.5 border border-border/50 bg-muted/20 rounded-lg text-xs cursor-not-allowed text-muted-foreground text-center">
                        <option>On Attendance</option>
                      </select>
                    </div>
                    <div className="col-span-3 flex justify-end items-center gap-3">
                      <div className="relative w-40">
                        <span className="absolute left-3 top-2 text-xs text-muted-foreground">₹</span>
                        <input
                          type="number"
                          value={item.amount || ''}
                          onChange={(e) => {
                            const val = +e.target.value;
                            const updated = [...customEarningsList];
                            updated[index].amount = val;
                            setCustomEarningsList(updated);
                          }}
                          className="w-full pl-7 pr-3 py-1.5 border border-border bg-background rounded-lg text-sm text-right font-semibold focus:ring-2 focus:ring-primary/20 focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = customEarningsList.filter((_, i) => i !== index);
                          setCustomEarningsList(updated);
                        }}
                        className="p-1.5 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg text-red-500 hover:text-red-600 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                (liveCalc.customAllowancesVal || []).map((item: any, index: number) => (
                  <div key={`custom-earn-${index}`} className="grid grid-cols-12 gap-4 px-4 py-2 items-center border-b border-border/20 last:border-0 hover:bg-muted/10 transition-colors">
                    <div className="col-span-5 text-sm font-medium text-foreground">{item.name}</div>
                    <div className="col-span-4 flex justify-center">
                      <select disabled className="w-48 px-3 py-1.5 border border-border/50 bg-muted/20 rounded-lg text-xs cursor-not-allowed text-muted-foreground text-center">
                        <option>On Attendance</option>
                      </select>
                    </div>
                    <div className="col-span-3 flex justify-end items-center gap-3">
                      <div className="relative w-40">
                        <span className="absolute left-3 top-2 text-xs text-muted-foreground">₹</span>
                        <input type="text" disabled value={item.amount} className="w-full pl-7 pr-3 py-1.5 border border-border/60 bg-muted/40 rounded-lg text-sm text-right cursor-not-allowed font-semibold text-foreground" />
                      </div>
                      <div className="w-[32px]" />
                    </div>
                  </div>
                ))
              )}

              {/* Add Allowance Button & Dropdown Menu */}
              {assignForm.salaryStructureId === 'custom' && (
                <div className="px-4 py-2">
                  <select
                    value=""
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__ADD_CUSTOM__') {
                        setNewAllowanceName('');
                        setShowAddAllowanceModal(true);
                      } else if (['hra', 'conveyance', 'medical', 'special'].includes(val)) {
                        if (!visibleEarnings.includes(val)) {
                          setVisibleEarnings(prev => [...prev, val]);
                        }
                      } else if (val) {
                        const displayName = val;
                        if (!customEarningsList.some(ce => ce.name === displayName)) {
                          setCustomEarningsList(prev => [...prev, { name: displayName, amount: 0 }]);
                        }
                      }
                    }}
                    className="px-3 py-1.5 border border-blue-200 bg-blue-50/20 text-blue-600 rounded-lg text-xs font-semibold hover:bg-blue-50 hover:border-blue-300 focus:outline-none cursor-pointer flex items-center transition-all outline-none"
                  >
                    <option value="" disabled hidden>+ Add Allowance</option>
                    <option value="" disabled className="text-gray-400 font-normal">Select Predefined Allowances:</option>
                    {[
                      { label: 'HRA', key: 'hra' },
                      { label: 'Travel Allowance', key: 'conveyance' },
                      { label: 'Medical Allowance', key: 'medical' },
                      { label: 'Special Allowance', key: 'special' }
                    ].filter(item => !visibleEarnings.includes(item.key)).map(ha => (
                      <option key={ha.key} value={ha.key} className="text-foreground bg-background">{ha.label}</option>
                    ))}
                    {[
                      'Gratuity Earned',
                      'Long Service Allowance',
                      'Driver Allowance',
                      'Admin Allowance',
                      'Paid Leave Allowance'
                    ].filter(name => !customEarningsList.some(ce => ce.name === name)).map(name => (
                      <option key={name} value={name} className="text-foreground bg-background">{name}</option>
                    ))}
                    <option value="" disabled className="text-gray-400 font-normal">-------------------------</option>
                    <option value="__ADD_CUSTOM__" className="text-blue-600 font-bold bg-background">+ Add Custom Allowance</option>
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Compliances Section Banner */}
          <div className="space-y-4 pt-4">
            <div className="bg-muted/40 border-y border-border/30 px-4 py-2 flex items-center">
              <span className="text-xs font-bold text-foreground tracking-wider uppercase">Compliances</span>
            </div>

            {/* Unified Compliances layout stacked vertically */}
            <div className="space-y-8 px-4">
              
              {/* Employer Contributions Table */}
              <div className="space-y-2">
                <div className="grid grid-cols-12 gap-4 text-xs font-bold text-muted-foreground uppercase tracking-wider pb-2 border-b border-border/20">
                  <div className="col-span-4">Employer Contributions</div>
                  <div className="col-span-3 text-center">Calculation</div>
                  <div className="col-span-2 text-center">Included in CTC</div>
                  <div className="col-span-3 text-right">Amount</div>
                </div>

                {/* Employer PF Row */}
                <div className="grid grid-cols-12 gap-4 items-center py-1.5 border-b border-border/10 last:border-0 hover:bg-muted/10 transition-colors">
                  <div className="col-span-4 text-sm font-medium text-foreground">Employer PF</div>
                  <div className="col-span-3 flex justify-center">
                    <select
                      value={assignForm.employerPF}
                      onChange={(e) => setAssignForm(f => ({ ...f, employerPF: e.target.value }))}
                      className="w-48 px-3 py-1.5 border border-border/80 bg-background rounded-lg text-xs focus:outline-none"
                    >
                      <option value="None">None</option>
                      <option value="12% Variable">12% Variable</option>
                      <option value="₹1800 Limit">₹1800 Limit</option>
                    </select>
                  </div>
                  <div className="col-span-2 flex justify-center">
                    <input
                      type="checkbox"
                      checked={assignForm.employerPFIncluded}
                      onChange={(e) => setAssignForm(f => ({ ...f, employerPFIncluded: e.target.checked }))}
                      className="w-4 h-4 text-primary border-border focus:ring-primary rounded cursor-pointer"
                    />
                  </div>
                  <div className="col-span-3 flex justify-end">
                    <div className="relative w-48">
                      <span className="absolute left-3 top-2 text-xs text-muted-foreground">₹</span>
                      <input type="text" disabled value={liveCalc.employerPFVal} className="w-full pl-7 pr-3 py-1.5 border border-border/60 bg-muted/40 rounded-lg text-sm text-right cursor-not-allowed font-semibold text-foreground" />
                    </div>
                  </div>
                </div>

                {/* PF EDLI & Admin Charges Row */}
                <div className="grid grid-cols-12 gap-4 items-center py-1.5 border-b border-border/10 last:border-0 hover:bg-muted/10 transition-colors">
                  <div className="col-span-4 text-sm font-medium text-foreground">PF EDLI & Admin Charges</div>
                  <div className="col-span-3 flex justify-center">
                    <select
                      value={assignForm.employerEDLI}
                      onChange={(e) => setAssignForm(f => ({ ...f, employerEDLI: e.target.value }))}
                      className="w-48 px-3 py-1.5 border border-border/80 bg-background rounded-lg text-xs focus:outline-none"
                    >
                      <option value="None">None</option>
                      <option value="1% Variable">1% Variable</option>
                      <option value="0.5% Variable">0.5% Variable</option>
                    </select>
                  </div>
                  <div className="col-span-2 flex justify-center text-xs text-muted-foreground font-semibold">
                    Yes
                  </div>
                  <div className="col-span-3 flex justify-end">
                    <div className="relative w-48">
                      <span className="absolute left-3 top-2 text-xs text-muted-foreground">₹</span>
                      <input type="text" disabled value={liveCalc.employerEDLIVal || 0} className="w-full pl-7 pr-3 py-1.5 border border-border/60 bg-muted/40 rounded-lg text-sm text-right cursor-not-allowed font-semibold text-foreground" />
                    </div>
                  </div>
                </div>

                {/* Employer ESI Row */}
                <div className="grid grid-cols-12 gap-4 items-center py-1.5 border-b border-border/10 last:border-0 hover:bg-muted/10 transition-colors">
                  <div className="col-span-4 text-sm font-medium text-foreground">Employer ESI</div>
                  <div className="col-span-3 flex justify-center">
                    <select
                      value={assignForm.employerESI}
                      onChange={(e) => setAssignForm(f => ({ ...f, employerESI: e.target.value }))}
                      className="w-48 px-3 py-1.5 border border-border/80 bg-background rounded-lg text-xs focus:outline-none"
                    >
                      <option value="None">None</option>
                      <option value="3.25% Variable">3.25% Variable</option>
                    </select>
                  </div>
                  <div className="col-span-2 flex justify-center">
                    <input
                      type="checkbox"
                      checked={assignForm.employerESIIncluded}
                      onChange={(e) => setAssignForm(f => ({ ...f, employerESIIncluded: e.target.checked }))}
                      className="w-4 h-4 text-primary border-border focus:ring-primary rounded cursor-pointer"
                    />
                  </div>
                  <div className="col-span-3 flex justify-end">
                    <div className="relative w-48">
                      <span className="absolute left-3 top-2 text-xs text-muted-foreground">₹</span>
                      <input type="text" disabled value={liveCalc.employerESIVal} className="w-full pl-7 pr-3 py-1.5 border border-border/60 bg-muted/40 rounded-lg text-sm text-right cursor-not-allowed font-semibold text-foreground" />
                    </div>
                  </div>
                </div>

                {/* Employer LWF Row */}
                <div className="grid grid-cols-12 gap-4 items-center py-1.5 border-b border-border/10 last:border-0 hover:bg-muted/10 transition-colors">
                  <div className="col-span-4 text-sm font-medium text-foreground">Employer LWF</div>
                  <div className="col-span-3 flex justify-center">
                    <select
                      value={assignForm.employerLWF}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAssignForm(f => ({ ...f, employerLWF: val }));
                        if (val !== 'None') {
                          toast.success('Success! LWF Retrieved');
                        }
                      }}
                      className="w-48 px-3 py-1.5 border border-border/80 bg-background rounded-lg text-xs focus:outline-none"
                    >
                      {INDIAN_STATES.map(st => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2 flex justify-center">
                    <input
                      type="checkbox"
                      checked={true}
                      disabled
                      className="w-4 h-4 text-primary border-border focus:ring-primary rounded cursor-not-allowed opacity-70"
                    />
                  </div>
                  <div className="col-span-3 flex justify-end">
                    <div className="relative w-48">
                      <span className="absolute left-3 top-2 text-xs text-muted-foreground">₹</span>
                      <input type="text" disabled value={liveCalc.employerLWFVal || 0} className="w-full pl-7 pr-3 py-1.5 border border-border/60 bg-muted/40 rounded-lg text-sm text-right cursor-not-allowed font-semibold text-foreground" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Employee Contributions Table */}
              <div className="space-y-2">
                <div className="grid grid-cols-12 gap-4 text-xs font-bold text-muted-foreground uppercase tracking-wider pb-2 border-b border-border/20">
                  <div className="col-span-4">Employee Contributions</div>
                  <div className="col-span-3 text-center">Calculation</div>
                  <div className="col-span-2 text-center"></div>
                  <div className="col-span-3 text-right">Amount</div>
                </div>

                {/* Employee PF Row */}
                <div className="grid grid-cols-12 gap-4 items-center py-1.5 border-b border-border/10 last:border-0 hover:bg-muted/10 transition-colors">
                  <div className="col-span-4 text-sm font-medium text-foreground">Employee PF</div>
                  <div className="col-span-3 flex justify-center">
                    <select
                      value={assignForm.employeePF}
                      onChange={(e) => setAssignForm(f => ({ ...f, employeePF: e.target.value }))}
                      className="w-48 px-3 py-1.5 border border-border/80 bg-background rounded-lg text-xs focus:outline-none"
                    >
                      <option value="None">None</option>
                      <option value="12% Variable">12% Variable</option>
                      <option value="₹1800 Limit">₹1800 Limit</option>
                    </select>
                  </div>
                  <div className="col-span-2"></div>
                  <div className="col-span-3 flex justify-end">
                    <div className="relative w-48">
                      <span className="absolute left-3 top-2 text-xs text-muted-foreground">₹</span>
                      <input type="text" disabled value={liveCalc.employeePFVal} className="w-full pl-7 pr-3 py-1.5 border border-border/60 bg-muted/40 rounded-lg text-sm text-right cursor-not-allowed font-semibold text-foreground" />
                    </div>
                  </div>
                </div>

                {/* Employee ESI Row */}
                <div className="grid grid-cols-12 gap-4 items-center py-1.5 border-b border-border/10 last:border-0 hover:bg-muted/10 transition-colors">
                  <div className="col-span-4 text-sm font-medium text-foreground">Employee ESI</div>
                  <div className="col-span-3 flex justify-center">
                    <select
                      value={assignForm.employeeESI}
                      onChange={(e) => setAssignForm(f => ({ ...f, employeeESI: e.target.value }))}
                      className="w-48 px-3 py-1.5 border border-border/80 bg-background rounded-lg text-xs focus:outline-none"
                    >
                      <option value="None">None</option>
                      <option value="0.75% Variable">0.75% Variable</option>
                    </select>
                  </div>
                  <div className="col-span-2"></div>
                  <div className="col-span-3 flex justify-end">
                    <div className="relative w-48">
                      <span className="absolute left-3 top-2 text-xs text-muted-foreground">₹</span>
                      <input type="text" disabled value={liveCalc.employeeESIVal} className="w-full pl-7 pr-3 py-1.5 border border-border/60 bg-muted/40 rounded-lg text-sm text-right cursor-not-allowed font-semibold text-foreground" />
                    </div>
                  </div>
                </div>

                {/* Professional Tax Row */}
                <div className="grid grid-cols-12 gap-4 items-center py-1.5 border-b border-border/10 last:border-0 hover:bg-muted/10 transition-colors">
                  <div className="col-span-4 text-sm font-medium text-foreground">Professional Tax</div>
                  <div className="col-span-3 flex justify-center">
                    <select
                      value={assignForm.employeePT}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAssignForm(f => ({
                          ...f,
                          employeePT: val,
                          employeeLWF: val,
                          employerLWF: val
                        }));
                        if (val !== 'None') {
                          toast.success('Success! LWF Retrieved');
                        }
                      }}
                      className="w-48 px-3 py-1.5 border border-border/80 bg-background rounded-lg text-xs focus:outline-none"
                    >
                      {INDIAN_STATES.map(st => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2"></div>
                  <div className="col-span-3 flex justify-end">
                    <div className="relative w-48">
                      <span className="absolute left-3 top-2 text-xs text-muted-foreground">₹</span>
                      <input type="text" disabled value={liveCalc.ptVal || 0} className="w-full pl-7 pr-3 py-1.5 border border-border/60 bg-muted/40 rounded-lg text-sm text-right cursor-not-allowed font-semibold text-foreground" />
                    </div>
                  </div>
                </div>

                {/* Employee LWF Row */}
                <div className="grid grid-cols-12 gap-4 items-center py-1.5 border-b border-border/10 last:border-0 hover:bg-muted/10 transition-colors">
                  <div className="col-span-4 text-sm font-medium text-foreground">Employee LWF</div>
                  <div className="col-span-3 flex justify-center">
                    <select
                      value={assignForm.employeeLWF}
                      onChange={(e) => setAssignForm(f => ({ ...f, employeeLWF: e.target.value }))}
                      className="w-48 px-3 py-1.5 border border-border/80 bg-background rounded-lg text-xs focus:outline-none"
                      disabled
                    >
                      {INDIAN_STATES.map(st => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2"></div>
                  <div className="col-span-3 flex justify-end">
                    <div className="relative w-48">
                      <span className="absolute left-3 top-2 text-xs text-muted-foreground">₹</span>
                      <input type="text" disabled value={liveCalc.employeeLWFVal || 0} className="w-full pl-7 pr-3 py-1.5 border border-border/60 bg-muted/40 rounded-lg text-sm text-right cursor-not-allowed font-semibold text-foreground" />
                    </div>
                  </div>
                </div>
              </div>

            </div>
          </div>

          {/* Deductions Section Banner */}
          <div className="space-y-4 pt-4">
            <div className="bg-muted/40 border-y border-border/30 px-4 py-2 flex items-center">
              <span className="text-xs font-bold text-foreground tracking-wider uppercase">Deductions</span>
            </div>

            {/* Table headers */}
            <div className="grid grid-cols-12 gap-4 px-4 py-1.5 text-xs font-bold text-muted-foreground uppercase tracking-wider">
              <div className="col-span-5">Heads</div>
              <div className="col-span-4 text-center">Calculation</div>
              <div className="col-span-3 text-right">Amount</div>
            </div>

            {/* Custom Deductions list */}
            <div className="space-y-2">
              {assignForm.customDeductions.length === 0 ? (
                <div className="px-4 py-2 text-sm text-muted-foreground italic">
                  No Deductions Added
                </div>
              ) : (
                assignForm.customDeductions.map((ded, index) => (
                  <div key={index} className="grid grid-cols-12 gap-4 px-4 py-2 items-center border-b border-border/10 last:border-0 hover:bg-muted/5 transition-colors animate-fadeIn">
                    <div className="col-span-5">
                      <input
                        type="text"
                        placeholder="e.g. Transport Charges"
                        value={ded.name}
                        onChange={(e) => {
                          const updated = [...assignForm.customDeductions];
                          updated[index].name = e.target.value;
                          setAssignForm(f => ({ ...f, customDeductions: updated }));
                        }}
                        className="w-full px-3 py-1.5 border border-border bg-background rounded-lg text-sm font-medium focus:ring-2 focus:ring-primary/20 focus:outline-none"
                      />
                    </div>
                    <div className="col-span-4 flex justify-center">
                      <select
                        value={ded.calculation}
                        onChange={(e) => {
                          const updated = [...assignForm.customDeductions];
                          updated[index].calculation = e.target.value;
                          setAssignForm(f => ({ ...f, customDeductions: updated }));
                        }}
                        className="w-48 px-3 py-1.5 border border-border bg-background rounded-lg text-xs font-semibold focus:outline-none"
                      >
                        <option value="Flat Rate">Flat Rate</option>
                        <option value="On Attendance">On Attendance</option>
                      </select>
                    </div>
                    <div className="col-span-3 flex justify-end items-center gap-3">
                      <div className="relative w-40">
                        <span className="absolute left-3 top-2 text-xs text-muted-foreground">₹</span>
                        <input
                          type="number"
                          placeholder="0"
                          value={ded.amount || ''}
                          onChange={(e) => {
                            const updated = [...assignForm.customDeductions];
                            updated[index].amount = +e.target.value;
                            setAssignForm(f => ({ ...f, customDeductions: updated }));
                          }}
                          className="w-full pl-7 pr-3 py-1.5 border border-border bg-background rounded-lg text-sm text-right font-semibold focus:ring-2 focus:ring-primary/20 focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = assignForm.customDeductions.filter((_, i) => i !== index);
                          setAssignForm(f => ({ ...f, customDeductions: updated }));
                        }}
                        className="p-1.5 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg text-red-500 hover:text-red-600 transition-colors animate-pulse"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}

              {/* Add Deduction Link */}
              <div className="px-4 py-2">
                <button
                  type="button"
                  onClick={() => {
                    setAssignForm(f => ({
                      ...f,
                      customDeductions: [
                        ...f.customDeductions,
                        { name: '', calculation: 'Flat Rate', amount: 0 }
                      ]
                    }));
                  }}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 transition-colors flex items-center gap-1"
                >
                  + Add Deduction
                </button>
              </div>
            </div>
          </div>

          {/* Government Registration Numbers */}
          <div className="px-4 pt-4 pb-2 space-y-3">
            <div className="bg-muted/40 border-y border-border/30 -mx-4 px-4 py-2 flex items-center mb-3">
              <span className="text-xs font-bold text-foreground tracking-wider uppercase">Government Registration Numbers</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Assigned by government. Needed for PF &amp; ESI compliance reports uploaded to EPFO/ESIC portal.
            </p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-foreground block mb-1">
                  UAN Number
                  <span className="ml-1 text-[10px] font-normal text-muted-foreground">(12-digit · EPFO/PF)</span>
                </label>
                <input
                  type="text"
                  maxLength={12}
                  placeholder="e.g. 101234567890"
                  value={assignForm.uanNumber}
                  onChange={(e) => setAssignForm(f => ({ ...f, uanNumber: e.target.value.replace(/\D/g, '').slice(0, 12) }))}
                  className="w-full px-3 py-2 border border-border bg-background rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 font-mono tracking-widest"
                />
                {assignForm.uanNumber && assignForm.uanNumber.length > 0 && assignForm.uanNumber.length !== 12 && (
                  <p className="text-[10px] text-amber-500 mt-1">UAN must be exactly 12 digits</p>
                )}
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground block mb-1">
                  ESIC IP Number
                  <span className="ml-1 text-[10px] font-normal text-muted-foreground">(Insurance No. · ESIC)</span>
                </label>
                <input
                  type="text"
                  maxLength={17}
                  placeholder="e.g. 31-00-123456-000-0001"
                  value={assignForm.esicNumber}
                  onChange={(e) => setAssignForm(f => ({ ...f, esicNumber: e.target.value }))}
                  className="w-full px-3 py-2 border border-border bg-background rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 font-mono"
                />
              </div>
            </div>
          </div>

          {/* Bottom Bar: Gross, Net & Total CTC Display */}
          <div className="pt-6 border-t border-border/40 flex justify-between items-center px-4">
            <div className="flex flex-col md:flex-row md:items-center gap-6">
              <div>
                <span className="text-sm font-bold text-muted-foreground">Gross Salary:</span>
                <span className="text-lg font-black text-foreground ml-2">
                  {F(Math.round(liveCalc.gross))}/Month
                </span>
              </div>
              <div className="bg-emerald-50 dark:bg-emerald-950/20 px-3 py-1 border border-emerald-100 dark:border-emerald-900/30 rounded-lg flex items-center gap-2">
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">Take Home (Net):</span>
                <span className="text-sm font-black text-emerald-700 dark:text-emerald-300">
                  {F(Math.round(liveCalc.net))}/Month
                </span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-sm font-bold text-muted-foreground">Total CTC:</span>
              <span className="text-xl font-black text-foreground ml-2">
                {F(Math.round(liveCalc.ctc))}/Month
              </span>
            </div>
          </div>

        </Card>

        {showAddAllowanceModal && (
          <div className="fixed inset-0 bg-black/40 flex items-start justify-center pt-[25vh] z-50 animate-fadeIn">
            <div className="bg-background border border-border rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-slideUp">
              {/* Header */}
              <div className="flex justify-between items-center px-6 py-4 border-b border-border/40">
                <h2 className="text-base font-bold text-foreground">Add Custom Allowances</h2>
                <button
                  type="button"
                  onClick={() => setShowAddAllowanceModal(false)}
                  className="text-muted-foreground hover:text-foreground transition-colors p-1.5 rounded-full hover:bg-muted"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              {/* Body */}
              <div className="p-6 space-y-4">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground block mb-2">Enter Custom Allowance Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Dearness Allowance"
                    value={newAllowanceName}
                    onChange={(e) => setNewAllowanceName(e.target.value)}
                    className="w-full px-3 py-2 border border-border bg-background rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomAllowance();
                      }
                    }}
                  />
                </div>
              </div>
              
              {/* Footer */}
              <div className="flex justify-end gap-3 px-6 py-4 border-t border-border/40 bg-muted/20">
                <button
                  type="button"
                  onClick={() => setShowAddAllowanceModal(false)}
                  className="px-4 py-2 border border-border rounded-xl text-xs font-semibold text-foreground hover:bg-muted transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAddCustomAllowance}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors"
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const handlePrintPayslip = () => {
    const printContent = document.getElementById('printable-payslip')?.innerHTML;
    if (!printContent) return;

    const win = window.open('', '_blank');
    if (!win) {
      toast.error('Please allow popups to print');
      return;
    }

    win.document.write(`
      <html>
        <head>
          <title>Payslip - ${payslipPayPeriod}</title>
          <style>
            body {
              font-family: system-ui, -apple-system, sans-serif;
              margin: 20px;
              color: #1a202c;
              background: #fff;
            }
            .w-20 { width: 5rem; height: 5rem; border: 2px dashed #cbd5e0; border-radius: 0.25rem; display: flex; flex-direction: column; align-items: center; justify-content: center; background-color: #f7fafc; font-size: 10px; color: #a0aec0; font-weight: 700; padding: 0.25rem; user-select: none; }
            .flex { display: flex; }
            .flex-col { flex-direction: column; }
            .items-center { align-items: center; }
            .justify-center { justify-content: center; }
            .bg-gray-50 { background-color: #f7fafc; }
            .font-bold { font-weight: 700; }
            .w-full { width: 100%; }
            .bg-transparent { background-color: transparent; }
            .text-lg { font-size: 1.125rem; }
            .text-gray-900 { color: #1a202c; }
            .px-2 { padding-left: 0.5rem; padding-right: 0.5rem; }
            .py-0.5 { padding-top: 0.125rem; padding-bottom: 0.125rem; }
            .focus\\:outline-none:focus { outline: none; }
            .space-y-1 > * + * { margin-top: 0.25rem; }
            .flex-1 { flex: 1 1 0%; }
            .min-w-\\[300px\\] { min-width: 300px; }
            .text-xs { font-size: 0.75rem; }
            .text-gray-600 { color: #4a5568; }
            .resize-none { resize: none; }
            .text-right { text-align: right; }
            .text-md { font-size: 1rem; }
            .text-gray-800 { color: #2d3748; }
            .uppercase { text-transform: uppercase; }
            .tracking-wide { letter-spacing: 0.025em; }
            .text-gray-500 { color: #718096; }
            .mt-1 { margin-top: 0.25rem; }
            .border-t { border-top: 1px solid #e2e8f0; }
            .my-4 { margin-top: 1rem; margin-bottom: 1rem; }
            .grid { display: grid; }
            .grid-cols-1 { grid-template-columns: repeat(1, minmax(0, 1fr)); }
            .md\\:grid-cols-12 { grid-template-columns: repeat(12, minmax(0, 1fr)); }
            .gap-6 { gap: 1.5rem; }
            .items-start { align-items: flex-start; }
            .md\\:col-span-7 { grid-column: span 7 / span 7; }
            .grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
            .gap-y-2 { row-gap: 0.5rem; }
            .font-semibold { font-weight: 600; }
            .col-span-2 { grid-column: span 2 / span 2; }
            .md\\:col-span-5 { grid-column: span 5 / span 5; }
            .justify-end { justify-content: flex-end; }
            .text-xl { font-size: 1.25rem; }
            .text-emerald-600 { color: #38a169; }
            .tracking-wider { letter-spacing: 0.05em; }
            .md\\:grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
            .border { border: 1px solid #e2e8f0; }
            .rounded-xl { border-radius: 0.75rem; }
            .overflow-hidden { overflow: hidden; }
            .bg-gray-100 { background-color: #f7fafc; }
            .border-b { border-bottom: 1px solid #e2e8f0; }
            .px-3 { padding-left: 0.75rem; padding-right: 0.75rem; }
            .py-2 { padding-top: 0.5rem; padding-bottom: 0.5rem; }
            .text-left { text-align: left; }
            .font-medium { font-weight: 500; }
            .divide-y > * + * { border-top: 1px solid #e2e8f0; }
            .bg-emerald-50\\/50 { background-color: rgba(240, 253, 244, 0.5); }
            .border-emerald-100 { border-color: #d1fae5; }
            .p-6 { padding: 1.5rem; }
            .text-center { text-align: center; }
            .my-6 { margin-top: 1.5rem; margin-bottom: 1.5rem; }
            .block { display: block; }
            .mb-1 { margin-bottom: 0.25rem; }
            .mb-3 { margin-bottom: 0.75rem; }
            .text-2xl { font-size: 1.5rem; }
            .text-emerald-700 { color: #276749; }
            .italic { font-style: italic; }
            .mt-3 { margin-top: 0.75rem; }
            .mt-8 { margin-top: 2rem; }
            .pt-4 { padding-top: 1rem; }
            
            @media print {
              body { margin: 0; }
              input, textarea {
                border: none !important;
                outline: none !important;
                background: transparent !important;
                padding: 0 !important;
              }
            }
          </style>
        </head>
        <body>
          <div style="max-width: 800px; margin: 0 auto;">
            \${printContent}
          </div>
          <script>
            // Replace inputs with their text values for print
            const inputs = document.querySelectorAll('input, textarea');
            inputs.forEach(input => {
              const span = document.createElement('span');
              span.textContent = input.value;
              span.className = input.className;
              span.style.fontWeight = 'bold';
              input.parentNode.replaceChild(span, input);
            });
            // Hide the logo upload box instruction if not printed
            const logoBox = document.querySelector('.w-20');
            if (logoBox && logoBox.innerText.includes('Upload')) {
              logoBox.style.display = 'none';
            }
            window.onload = function() {
              window.print();
              setTimeout(function() { window.close(); }, 500);
            };
          <\/script>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fadeIn">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Salary Configuration</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Manage master salary structures and customize individual staff packages</p>
        </div>
        {activeTab === 'structures' && canEdit && (
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4 mr-2" /> New Structure
          </Button>
        )}
      </div>

      {/* Modern Tabs */}
      <div className="flex border-b border-border/60 animate-fadeIn">
        <button
          onClick={() => handleTabChange('structures')}
          className={`px-5 py-3 text-sm font-semibold transition-all border-b-2 -mb-[2px] flex items-center gap-2 ${
            activeTab === 'structures'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <FileText className="w-4 h-4" />
          Salary Structures
        </button>
        <button
          onClick={() => handleTabChange('assignments')}
          className={`px-5 py-3 text-sm font-semibold transition-all border-b-2 -mb-[2px] flex items-center gap-2 ${
            activeTab === 'assignments'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Users className="w-4 h-4" />
          Staff Salary Details
        </button>
      </div>

      {activeTab === 'structures' ? (
        /* STRUCTURES TAB */
        isLoading ? (
          <div className="grid md:grid-cols-2 gap-4">
            {[1, 2].map(i => (
              <div key={i} className="h-48 rounded-2xl bg-muted animate-pulse" />
            ))}
          </div>
        ) : structures.length === 0 ? (
          <Card className="p-16 text-center animate-fadeIn">
            <IndianRupee className="w-12 h-12 mx-auto mb-4 text-muted-foreground/40" />
            <h3 className="font-semibold text-foreground">No Salary Structures Yet</h3>
            <p className="text-sm text-muted-foreground mt-1">Create a structure to define how payroll is calculated.</p>
            {canEdit && <Button className="mt-4" onClick={openCreate}><Plus className="w-4 h-4 mr-2" />Create First Structure</Button>}
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 gap-4 animate-fadeIn">
            {structures.map((s, i) => {
              const isExpanded = expandedId === s._id;
              return (
                <Card
                  key={s._id}
                  className="overflow-hidden border border-border/60 hover:border-primary/40 transition-colors"
                  style={{ animationDelay: `${i * 80}ms` }}
                >
                  {/* Card Header */}
                  <div className="px-5 py-4 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${s.isDefault ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground'}`}>
                        {s.isDefault ? <Star className="w-5 h-5 fill-current" /> : <IndianRupee className="w-5 h-5" />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-bold text-foreground">{s.name}</h3>
                          {s.isDefault && (
                            <span className="px-2 py-0.5 rounded-full bg-primary/15 text-primary text-xs font-semibold border border-primary/30">
                              Default
                            </span>
                          )}
                          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${s.isActive ? 'bg-emerald-500/15 text-emerald-600' : 'bg-muted text-muted-foreground'}`}>
                            {s.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                        {s.description && <p className="text-sm text-muted-foreground mt-0.5 truncate">{s.description}</p>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {canEdit && (
                        <>
                          <button onClick={() => openEdit(s)} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground">
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button onClick={() => setDeleteModal(s)} className="p-1.5 rounded-lg hover:bg-red-500/10 transition-colors text-muted-foreground hover:text-red-500">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      <button onClick={() => setExpandedId(isExpanded ? null : s._id)}
                        className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="px-5 pb-4 grid grid-cols-3 gap-3">
                    {[
                      { label: 'HRA', value: s.hraType === 'Percentage' ? `${s.hraPercent}%` : `₹${s.hraPercent}` },
                      { label: 'PF', value: `${s.pfPercent}%` },
                      { label: 'Prof. Tax', value: s.professionalTaxState && s.professionalTaxState !== 'None' ? s.professionalTaxState : `₹${s.professionalTax}` },
                    ].map(item => (
                      <div key={item.label} className="bg-muted/50 rounded-lg p-2.5 text-center">
                        <p className="text-sm font-bold text-foreground">{item.value}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{item.label}</p>
                      </div>
                    ))}
                  </div>

                  {/* Expanded Details */}
                  {isExpanded && (
                    <div className="border-t border-border/40 px-5 py-4 space-y-4 animate-fadeIn">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Earnings</p>
                          <div className="space-y-1.5 text-sm">
                            {[
                              ['HRA', s.hraType === 'Percentage' ? `${s.hraPercent}% of Basic` : `₹${s.hraPercent} fixed`],
                              ['DA', s.daType === 'Percentage' ? `${s.daPercent}% of Basic` : `₹${s.daPercent} fixed`],
                              ['Special', s.specialAllowanceType === 'Percentage' ? `${s.specialAllowancePercent}% of Basic` : `₹${s.specialAllowancePercent} fixed`],
                              ['Conveyance', s.conveyanceAllowanceType === 'Percentage' ? `${s.conveyanceAllowance}% of Basic` : `₹${s.conveyanceAllowance} fixed`],
                              ['Medical', s.medicalAllowanceType === 'Percentage' ? `${s.medicalAllowance}% of Basic` : `₹${s.medicalAllowance} fixed`],
                            ].map(([k, v]) => (
                              <div key={k} className="flex justify-between">
                                <span className="text-muted-foreground">{k}</span>
                                <span className="font-medium text-foreground">{v}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Deductions</p>
                          <div className="space-y-1.5 text-sm">
                            {[
                              ['PF', `${s.pfPercent}% of Basic`],
                              ['ESI', `${s.esiPercent}% (if ≤ ₹${s.esiThreshold})`],
                              ['Prof. Tax', s.professionalTaxState && s.professionalTaxState !== 'None' ? s.professionalTaxState : `₹${s.professionalTax}/mo`],
                              ['TDS', `₹${s.tds}/mo`],
                            ].map(([k, v]) => (
                              <div key={k} className="flex justify-between">
                                <span className="text-muted-foreground">{k}</span>
                                <span className="font-medium text-foreground">{v}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )
      ) : (
        /* STAFF ASSIGNMENTS TAB */
        <div className="space-y-4 animate-fadeIn">
          {/* Filters Bar */}
          <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
            <div className="relative w-full md:w-80">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search staff name or department..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border border-border/80 bg-background rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              />
            </div>
            <div className="text-sm font-medium text-muted-foreground">
              Total Count: <span className="text-foreground font-semibold">{filteredEmployees.length}</span>
            </div>
          </div>

          {/* Table Container */}
          <div className="bg-card border border-border/50 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-muted/50 border-b border-border/40 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    <th className="px-5 py-3">Name</th>
                    <th className="px-5 py-3">Job Title / Dept</th>
                    <th className="px-5 py-3">CTC (Annual)</th>
                    <th className="px-5 py-3 text-right">Basic</th>
                    <th className="px-5 py-3 text-right">Employer PF</th>
                    <th className="px-5 py-3 text-right">Employer ESI</th>
                    <th className="px-5 py-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30 text-sm">
                  {employeesLoading ? (
                    [1, 2, 3].map(i => (
                      <tr key={i} className="animate-pulse">
                        <td colSpan={7} className="px-5 py-4"><div className="h-4 bg-muted rounded w-2/3 mx-auto" /></td>
                      </tr>
                    ))
                  ) : filteredEmployees.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-8 text-center text-muted-foreground">No employees found.</td>
                    </tr>
                  ) : (
                    filteredEmployees.map(emp => {
                      const deptName = typeof emp.department === 'object' ? (emp.department as any)?.name || 'N/A' : 'N/A';
                      const desigName = typeof emp.designation === 'object' ? (emp.designation as any)?.title || 'N/A' : 'N/A';
                      const formattedCTC = emp.ctc && emp.ctc > 0 ? F(emp.ctc) : null;
                      const basicAmount = emp.salary?.basic || emp.basicSalary || 0;

                      const mockCalc = calc(
                        Math.round((emp.ctc || 0) / 12),
                        emp.salaryStructureId || 'custom',
                        emp.employerPF || '12% Variable',
                        emp.employeePF || '12% Variable',
                        emp.employerESI || '3.25% Variable',
                        emp.employeeESI || '0.75% Variable',
                        emp.employerEDLI || 'None',
                        emp.employerPFIncluded !== false,
                        emp.employerESIIncluded !== false,
                        emp.employerLWF || 'None',
                        emp.employeeLWF || 'None',
                        emp.employeePT || 'None',
                        emp.customDeductions || [],
                        emp.salary
                      );

                      return (
                        <tr key={emp._id} className="hover:bg-muted/30 transition-colors">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
                                {emp.firstName[0]}{emp.lastName?.[0] || ''}
                              </div>
                              <div>
                                <p className="font-semibold text-foreground">{emp.firstName} {emp.lastName}</p>
                                <p className="text-xs text-muted-foreground">ID: {emp.employeeId}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            <p className="font-medium text-foreground">{desigName}</p>
                            <p className="text-xs text-muted-foreground">{deptName}</p>
                          </td>
                          <td className="px-5 py-3.5">
                            {formattedCTC ? (
                              <span className="font-semibold text-foreground">{formattedCTC}</span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 border border-amber-500/20 text-xs font-medium flex items-center gap-1 w-fit">
                                <ShieldAlert className="w-3 h-3" /> Not Set
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-right font-medium text-foreground">
                            {F(basicAmount)}
                          </td>
                          <td className="px-5 py-3.5 text-right text-muted-foreground">
                            {F(mockCalc.employerPFVal)}
                          </td>
                          <td className="px-5 py-3.5 text-right text-muted-foreground">
                            {F(mockCalc.employerESIVal)}
                          </td>
                          <td className="px-5 py-3.5 text-center">
                            <button
                              onClick={() => navigate(`/payroll/salary-structure/assign/${emp._id}`)}
                              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-primary/15 text-primary hover:bg-primary hover:text-white transition-all"
                            >
                              Update Staff Salary
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Structure Create / Edit Modal */}
      <Modal
        isOpen={modal !== null}
        onClose={() => setModal(null)}
        title={modal === 'create' ? 'New Salary Structure' : 'Edit Salary Structure'}
        size="lg"
      >
        <div className="space-y-5 max-h-[70vh] overflow-y-auto pr-1">
          {/* Basic Info */}
          <div className="grid grid-cols-1 gap-4">
            <Input
              label="Structure Name *"
              placeholder="e.g. Developer Grade A"
              value={form.name}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, name: e.target.value }))}
            />
            <Input
              label="Description"
              placeholder="Optional description"
              value={form.description}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, description: e.target.value }))}
            />
          </div>

          {/* Earnings */}
          <div>
            <p className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
              <span className="w-2 h-2 bg-emerald-500 rounded-full" /> Earnings
            </p>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5">
              {[
                { key: 'hraPercent', typeKey: 'hraType', label: 'HRA', customKey: 'hra' },
                { key: 'daPercent', typeKey: 'daType', label: 'DA', customKey: 'da' },
                { key: 'specialAllowancePercent', typeKey: 'specialAllowanceType', label: 'Special', customKey: 'special' },
                { key: 'conveyanceAllowance', typeKey: 'conveyanceAllowanceType', label: 'Travel', customKey: 'conveyance' },
                { key: 'medicalAllowance', typeKey: 'medicalAllowanceType', label: 'Medical', customKey: 'medical' },
                { key: 'otherAllowances', typeKey: 'otherAllowancesType', label: 'Other', customKey: 'other' },
              ].filter(item => structureVisibleEarnings.includes(item.customKey)).map(({ key, typeKey, label, customKey }) => {
                const currentType = (form as any)[typeKey] || 'Flat';
                const hint = currentType === 'Percentage' ? '% of Basic' : 'Fixed amount';
                return (
                  <div key={key} className="space-y-1 relative group">
                    <label className="text-xs font-semibold text-foreground ml-1">{label}</label>
                    <div className="flex gap-1.5 items-center">
                      <select
                        value={currentType}
                        onChange={(e) => setForm(f => ({ ...f, [typeKey]: e.target.value as 'Flat' | 'Percentage' }))}
                        className="h-[38px] px-2 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary w-[76px] shrink-0 transition-all duration-200"
                      >
                        <option value="Flat">Flat</option>
                        <option value="Percentage">%</option>
                      </select>
                      <Input
                        type="number"
                        value={(form as any)[key]}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          setForm(f => ({ ...f, [key]: +e.target.value }))}
                        className="flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setStructureVisibleEarnings(prev => prev.filter(k => k !== customKey));
                          setForm(f => ({ ...f, [key]: 0 }));
                        }}
                        className="absolute -top-1 -right-1 opacity-0 group-hover:opacity-100 p-1 bg-red-50 text-red-500 rounded-full transition-all shadow-sm"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    <p className="text-[11px] text-muted-foreground ml-1">{hint}</p>
                  </div>
                );
              })}

              {form.customAllowances.map((ca, index) => {
                const hint = ca.type === 'Percentage' ? '% of Basic' : 'Fixed amount';
                return (
                  <div key={`ca-${index}`} className="space-y-1 relative group">
                    <label className="text-xs font-semibold text-foreground ml-1">{ca.name}</label>
                    <div className="flex gap-1.5 items-center">
                      <select
                        value={ca.type}
                        onChange={(e) => {
                          const updated = [...form.customAllowances];
                          updated[index].type = e.target.value as 'Flat' | 'Percentage';
                          setForm(f => ({ ...f, customAllowances: updated }));
                        }}
                        className="h-[38px] px-2 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary w-[76px] shrink-0 transition-all duration-200"
                      >
                        <option value="Flat">Flat</option>
                        <option value="Percentage">%</option>
                      </select>
                      <Input
                        type="number"
                        value={ca.amount}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                          const updated = [...form.customAllowances];
                          updated[index].amount = +e.target.value;
                          setForm(f => ({ ...f, customAllowances: updated }));
                        }}
                        className="flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const updated = form.customAllowances.filter((_, i) => i !== index);
                          setForm(f => ({ ...f, customAllowances: updated }));
                        }}
                        className="absolute -top-1 -right-1 opacity-0 group-hover:opacity-100 p-1 bg-red-50 text-red-500 rounded-full transition-all shadow-sm"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    <p className="text-[11px] text-muted-foreground ml-1">{hint}</p>
                  </div>
                );
              })}

              <div className="flex items-center pt-5">
                <select
                  value=""
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__ADD_CUSTOM__') {
                      setNewStructureAllowanceName('');
                      setShowAddStructureAllowanceModal(true);
                    } else if (['hra', 'conveyance', 'medical', 'special', 'da', 'other'].includes(val)) {
                      if (!structureVisibleEarnings.includes(val)) {
                        setStructureVisibleEarnings(prev => [...prev, val]);
                      }
                    } else if (val) {
                      const displayName = val;
                      if (!form.customAllowances.some(ce => ce.name === displayName)) {
                        setForm(f => ({
                          ...f,
                          customAllowances: [...f.customAllowances, { name: displayName, amount: 0, type: 'Flat' }]
                        }));
                      }
                    }
                  }}
                  className="px-3 py-1.5 border border-blue-200 bg-blue-50/20 text-blue-600 rounded-lg text-xs font-semibold hover:bg-blue-50 hover:border-blue-300 focus:outline-none cursor-pointer w-full transition-all outline-none"
                >
                  <option value="" disabled hidden>+ Add Allowance</option>
                  <option value="" disabled className="text-gray-400 font-normal">Select Predefined Allowances:</option>
                  {[
                    { label: 'HRA', key: 'hra' },
                    { label: 'DA', key: 'da' },
                    { label: 'Travel Allowance', key: 'conveyance' },
                    { label: 'Medical Allowance', key: 'medical' },
                    { label: 'Special Allowance', key: 'special' },
                    { label: 'Other Allowance', key: 'other' }
                  ].filter(item => !structureVisibleEarnings.includes(item.key)).map(ha => (
                    <option key={ha.key} value={ha.key} className="text-foreground bg-background">{ha.label}</option>
                  ))}
                  {[
                    'Gratuity Earned',
                    'Long Service Allowance',
                    'Driver Allowance',
                    'Admin Allowance',
                    'Paid Leave Allowance'
                  ].filter(name => !form.customAllowances.some(ce => ce.name === name)).map(name => (
                    <option key={name} value={name} className="text-foreground bg-background">{name}</option>
                  ))}
                  <option value="" disabled className="text-gray-400 font-normal">-------------------------</option>
                  <option value="__ADD_CUSTOM__" className="text-blue-600 font-bold bg-background">+ Add Custom Allowance</option>
                </select>
              </div>

            </div>
          </div>

          {/* Deductions */}
          <div>
            <p className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
              <span className="w-2 h-2 bg-red-500 rounded-full" /> Deductions
            </p>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {[
                { key: 'pfPercent', label: 'PF %', hint: '% of Basic' },
                { key: 'esiPercent', label: 'ESI %', hint: '% of Gross' },
                { key: 'esiThreshold', label: 'ESI Threshold ₹', hint: 'Max gross for ESI' },
                { key: 'professionalTaxState', label: 'Prof. Tax State', hint: 'State wise deduction', isSelect: true },
                // { key: 'tds', label: 'TDS ₹', hint: 'Fixed/month' },
              ].map(({ key, label, hint, isSelect }: any) => (
                <div key={key}>
                  {isSelect ? (
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground block mb-1.5 ml-1">{label}</label>
                      <select
                        value={(form as any)[key] || 'None'}
                        onChange={(e) => {
                          const stateVal = e.target.value;
                          const ptAmount = (stateVal && PT_STATES.includes(stateVal)) ? 200 : 0;
                          setForm(f => ({ ...f, professionalTaxState: stateVal, professionalTax: ptAmount }));
                        }}
                        className="w-full px-3 py-2 border border-border bg-background rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 appearance-none"
                      >
                        {INDIAN_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                  ) : (
                    <Input
                      type="number"
                      label={label}
                      value={(form as any)[key]}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setForm(f => ({ ...f, [key]: +e.target.value }))}
                    />
                  )}
                  <p className="text-xs text-muted-foreground mt-0.5 ml-1">{hint}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Preview */}
          <div className="rounded-xl bg-muted/50 border border-border/60 p-4">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Preview (₹30,000 Basic)
            </p>
            <div className="grid grid-cols-3 gap-3 text-sm">
              {[
                { label: 'Gross', value: F(preview.gross), color: 'text-emerald-500' },
                { label: 'Deductions', value: F(preview.pf + preview.esi + form.professionalTax + form.tds), color: 'text-red-500' },
                { label: 'Net Salary', value: F(previewNet), color: 'text-primary font-bold' },
              ].map(item => (
                <div key={item.label} className="text-center bg-background rounded-lg p-2.5 border border-border/40">
                  <p className={`font-bold ${item.color}`}>{item.value}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{item.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Options */}
          <div className="flex items-center gap-6 pt-2">
            <label className="flex items-center gap-2.5 cursor-pointer group">
              <div
                onClick={() => setForm(f => ({ ...f, isDefault: !f.isDefault }))}
                className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${form.isDefault ? 'bg-primary border-primary' : 'border-border group-hover:border-primary/60'}`}
              >
                {form.isDefault && <Check className="w-3 h-3 text-primary-foreground" />}
              </div>
              <span className="text-sm text-foreground">Set as Default</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer group">
              <div
                onClick={() => setForm(f => ({ ...f, isActive: !f.isActive }))}
                className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${form.isActive ? 'bg-emerald-500 border-emerald-500' : 'border-border group-hover:border-emerald-500/60'}`}
              >
                {form.isActive && <Check className="w-3 h-3 text-white" />}
              </div>
              <span className="text-sm text-foreground">Active</span>
            </label>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-border mt-4">
          <Button variant="ghost" onClick={() => setModal(null)}>Cancel</Button>
          <Button onClick={handleSave} isLoading={saving}>
            {modal === 'create' ? 'Create Structure' : 'Save Changes'}
          </Button>
        </div>

        {/* Add Custom Structure Allowance Modal (Inline to bypass Radix blocking) */}
        {showAddStructureAllowanceModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[60] animate-fadeIn">
            <div className="bg-background border border-border rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-slideUp">
              <div className="flex justify-between items-center px-6 py-4 border-b border-border/40">
                <h2 className="text-base font-bold text-foreground">Add Custom Allowance (Structure)</h2>
                <button
                  type="button"
                  onClick={() => setShowAddStructureAllowanceModal(false)}
                  className="text-muted-foreground hover:text-foreground transition-colors p-1.5 rounded-full hover:bg-muted"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-6 space-y-4">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground block mb-2">Enter Custom Allowance Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Dearness Allowance"
                    value={newStructureAllowanceName}
                    onChange={(e) => setNewStructureAllowanceName(e.target.value)}
                    className="w-full px-3 py-2 border border-border bg-background rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddStructureCustomAllowance();
                      }
                    }}
                    autoFocus
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 px-6 py-4 border-t border-border/40 bg-muted/20">
                <button
                  type="button"
                  onClick={() => setShowAddStructureAllowanceModal(false)}
                  className="px-4 py-2 border border-border rounded-xl text-xs font-semibold text-foreground hover:bg-muted transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAddStructureCustomAllowance}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors"
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* EMPLOYEE ASSIGNMENT MODAL (Exact match to requested layout screenshot) */}
      <Modal
        isOpen={!employeeId && !!selectedEmployee}
        onClose={() => setSelectedEmployee(null)}
        title="Salary & Compliance Details"
        size="3xl"
      >
        <div className="space-y-6 max-h-[78vh] overflow-y-auto pr-1">
          {/* Selected Employee Info */}
          <div className="p-4 bg-muted/40 border border-border/50 rounded-2xl flex justify-between items-center gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold">
                {selectedEmployee?.firstName[0]}{selectedEmployee?.lastName?.[0] || ''}
              </div>
              <div>
                <h4 className="font-bold text-foreground">{selectedEmployee?.firstName} {selectedEmployee?.lastName}</h4>
                <p className="text-xs text-muted-foreground">
                  {(selectedEmployee?.designation as any)?.title || 'Staff'} • {(selectedEmployee?.department as any)?.name || 'HR'}
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-3 shrink-0">
              <div className="text-right">
                <p className="text-xs text-muted-foreground uppercase font-semibold">Offered CTC / Month</p>
                <p className="font-bold text-foreground text-sm">{F(Math.round(assignForm.ctc))}</p>
              </div>
            </div>
          </div>

          {/* Core Configuration Parameters */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pb-4 border-b border-border/40">
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">Effective Date of Change</label>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowDatePicker(!showDatePicker);
                    const curYear = parseInt(assignForm.salaryEffectiveDate.split('-')[0]) || new Date().getFullYear();
                    setPickerYear(curYear);
                  }}
                  className="w-full px-3 py-2 border border-border bg-background rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 flex justify-between items-center text-foreground font-medium transition-all hover:border-primary/40"
                >
                  <span>{formatMonthDisplay(assignForm.salaryEffectiveDate)}</span>
                  <span className="text-muted-foreground text-xs">📅</span>
                </button>

                {showDatePicker && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowDatePicker(false)} />
                    <div className="absolute left-0 mt-1.5 w-64 bg-background border border-border rounded-xl shadow-xl z-50 p-3">
                      <div className="flex justify-between items-center pb-2 border-b border-border/40 mb-2">
                        <button
                          type="button"
                          onClick={() => setPickerYear(y => y - 1)}
                          className="p-1 hover:bg-muted rounded-lg text-muted-foreground hover:text-foreground font-bold transition-all text-xs"
                        >
                          &lt;&lt;
                        </button>
                        <span className="text-sm font-bold text-foreground">{pickerYear}</span>
                        <button
                          type="button"
                          onClick={() => setPickerYear(y => y + 1)}
                          className="p-1 hover:bg-muted rounded-lg text-muted-foreground hover:text-foreground font-bold transition-all text-xs"
                        >
                          &gt;&gt;
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { name: 'Jan', val: '01' },
                          { name: 'Feb', val: '02' },
                          { name: 'Mar', val: '03' },
                          { name: 'Apr', val: '04' },
                          { name: 'May', val: '05' },
                          { name: 'Jun', val: '06' },
                          { name: 'Jul', val: '07' },
                          { name: 'Aug', val: '08' },
                          { name: 'Sep', val: '09' },
                          { name: 'Oct', val: '10' },
                          { name: 'Nov', val: '11' },
                          { name: 'Dec', val: '12' }
                        ].map((m) => {
                          const isSelected = assignForm.salaryEffectiveDate === `${pickerYear}-${m.val}`;
                          return (
                            <button
                              key={m.val}
                              type="button"
                              onClick={() => {
                                setAssignForm(f => ({ ...f, salaryEffectiveDate: `${pickerYear}-${m.val}` }));
                                setShowDatePicker(false);
                              }}
                              className={`py-2 text-xs font-semibold rounded-lg transition-all ${
                                isSelected
                                  ? 'bg-primary text-primary-foreground shadow-sm'
                                  : 'hover:bg-muted text-foreground'
                              }`}
                            >
                              {m.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">Salary Type</label>
              <select
                value={assignForm.salaryType}
                onChange={(e) => setAssignForm(f => ({ ...f, salaryType: e.target.value }))}
                className="w-full px-3 py-2 border border-border bg-background rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="Per Month">Per Month</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">Salary Structure</label>
              <select
                value={assignForm.salaryStructureId}
                onChange={(e) => setAssignForm(f => ({ ...f, salaryStructureId: e.target.value }))}
                className="w-full px-3 py-2 border border-border bg-background rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                {structures.map(s => (
                  <option key={s._id} value={s._id}>{s.name}</option>
                ))}
                <option value="custom">Custom Structure</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">CTC (Monthly) *</label>
              <Input
                type="number"
                placeholder="e.g. 41667"
                value={assignForm.salaryStructureId === 'custom' ? liveCalc.ctc : assignForm.ctc}
                onChange={(e) => setAssignForm(f => ({ ...f, ctc: +e.target.value }))}
                disabled={assignForm.salaryStructureId === 'custom'}
              />
            </div>
          </div>

          {/* TABLE SECTION 1: SALARY DETAILS */}
          <div className="space-y-3">
            <div className="flex justify-between items-center pb-1">
              <h3 className="text-sm font-bold text-foreground">Salary Details</h3>
            </div>
            
            <div className="space-y-2 border-t border-border/30 pt-2">
              {/* Basic Row */}
              <div className="grid grid-cols-3 items-center py-1">
                <span className="text-xs font-semibold text-foreground">Basic</span>
                <div className="w-48">
                  <select disabled className="w-full px-3 py-1.5 border border-border/80 bg-muted/20 rounded-lg text-xs cursor-not-allowed">
                    <option>On Attendance</option>
                  </select>
                </div>
                <div className="flex justify-end">
                  <div className="relative w-40">
                    <span className="absolute left-3 top-1 text-xs text-muted-foreground">₹</span>
                    {assignForm.salaryStructureId === 'custom' ? (
                      <input
                        type="number"
                        value={assignForm.customSalary.basic || ''}
                        onChange={(e) => {
                          const val = +e.target.value;
                          setAssignForm(f => ({
                            ...f,
                            customSalary: { ...f.customSalary, basic: val }
                          }));
                        }}
                        className="w-full pl-7 pr-3 py-0.5 border border-border bg-background rounded-lg text-xs text-right font-medium focus:ring-2 focus:ring-primary/20 focus:outline-none"
                      />
                    ) : (
                      <input type="text" disabled value={liveCalc.basic} className="w-full pl-7 pr-3 py-0.5 border border-border/60 bg-muted/40 rounded-lg text-xs text-right cursor-not-allowed font-medium" />
                    )}
                  </div>
                </div>
              </div>

              {/* HRA Row */}
              <div className="grid grid-cols-3 items-center py-1">
                <span className="text-xs font-semibold text-foreground">HRA</span>
                <div className="w-48">
                  <select disabled className="w-full px-3 py-1.5 border border-border/80 bg-muted/20 rounded-lg text-xs cursor-not-allowed">
                    <option>On Attendance</option>
                  </select>
                </div>
                <div className="flex justify-end">
                  <div className="relative w-40">
                    <span className="absolute left-3 top-1 text-xs text-muted-foreground">₹</span>
                    {assignForm.salaryStructureId === 'custom' ? (
                      <input
                        type="number"
                        value={assignForm.customSalary.hra || ''}
                        onChange={(e) => {
                          const val = +e.target.value;
                          setAssignForm(f => ({
                            ...f,
                            customSalary: { ...f.customSalary, hra: val }
                          }));
                        }}
                        className="w-full pl-7 pr-3 py-0.5 border border-border bg-background rounded-lg text-xs text-right font-medium focus:ring-2 focus:ring-primary/20 focus:outline-none"
                      />
                    ) : (
                      <input type="text" disabled value={liveCalc.hra} className="w-full pl-7 pr-3 py-0.5 border border-border/60 bg-muted/40 rounded-lg text-xs text-right cursor-not-allowed font-medium" />
                    )}
                  </div>
                </div>
              </div>

              {/* Travel Allowance Row */}
              <div className="grid grid-cols-3 items-center py-1">
                <span className="text-xs font-semibold text-foreground">Travel Allowance</span>
                <div className="w-48">
                  <select disabled className="w-full px-3 py-1.5 border border-border/80 bg-muted/20 rounded-lg text-xs cursor-not-allowed">
                    <option>On Attendance</option>
                  </select>
                </div>
                <div className="flex justify-end">
                  <div className="relative w-40">
                    <span className="absolute left-3 top-1 text-xs text-muted-foreground">₹</span>
                    {assignForm.salaryStructureId === 'custom' ? (
                      <input
                        type="number"
                        value={assignForm.customSalary.conveyance || ''}
                        onChange={(e) => {
                          const val = +e.target.value;
                          setAssignForm(f => ({
                            ...f,
                            customSalary: { ...f.customSalary, conveyance: val }
                          }));
                        }}
                        className="w-full pl-7 pr-3 py-0.5 border border-border bg-background rounded-lg text-xs text-right font-medium focus:ring-2 focus:ring-primary/20 focus:outline-none"
                      />
                    ) : (
                      <input type="text" disabled value={liveCalc.conveyance} className="w-full pl-7 pr-3 py-0.5 border border-border/60 bg-muted/40 rounded-lg text-xs text-right cursor-not-allowed font-medium" />
                    )}
                  </div>
                </div>
              </div>

              {/* Special Allowance Row */}
              <div className="grid grid-cols-3 items-center py-1">
                <span className="text-xs font-semibold text-foreground">Special Allowance</span>
                <div className="w-48">
                  <select disabled className="w-full px-3 py-1.5 border border-border/80 bg-muted/20 rounded-lg text-xs cursor-not-allowed">
                    <option>On Attendance</option>
                  </select>
                </div>
                <div className="flex justify-end">
                  <div className="relative w-40">
                    <span className="absolute left-3 top-1 text-xs text-muted-foreground">₹</span>
                    {assignForm.salaryStructureId === 'custom' ? (
                      <input
                        type="number"
                        value={assignForm.customSalary.special || ''}
                        onChange={(e) => {
                          const val = +e.target.value;
                          setAssignForm(f => ({
                            ...f,
                            customSalary: { ...f.customSalary, special: val }
                          }));
                        }}
                        className="w-full pl-7 pr-3 py-0.5 border border-border bg-background rounded-lg text-xs text-right font-medium focus:ring-2 focus:ring-primary/20 focus:outline-none"
                      />
                    ) : (
                      <input type="text" disabled value={liveCalc.special} className="w-full pl-7 pr-3 py-0.5 border border-border/60 bg-muted/40 rounded-lg text-xs text-right cursor-not-allowed font-medium" />
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* TABLE SECTION 2: COMPLIANCES */}
          <div className="space-y-4">
            <div className="bg-muted/50 px-4 py-2 border-y border-border/40 -mx-6">
              <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Compliances</h3>
            </div>

            {/* Employer Contributions */}
            <div className="space-y-3">
              <div className="grid grid-cols-4 text-[10px] font-bold text-muted-foreground border-b border-border/40 pb-2 uppercase tracking-wider">
                <span>Employer Contributions</span>
                <span>Calculation</span>
                <span className="text-center">Included in CTC</span>
                <span className="text-right">Amount</span>
              </div>

              {/* Employer PF */}
              <div className="grid grid-cols-4 items-center py-1">
                <span className="text-xs font-semibold text-foreground">Employer PF</span>
                <div>
                  <select
                    value={assignForm.employerPF}
                    onChange={(e) => setAssignForm(f => ({ ...f, employerPF: e.target.value }))}
                    className="w-36 px-2.5 py-1 border border-border/80 bg-background rounded-lg text-xs focus:outline-none"
                  >
                    <option value="None">None</option>
                    <option value="12% Variable">12% Variable</option>
                    <option value="₹1800 Limit">₹1800 Limit</option>
                  </select>
                </div>
                <div className="flex justify-center">
                  <input
                    type="checkbox"
                    checked={assignForm.employerPFIncluded}
                    onChange={(e) => setAssignForm(f => ({ ...f, employerPFIncluded: e.target.checked }))}
                    className="w-4 h-4 text-primary border-border focus:ring-primary cursor-pointer rounded"
                  />
                </div>
                <div className="flex justify-end">
                  <div className="relative w-32">
                    <span className="absolute left-2.5 top-1 text-xs text-muted-foreground">₹</span>
                    <input type="text" disabled value={liveCalc.employerPFVal} className="w-full pl-6 pr-2 py-0.5 border border-border/60 bg-muted/40 rounded-lg text-xs text-right cursor-not-allowed font-medium" />
                  </div>
                </div>
              </div>

              {/* PF EDLI & Admin Charges */}
              <div className="grid grid-cols-4 items-center py-1">
                <span className="text-xs font-semibold text-foreground">PF EDLI & Admin Charges</span>
                <div>
                  <select
                    value={assignForm.employerEDLI}
                    onChange={(e) => setAssignForm(f => ({ ...f, employerEDLI: e.target.value }))}
                    className="w-36 px-2.5 py-1 border border-border/80 bg-background rounded-lg text-xs focus:outline-none"
                  >
                    <option value="None">None</option>
                    <option value="1% Variable">1% Variable</option>
                    <option value="0.5% Variable">0.5% Variable</option>
                  </select>
                </div>
                <div className="text-center text-xs text-muted-foreground">N/A</div>
                <div className="flex justify-end">
                  <div className="relative w-32">
                    <span className="absolute left-2.5 top-1 text-xs text-muted-foreground">₹</span>
                    <input type="text" disabled value={liveCalc.employerEDLIVal || 0} className="w-full pl-6 pr-2 py-0.5 border border-border/60 bg-muted/40 rounded-lg text-xs text-right cursor-not-allowed font-medium" />
                  </div>
                </div>
              </div>

              {/* Employer ESI */}
              <div className="grid grid-cols-4 items-center py-1">
                <span className="text-xs font-semibold text-foreground">Employer ESI</span>
                <div>
                  <select
                    value={assignForm.employerESI}
                    onChange={(e) => setAssignForm(f => ({ ...f, employerESI: e.target.value }))}
                    className="w-36 px-2.5 py-1 border border-border/80 bg-background rounded-lg text-xs focus:outline-none"
                  >
                    <option value="None">None</option>
                    <option value="3.25% Variable">3.25% Variable</option>
                  </select>
                </div>
                <div className="flex justify-center">
                  <input
                    type="checkbox"
                    checked={assignForm.employerESIIncluded}
                    onChange={(e) => setAssignForm(f => ({ ...f, employerESIIncluded: e.target.checked }))}
                    className="w-4 h-4 text-primary border-border focus:ring-primary cursor-pointer rounded"
                  />
                </div>
                <div className="flex justify-end">
                  <div className="relative w-32">
                    <span className="absolute left-2.5 top-1 text-xs text-muted-foreground">₹</span>
                    <input type="text" disabled value={liveCalc.employerESIVal} className="w-full pl-6 pr-2 py-0.5 border border-border/60 bg-muted/40 rounded-lg text-xs text-right cursor-not-allowed font-medium" />
                  </div>
                </div>
              </div>

              {/* Employer LWF */}
              <div className="grid grid-cols-4 items-center py-1">
                <span className="text-xs font-semibold text-foreground">Employer LWF</span>
                <div>
                  <select
                    value={assignForm.employerLWF}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAssignForm(f => ({ ...f, employerLWF: val }));
                      if (val !== 'None') {
                        toast.success('Success! LWF Retrieved');
                      }
                    }}
                    className="w-36 px-2.5 py-1 border border-border/80 bg-background rounded-lg text-xs focus:outline-none"
                  >
                    {INDIAN_STATES.map(st => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-center">
                  <input
                    type="checkbox"
                    checked
                    disabled
                    className="w-4 h-4 text-primary border-border focus:ring-primary cursor-not-allowed opacity-60 rounded"
                  />
                </div>
                <div className="flex justify-end">
                  <div className="relative w-32">
                    <span className="absolute left-2.5 top-1 text-xs text-muted-foreground">₹</span>
                    <input type="text" disabled value={liveCalc.employerLWFVal || 0} className="w-full pl-6 pr-2 py-0.5 border border-border/60 bg-muted/40 rounded-lg text-xs text-right cursor-not-allowed font-medium" />
                  </div>
                </div>
              </div>
            </div>

            {/* Employee Contributions */}
            <div className="space-y-3 pt-3 border-t border-border/30">
              <div className="grid grid-cols-3 text-[10px] font-bold text-muted-foreground border-b border-border/40 pb-2 uppercase tracking-wider">
                <span>Employee Contributions</span>
                <span>Calculation</span>
                <span className="text-right">Amount</span>
              </div>

              {/* Employee PF */}
              <div className="grid grid-cols-3 items-center py-1">
                <span className="text-xs font-semibold text-foreground">Employee PF</span>
                <div>
                  <select
                    value={assignForm.employeePF}
                    onChange={(e) => setAssignForm(f => ({ ...f, employeePF: e.target.value }))}
                    className="w-36 px-2.5 py-1 border border-border/80 bg-background rounded-lg text-xs focus:outline-none"
                  >
                    <option value="None">None</option>
                    <option value="12% Variable">12% Variable</option>
                    <option value="₹1800 Limit">₹1800 Limit</option>
                  </select>
                </div>
                <div className="flex justify-end">
                  <div className="relative w-32">
                    <span className="absolute left-2.5 top-1 text-xs text-muted-foreground">₹</span>
                    <input type="text" disabled value={liveCalc.employeePFVal} className="w-full pl-6 pr-2 py-0.5 border border-border/60 bg-muted/40 rounded-lg text-xs text-right cursor-not-allowed font-medium" />
                  </div>
                </div>
              </div>

              {/* Employee ESI */}
              <div className="grid grid-cols-3 items-center py-1">
                <span className="text-xs font-semibold text-foreground">Employee ESI</span>
                <div>
                  <select
                    value={assignForm.employeeESI}
                    onChange={(e) => setAssignForm(f => ({ ...f, employeeESI: e.target.value }))}
                    className="w-36 px-2.5 py-1 border border-border/80 bg-background rounded-lg text-xs focus:outline-none"
                  >
                    <option value="None">None</option>
                    <option value="0.75% Variable">0.75% Variable</option>
                  </select>
                </div>
                <div className="flex justify-end">
                  <div className="relative w-32">
                    <span className="absolute left-2.5 top-1 text-xs text-muted-foreground">₹</span>
                    <input type="text" disabled value={liveCalc.employeeESIVal} className="w-full pl-6 pr-2 py-0.5 border border-border/60 bg-muted/40 rounded-lg text-xs text-right cursor-not-allowed font-medium" />
                  </div>
                </div>
              </div>

              {/* Professional Tax */}
              <div className="grid grid-cols-3 items-center py-1">
                <span className="text-xs font-semibold text-foreground">Professional Tax</span>
                <div>
                  <select
                    value={assignForm.employeePT}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAssignForm(f => ({
                        ...f,
                        employeePT: val,
                        employeeLWF: val,
                        employerLWF: val
                      }));
                      if (val !== 'None') {
                        toast.success('Success! LWF Retrieved');
                      }
                    }}
                    className="w-36 px-2.5 py-1 border border-border/80 bg-background rounded-lg text-xs focus:outline-none"
                  >
                    {INDIAN_STATES.map(st => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-end">
                  <div className="relative w-32">
                    <span className="absolute left-2.5 top-1 text-xs text-muted-foreground">₹</span>
                    <input type="text" disabled value={liveCalc.ptVal || 0} className="w-full pl-6 pr-2 py-0.5 border border-border/60 bg-muted/40 rounded-lg text-xs text-right cursor-not-allowed font-medium" />
                  </div>
                </div>
              </div>

              {/* Employee LWF */}
              <div className="grid grid-cols-3 items-center py-1">
                <span className="text-xs font-semibold text-foreground">Employee LWF</span>
                <div>
                  <select
                    value={assignForm.employeeLWF}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAssignForm(f => ({ ...f, employeeLWF: val }));
                      if (val !== 'None') {
                        toast.success('Success! LWF Retrieved');
                      }
                    }}
                    className="w-36 px-2.5 py-1 border border-border/80 bg-background rounded-lg text-xs focus:outline-none"
                  >
                    {INDIAN_STATES.map(st => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-end">
                  <div className="relative w-32">
                    <span className="absolute left-2.5 top-1 text-xs text-muted-foreground">₹</span>
                    <input type="text" disabled value={liveCalc.employeeLWFVal || 0} className="w-full pl-6 pr-2 py-0.5 border border-border/60 bg-muted/40 rounded-lg text-xs text-right cursor-not-allowed font-medium" />
                  </div>
                </div>
              </div>

              {/* TDS */}
              <div className="grid grid-cols-3 items-center py-1">
                <span className="text-xs font-semibold text-foreground">TDS</span>
                <div>
                  <span className="text-xs text-muted-foreground font-medium">System Calculated</span>
                </div>
                <div className="flex justify-end text-xs text-muted-foreground items-center gap-1 font-medium">
                  System Calculated <span className="w-4 h-4 rounded-full border border-muted-foreground/60 flex items-center justify-center text-[9px] cursor-help shrink-0" title="Automatically projected based on income slab rules.">i</span>
                </div>
              </div>
            </div>
          </div>

          {/* TABLE SECTION 3: DEDUCTIONS */}
          <div className="space-y-4">
            <div className="bg-muted/50 px-4 py-2 border-y border-border/40 -mx-6">
              <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Deductions</h3>
            </div>

            <div className="space-y-3 relative">
              <div className="grid grid-cols-3 text-[10px] font-bold text-muted-foreground border-b border-border/40 pb-2 uppercase tracking-wider">
                <span>Heads</span>
                <span>Calculation</span>
                <span className="text-right">Amount</span>
              </div>
              
              {assignForm.customDeductions.length === 0 ? (
                <div className="text-xs text-muted-foreground py-2 italic text-center">
                  No Deductions Added
                </div>
              ) : (
                assignForm.customDeductions.map((ded, index) => (
                  <div key={index} className="grid grid-cols-3 items-center py-1">
                    <span className="text-xs font-semibold text-foreground">{ded.name}</span>
                    <div>
                      <select disabled className="w-36 px-2.5 py-1 border border-border/80 bg-muted/20 rounded-lg text-xs cursor-not-allowed">
                        <option>{ded.calculation || 'Fixed Amount'}</option>
                      </select>
                    </div>
                    <div className="flex justify-end items-center gap-2">
                      <div className="relative w-32">
                        <span className="absolute left-2.5 top-1 text-xs text-muted-foreground">₹</span>
                        <input
                          type="number"
                          value={ded.amount || ''}
                          onChange={(e) => {
                            const newDeds = [...assignForm.customDeductions];
                            newDeds[index].amount = +e.target.value;
                            setAssignForm(f => ({ ...f, customDeductions: newDeds }));
                          }}
                          className="w-full pl-6 pr-2 py-0.5 border border-border bg-background rounded-lg text-xs text-right font-medium"
                          placeholder="0"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const newDeds = assignForm.customDeductions.filter((_, i) => i !== index);
                          setAssignForm(f => ({ ...f, customDeductions: newDeds }));
                        }}
                        className="text-red-500 hover:text-red-600 transition-colors p-1"
                        title="Remove Deduction"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
              
              <div className="pt-1 relative">
                <button
                  type="button"
                  onClick={() => setShowDeductionsDropdown(!showDeductionsDropdown)}
                  className="text-xs text-sky-500 hover:text-sky-600 font-semibold transition-colors flex items-center gap-1"
                >
                  + Add Deduction
                </button>

                {showDeductionsDropdown && (
                  <div className="absolute left-0 bottom-full mb-1 w-64 bg-background border border-border rounded-xl shadow-xl z-50 py-1.5 overflow-hidden">
                    {[
                      'Statutory Bonus Deduction',
                      'Security Deposit',
                      'Uniform Deduction',
                      'Transport Charges',
                      'Miscellaneous Deduction'
                    ].map(opt => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          const exists = assignForm.customDeductions.some(d => d.name === opt);
                          if (exists) {
                            toast.error(`${opt} already added`);
                          } else {
                            setAssignForm(f => ({
                              ...f,
                              customDeductions: [...f.customDeductions, { name: opt, calculation: 'Fixed Amount', amount: 0 }]
                            }));
                          }
                          setShowDeductionsDropdown(false);
                        }}
                        className="w-full text-left px-4 py-2 text-xs hover:bg-muted text-foreground transition-colors font-medium"
                      >
                        {opt}
                      </button>
                    ))}
                    
                    <div className="border-t border-border/60 my-1" />
                    
                    <button
                      type="button"
                      onClick={() => {
                        setShowDeductionsDropdown(false);
                        setTimeout(() => {
                          const customName = window.prompt("Enter Custom Deduction Name:");
                          if (customName && customName.trim()) {
                            const exists = assignForm.customDeductions.some(d => d.name.toLowerCase() === customName.toLowerCase().trim());
                            if (exists) {
                              toast.error(`"${customName.trim()}" already added`);
                            } else {
                              setAssignForm(f => ({
                                ...f,
                                customDeductions: [...f.customDeductions, { name: customName.trim(), calculation: 'Fixed Amount', amount: 0 }]
                              }));
                            }
                          }
                        }, 50);
                      }}
                      className="w-full text-left px-4 py-2 text-xs hover:bg-muted text-sky-500 font-bold transition-colors"
                    >
                      + Add Custom Deduction
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* TABLE SECTION 4: GOVERNMENT REGISTRATION NUMBERS */}
          <div className="space-y-3">
            <div className="bg-muted/50 px-4 py-2 border-y border-border/40 -mx-6">
              <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Government Registration Numbers</h3>
            </div>
            <p className="text-[11px] text-muted-foreground">
              These numbers are assigned by government bodies. Enter them here so they appear correctly in PF/ESI compliance reports.
            </p>
            <div className="grid grid-cols-2 gap-4">
              {/* UAN Number */}
              <div>
                <label className="text-xs font-semibold text-foreground block mb-1">
                  UAN Number
                  <span className="ml-1 text-[10px] font-normal text-muted-foreground">(Universal Account Number — EPFO/PF)</span>
                </label>
                <input
                  type="text"
                  maxLength={12}
                  placeholder="12-digit UAN e.g. 101234567890"
                  value={assignForm.uanNumber}
                  onChange={(e) => setAssignForm(f => ({ ...f, uanNumber: e.target.value.replace(/\D/g, '').slice(0, 12) }))}
                  className="w-full px-3 py-2 border border-border bg-background rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 font-mono tracking-widest"
                />
                {assignForm.uanNumber && assignForm.uanNumber.length !== 12 && (
                  <p className="text-[10px] text-amber-500 mt-1">UAN must be exactly 12 digits</p>
                )}
              </div>

              {/* ESIC Number */}
              <div>
                <label className="text-xs font-semibold text-foreground block mb-1">
                  ESIC IP Number
                  <span className="ml-1 text-[10px] font-normal text-muted-foreground">(Insurance Person Number — ESIC)</span>
                </label>
                <input
                  type="text"
                  maxLength={17}
                  placeholder="e.g. 31-00-123456-000-0001"
                  value={assignForm.esicNumber}
                  onChange={(e) => setAssignForm(f => ({ ...f, esicNumber: e.target.value }))}
                  className="w-full px-3 py-2 border border-border bg-background rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 font-mono"
                />
              </div>
            </div>
          </div>

          {/* Bottom Bar: Take-Home Highlight summary */}
          <div className="bg-primary/10 border border-primary/20 rounded-2xl p-4 flex justify-between items-center">
            <div>
              <p className="text-xs font-semibold text-primary/80 uppercase">Calculated Take-Home Salary</p>
              <h3 className="text-2xl font-black text-primary mt-0.5">{F(liveCalc.net)}<span className="text-xs font-normal text-muted-foreground"> / month</span></h3>
            </div>
            <div className="text-right">
              <p className="text-xs font-semibold text-muted-foreground uppercase">Gross Monthly Earnings</p>
              <h3 className="text-xl font-bold text-foreground mt-0.5">{F(liveCalc.gross)}</h3>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-border mt-4">
          <Button variant="ghost" onClick={() => setSelectedEmployee(null)}>Cancel</Button>
          <Button onClick={handleSaveAssignment} isLoading={saving}>
            Update Details
          </Button>
        </div>
      </Modal>

      {/* Print Salary Slip Modal */}
      {showPrintSlipModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 overflow-y-auto p-4 print:p-0 print:bg-white print:static">
          <div className="bg-background border border-border rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col my-8 print:my-0 print:border-none print:shadow-none print:rounded-none print:w-full print:max-w-none animate-fadeIn">
            {/* Modal Header - Hidden in Print */}
            <div className="flex justify-between items-center px-6 py-4 border-b border-border/40 bg-muted/20 print:hidden">
              <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-600 animate-pulse" /> Payslip Generator & Print Preview
              </h2>
              <div className="flex items-center gap-3">
                <Button
                  onClick={handlePrintPayslip}
                  className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-4 py-1.5 font-semibold text-xs flex items-center gap-1.5 shadow-sm"
                >
                  <Printer className="w-4 h-4" /> Print Payslip
                </Button>
                <button
                  type="button"
                  onClick={() => setShowPrintSlipModal(false)}
                  className="text-muted-foreground hover:text-foreground transition-colors p-1.5 rounded-full hover:bg-muted"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Scrollable Document Container */}
            <div className="p-8 overflow-y-auto flex-1 bg-gray-50/50 dark:bg-zinc-950/40 print:bg-white print:p-0">
              {/* The Payslip Card */}
              <div
                id="printable-payslip"
                className="bg-white border border-gray-200 shadow-md p-8 max-w-3xl mx-auto rounded-xl text-gray-900 font-sans print:shadow-none print:border-none print:p-4 print:mx-0 print:rounded-none"
              >
                {/* Style override to hide inputs' border and placeholder in print */}
                <style>{`
                  @media print {
                    body * {
                      visibility: hidden;
                    }
                    #printable-payslip, #printable-payslip * {
                      visibility: visible;
                    }
                    #printable-payslip {
                      position: absolute;
                      left: 0;
                      top: 0;
                      width: 100%;
                      margin: 0;
                      padding: 0;
                      border: none !important;
                      box-shadow: none !important;
                      background: white !important;
                      color: black !important;
                    }
                    input, textarea {
                      border: none !important;
                      background: transparent !important;
                      padding: 0 !important;
                      resize: none !important;
                      box-shadow: none !important;
                      color: black !important;
                    }
                    input::placeholder, textarea::placeholder {
                      color: transparent !important;
                    }
                    .print-hidden-element {
                      display: none !important;
                    }
                  }
                `}</style>

                {/* Company Header Row */}
                <div className="flex justify-between items-start gap-4 mb-6">
                  <div className="flex items-center gap-4">
                    {/* Logo Box */}
                    <div className="w-20 h-20 border-2 border-dashed border-gray-300 rounded flex flex-col items-center justify-center bg-gray-50 text-[10px] text-gray-400 font-bold p-1 select-none print:border-gray-400 print:bg-white">
                      <span>Upload</span>
                      <span>Logo</span>
                    </div>
                    {/* Company Name & Address Inputs */}
                    <div className="space-y-1 flex-1 min-w-[300px]">
                      <input
                        type="text"
                        value={payslipCompany}
                        onChange={(e) => setPayslipCompany(e.target.value)}
                        className="w-full bg-gray-50/50 border border-gray-200 hover:border-gray-300 focus:border-blue-500 rounded px-2 py-0.5 text-lg font-bold text-gray-900 focus:outline-none print:bg-transparent print:border-none print:p-0 print:text-xl"
                        placeholder="[Company Name]"
                      />
                      <textarea
                        value={payslipAddress}
                        onChange={(e) => setPayslipAddress(e.target.value)}
                        className="w-full bg-gray-50/50 border border-gray-200 hover:border-gray-300 focus:border-blue-500 rounded px-2 py-0.5 text-xs text-gray-600 focus:outline-none resize-none print:bg-transparent print:border-none print:p-0 print:text-sm"
                        rows={2}
                        placeholder="[Company Address]"
                      />
                    </div>
                  </div>
                  <div className="text-right">
                    <h3 className="text-md font-bold text-gray-800 uppercase tracking-wide">Payslip</h3>
                    <p className="text-xs text-gray-500 mt-1">For the Month of</p>
                    <input
                      type="text"
                      value={payslipPayPeriod}
                      onChange={(e) => setPayslipPayPeriod(e.target.value)}
                      className="bg-gray-50/50 border border-gray-200 hover:border-gray-300 focus:border-blue-500 rounded px-2 py-0.5 text-sm font-bold text-gray-900 text-right focus:outline-none print:bg-transparent print:border-none print:p-0 print:text-md"
                      placeholder="Month Year"
                    />
                  </div>
                </div>

                <div className="border-t border-gray-300 my-4"></div>

                {/* Employee Info & Net Salary Box */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                  {/* Left Column: Details List */}
                  <div className="md:col-span-7 grid grid-cols-3 gap-y-2 text-xs text-gray-700">
                    <div className="font-semibold text-gray-500">Employee Name</div>
                    <div className="col-span-2 text-gray-900">: {selectedEmployee?.firstName} {selectedEmployee?.lastName}</div>

                    <div className="font-semibold text-gray-500">Employee ID</div>
                    <div className="col-span-2 text-gray-900">: {(selectedEmployee as any)?.biometricId || selectedEmployee?.employeeId || 'N/A'}</div>

                    <div className="font-semibold text-gray-500">Pay Period</div>
                    <div className="col-span-2 text-gray-900">: {payslipPayPeriod}</div>

                    <div className="font-semibold text-gray-500">Pay Date</div>
                    <div className="col-span-2">
                      : <input
                        type="text"
                        value={payslipPayDate}
                        onChange={(e) => setPayslipPayDate(e.target.value)}
                        className="bg-gray-50/50 border border-gray-200 hover:border-gray-300 focus:border-blue-500 rounded px-1.5 py-0.5 text-xs text-gray-900 font-semibold focus:outline-none print:bg-transparent print:border-none print:p-0 print:text-xs"
                      />
                    </div>
                  </div>

                  {/* Right Column: Net Salary Box */}
                  <div className="md:col-span-5 flex flex-col justify-center items-end text-right">
                    <span className="text-xl font-bold text-emerald-600 print:text-black">Rs. {F(Math.round(liveCalc.net))}</span>
                    <span className="text-[10px] font-semibold uppercase text-gray-400 tracking-wider mt-1">Total Net Pay</span>
                  </div>
                </div>

                <div className="border-t border-gray-300 my-4"></div>

                {/* Tables Grid: Earnings & Deductions */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Left Table: Earnings */}
                  <div className="border border-gray-300 rounded overflow-hidden">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-gray-100 border-b border-gray-300 text-gray-700 font-bold">
                          <th className="px-3 py-2 text-left">Earnings</th>
                          <th className="px-3 py-2 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 text-gray-600">
                        <tr>
                          <td className="px-3 py-2 text-left font-medium">Basic Salary</td>
                          <td className="px-3 py-2 text-right">Rs. {F(liveCalc.basic)}</td>
                        </tr>
                        {liveCalc.da > 0 && (
                          <tr>
                            <td className="px-3 py-2 text-left font-medium">Dearness Allowance</td>
                            <td className="px-3 py-2 text-right">Rs. {F(liveCalc.da)}</td>
                          </tr>
                        )}
                        {liveCalc.hra > 0 && (
                          <tr>
                            <td className="px-3 py-2 text-left font-medium">House Rent Allowance</td>
                            <td className="px-3 py-2 text-right">Rs. {F(liveCalc.hra)}</td>
                          </tr>
                        )}
                        {liveCalc.conveyance > 0 && (
                          <tr>
                            <td className="px-3 py-2 text-left font-medium">Travel Allowance</td>
                            <td className="px-3 py-2 text-right">Rs. {F(liveCalc.conveyance)}</td>
                          </tr>
                        )}
                        {liveCalc.medical > 0 && (
                          <tr>
                            <td className="px-3 py-2 text-left font-medium">Medical Allowance</td>
                            <td className="px-3 py-2 text-right">Rs. {F(liveCalc.medical)}</td>
                          </tr>
                        )}
                        {liveCalc.special > 0 && (
                          <tr>
                            <td className="px-3 py-2 text-left font-medium">Special Allowance</td>
                            <td className="px-3 py-2 text-right">Rs. {F(liveCalc.special)}</td>
                          </tr>
                        )}
                        {liveCalc.other > 0 && (
                          <tr>
                            <td className="px-3 py-2 text-left font-medium">Other Allowance</td>
                            <td className="px-3 py-2 text-right">Rs. {F(liveCalc.other)}</td>
                          </tr>
                        )}
                        {/* Custom Earnings */}
                        {(assignForm.salaryStructureId === 'custom' ? customEarningsList : (liveCalc.customAllowancesVal || [])).map((ce: any, i: number) => (
                          <tr key={`ce-slip-${i}`}>
                            <td className="px-3 py-2 text-left font-medium">{ce.name}</td>
                            <td className="px-3 py-2 text-right">Rs. {F(ce.amount || 0)}</td>
                          </tr>
                        ))}
                        {/* Padding Rows to balance look */}
                        {Array.from({ length: Math.max(0, 5 - (customEarningsList.length + 3)) }).map((_, idx) => (
                          <tr key={`pad-e-${idx}`}>
                            <td className="px-3 py-2 text-left">&nbsp;</td>
                            <td className="px-3 py-2 text-right">&nbsp;</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-gray-50 border-t border-gray-300 font-bold text-gray-800">
                          <td className="px-3 py-2 text-left uppercase text-[10px]">Gross Earnings</td>
                          <td className="px-3 py-2 text-right">Rs. {F(liveCalc.gross)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  {/* Right Table: Deductions */}
                  <div className="border border-gray-300 rounded overflow-hidden">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-gray-100 border-b border-gray-300 text-gray-700 font-bold">
                          <th className="px-3 py-2 text-left">Deductions</th>
                          <th className="px-3 py-2 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 text-gray-600">
                        {liveCalc.employeePFVal > 0 && (
                          <tr>
                            <td className="px-3 py-2 text-left font-medium">Employee Provident Fund</td>
                            <td className="px-3 py-2 text-right">Rs. {F(liveCalc.employeePFVal)}</td>
                          </tr>
                        )}
                        {liveCalc.ptVal > 0 && (
                          <tr>
                            <td className="px-3 py-2 text-left font-medium">Professional Tax</td>
                            <td className="px-3 py-2 text-right">Rs. {F(liveCalc.ptVal)}</td>
                          </tr>
                        )}
                        {(assignForm.employeeTDS !== 'None' && Number(assignForm.employeeTDS || 0) > 0) && (
                          <tr>
                            <td className="px-3 py-2 text-left font-medium">Tax Deducted at Source (TDS)</td>
                            <td className="px-3 py-2 text-right">Rs. {F(Number(assignForm.employeeTDS))}</td>
                          </tr>
                        )}
                        {liveCalc.employeeESIVal > 0 && (
                          <tr>
                            <td className="px-3 py-2 text-left font-medium">Employee ESI</td>
                            <td className="px-3 py-2 text-right">Rs. {F(liveCalc.employeeESIVal)}</td>
                          </tr>
                        )}
                        {liveCalc.employeeLWFVal > 0 && (
                          <tr>
                            <td className="px-3 py-2 text-left font-medium">Employee LWF</td>
                            <td className="px-3 py-2 text-right">Rs. {F(liveCalc.employeeLWFVal)}</td>
                          </tr>
                        )}
                        {/* Custom Deductions */}
                        {assignForm.customDeductions.map((cd, i) => (
                          <tr key={`cd-slip-${i}`}>
                            <td className="px-3 py-2 text-left font-medium">{cd.name}</td>
                            <td className="px-3 py-2 text-right">Rs. {F(cd.amount || 0)}</td>
                          </tr>
                        ))}
                        {/* Padding Rows to balance look */}
                        {Array.from({ length: Math.max(0, 5 - (assignForm.customDeductions.length + 3)) }).map((_, idx) => (
                          <tr key={`pad-d-${idx}`}>
                            <td className="px-3 py-2 text-left">&nbsp;</td>
                            <td className="px-3 py-2 text-right">&nbsp;</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-gray-50 border-t border-gray-300 font-bold text-gray-800">
                          <td className="px-3 py-2 text-left uppercase text-[10px]">Total Deductions</td>
                          <td className="px-3 py-2 text-right">
                            Rs. {F(
                              liveCalc.employeePFVal +
                              liveCalc.employeeESIVal +
                              liveCalc.employeeLWFVal +
                              liveCalc.ptVal +
                              (assignForm.employeeTDS === 'None' ? 0 : Number(assignForm.employeeTDS || 0)) +
                              assignForm.customDeductions.reduce((acc, curr) => acc + Number(curr.amount || 0), 0)
                            )}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                {/* Net Payable Center Box */}
                <div className="bg-emerald-50/50 border border-emerald-100 rounded-xl p-6 text-center my-6 print:bg-gray-50 print:border-gray-200">
                  <span className="text-[10px] font-bold uppercase text-gray-500 tracking-wider block mb-1">Total Net Payable</span>
                  <span className="text-xs text-gray-400 block mb-3">(Gross Earnings - Total Deductions)</span>
                  <h2 className="text-2xl font-black text-emerald-700 print:text-black">Rs. {F(Math.round(liveCalc.net))}</h2>
                  <p className="text-xs text-gray-600 font-semibold italic mt-3">
                    Amount In Words: {numberToWords(Math.round(liveCalc.net))}
                  </p>
                </div>

                {/* Payslip Footer */}
                <div className="text-center text-[10px] text-gray-400 font-medium mt-8 border-t border-gray-100 pt-4">
                  -- This is a system-generated document. --
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Master Structure Confirm */}
      <Modal isOpen={!!deleteModal} onClose={() => setDeleteModal(null)} title="Delete Structure" size="sm">
        <p className="text-muted-foreground text-sm">
          Are you sure you want to delete <strong className="text-foreground">{deleteModal?.name}</strong>? This action cannot be undone.
        </p>
        <div className="flex justify-end gap-3 pt-4 mt-4 border-t border-border">
          <Button variant="ghost" onClick={() => setDeleteModal(null)}>Cancel</Button>
          <Button variant="danger" onClick={handleDelete}>Delete</Button>
        </div>
      </Modal>

    </div>
  );
}
