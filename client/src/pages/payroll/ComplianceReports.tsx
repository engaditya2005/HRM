import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Calendar, Download, FileSpreadsheet, FileText, AlertCircle, CheckCircle2, XCircle } from 'lucide-react';
import api from '@/lib/api';
import toast from 'react-hot-toast';

export default function ComplianceReports() {
  const currentDate = new Date();
  // Default to previous month
  const prevMonthDate = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
  
  const [selectedMonth, setSelectedMonth] = useState(prevMonthDate.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(prevMonthDate.getFullYear());
  const [isDownloading, setIsDownloading] = useState(false);
  const [isEsiDownloading, setIsEsiDownloading] = useState(false);

  // Compliance Status States
  const [pfStatus, setPfStatus] = useState<'Pending' | 'Filed'>('Pending');
  const [esiStatus, setEsiStatus] = useState<'Pending' | 'Filed'>('Pending');

  const months = [
    { value: 1, label: 'January' }, { value: 2, label: 'February' },
    { value: 3, label: 'March' }, { value: 4, label: 'April' },
    { value: 5, label: 'May' }, { value: 6, label: 'June' },
    { value: 7, label: 'July' }, { value: 8, label: 'August' },
    { value: 9, label: 'September' }, { value: 10, label: 'October' },
    { value: 11, label: 'November' }, { value: 12, label: 'December' }
  ];

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, i) => currentYear - i);

  // Fetch status on month/year change
  const fetchComplianceStatus = async () => {
    try {
      const res = await api.get('/payroll/compliance/status', {
        params: { month: selectedMonth, year: selectedYear }
      });
      if (res.data?.success && res.data?.data) {
        setPfStatus(res.data.data.pfStatus || 'Pending');
        setEsiStatus(res.data.data.esiStatus || 'Pending');
      } else {
        setPfStatus('Pending');
        setEsiStatus('Pending');
      }
    } catch (error) {
      console.error('Error fetching compliance status:', error);
      setPfStatus('Pending');
      setEsiStatus('Pending');
    }
  };

  useEffect(() => {
    fetchComplianceStatus();
  }, [selectedMonth, selectedYear]);

  const handleToggleStatus = async (type: 'PF' | 'ESI', currentStatus: 'Pending' | 'Filed') => {
    const nextStatus = currentStatus === 'Pending' ? 'Filed' : 'Pending';
    try {
      const res = await api.post('/payroll/compliance/mark-filed', {
        month: selectedMonth,
        year: selectedYear,
        type,
        status: nextStatus
      });
      if (res.data?.success) {
        toast.success(`${type} status marked as ${nextStatus}`);
        if (type === 'PF') setPfStatus(nextStatus);
        else setEsiStatus(nextStatus);
      }
    } catch (error) {
      console.error(`Error updating compliance status for ${type}:`, error);
      toast.error('Failed to update status');
    }
  };

  const handleDownloadPfEcr = async () => {
    try {
      setIsDownloading(true);
      toast.loading('Generating PF ECR Report...', { id: 'pf-report' });
      
      const response = await api.get(`/payroll/reports/pf-ecr`, {
        params: { month: selectedMonth, year: selectedYear },
        responseType: 'blob',
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `PF_ECR_Report_${selectedMonth}_${selectedYear}.txt`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      
      toast.success('PF ECR Report downloaded successfully', { id: 'pf-report' });
    } catch (error: any) {
      console.error('Error downloading PF ECR report:', error);
      toast.error(error?.response?.data?.message || 'Failed to download PF ECR report', { id: 'pf-report' });
    } finally {
      setIsDownloading(false);
    }
  };

  const handleDownloadEsi = async () => {
    try {
      setIsEsiDownloading(true);
      toast.loading('Generating ESIC Report...', { id: 'esic-report' });
      
      const response = await api.get(`/payroll/reports/esic`, {
        params: { month: selectedMonth, year: selectedYear },
        responseType: 'blob',
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `ESIC_Report_${selectedMonth}_${selectedYear}.csv`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      
      toast.success('ESIC Report downloaded successfully', { id: 'esic-report' });
    } catch (error: any) {
      console.error('Error downloading ESIC report:', error);
      toast.error(error?.response?.data?.message || 'Failed to download ESIC report', { id: 'esic-report' });
    } finally {
      setIsEsiDownloading(false);
    }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
          <FileText className="w-6 h-6 text-primary" />
          Statutory Compliance Reports
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Generate monthly reports formatted specifically for government portals (EPFO &amp; ESIC).
        </p>
      </div>

      {/* Filter Section */}
      <Card className="p-5 border-border/50 shadow-sm bg-card/50">
        <div className="flex flex-col sm:flex-row items-end gap-4">
          <div className="space-y-1.5 flex-1 max-w-[200px]">
            <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
              Select Month
            </label>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="w-full px-3 py-2 border border-border bg-background rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
            >
              {months.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </div>
          
          <div className="space-y-1.5 flex-1 max-w-[150px]">
            <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              Select Year
            </label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="w-full px-3 py-2 border border-border bg-background rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
            >
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* PF ECR Card */}
        <Card className="border-border/60 shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col">
          <div className="bg-primary/5 px-5 py-4 border-b border-border/40 flex items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="bg-primary/10 p-2 rounded-lg text-primary mt-0.5">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-foreground text-lg">PF ECR Return</h3>
                <p className="text-xs text-muted-foreground">Electronic Challan cum Return (EPFO)</p>
              </div>
            </div>
            
            {/* Status Badge */}
            <div>
              {pfStatus === "Filed" ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 border border-emerald-200/50">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Filed
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400 border border-amber-200/50">
                  <XCircle className="w-3.5 h-3.5" />
                  Pending
                </span>
              )}
            </div>
          </div>
          
          <div className="p-5 space-y-4 flex-1">
            <p className="text-sm text-foreground/80 leading-relaxed">
              Downloads the standard 11-column TXT file required for monthly PF return filing. 
              Includes automated calculation of Employer's 8.33% EPS and 3.67% EPF split.
            </p>
            
            <div className="bg-amber-50 dark:bg-amber-950/30 p-3 rounded-lg border border-amber-100 dark:border-amber-900/50 flex gap-2 items-start">
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-500 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-800 dark:text-amber-400">
                Ensure payroll is generated and approved for the selected month before downloading.
              </p>
            </div>
          </div>
          
          <div className="p-5 pt-0 border-t border-border/10 mt-auto space-y-2">
            <Button 
              className="w-full font-semibold gap-2 group" 
              onClick={handleDownloadPfEcr}
              disabled={isDownloading}
            >
              <Download className="w-4 h-4 group-hover:-translate-y-0.5 transition-transform" />
              {isDownloading ? 'Generating...' : `Download ECR for ${months.find(m => m.value === selectedMonth)?.label} ${selectedYear}`}
            </Button>
            
            <Button
              variant="outline"
              size="sm"
              className="w-full font-semibold text-xs border-dashed text-muted-foreground hover:text-foreground"
              onClick={() => handleToggleStatus("PF", pfStatus)}
            >
              {pfStatus === "Pending" ? "Mark as Filed" : "Mark as Pending"}
            </Button>
          </div>
        </Card>

        {/* ESIC Return Card */}
        <Card className="border-border/60 shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col">
          <div className="bg-sky-500/5 px-5 py-4 border-b border-border/40 flex items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="bg-sky-500/10 p-2 rounded-lg text-sky-600 mt-0.5">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-foreground text-lg">ESIC Return</h3>
                <p className="text-xs text-muted-foreground">Employee State Insurance</p>
              </div>
            </div>
            
            {/* Status Badge */}
            <div>
              {esiStatus === "Filed" ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 border border-emerald-200/50">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Filed
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400 border border-amber-200/50">
                  <XCircle className="w-3.5 h-3.5" />
                  Pending
                </span>
              )}
            </div>
          </div>
          
          <div className="p-5 space-y-4 flex-1">
            <p className="text-sm text-foreground/80 leading-relaxed">
              Downloads the monthly contribution report format required by the ESIC portal. 
              Includes IP Numbers, days worked, and total monthly wages for eligible employees.
            </p>
          </div>
          
          <div className="p-5 pt-0 border-t border-border/10 mt-auto space-y-2">
            <Button 
              variant="outline" 
              className="w-full font-semibold gap-2 group border-border/80" 
              onClick={handleDownloadEsi}
              disabled={isEsiDownloading}
            >
              <Download className="w-4 h-4 group-hover:-translate-y-0.5 transition-transform" />
              {isEsiDownloading ? 'Generating...' : `Download ESIC Report for ${months.find(m => m.value === selectedMonth)?.label}`}
            </Button>
            
            <Button
              variant="outline"
              size="sm"
              className="w-full font-semibold text-xs border-dashed text-muted-foreground hover:text-foreground"
              onClick={() => handleToggleStatus("ESI", esiStatus)}
            >
              {esiStatus === "Pending" ? "Mark as Filed" : "Mark as Pending"}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
