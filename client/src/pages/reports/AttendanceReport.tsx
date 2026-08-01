import { useState, useEffect } from "react";
import { format } from "date-fns";
import api from "../../lib/api";
import { Download } from "lucide-react";
import { Button } from "../../components/ui/button";

interface ReportData {
  employeeId: string;
  employeeName: string;
  departmentName: string;
  totalDays: number;
  workingDays: number;
  present: number;
  absent: number;
  halfDays?: number;
  leave: number;
  weeklyOff: number;
  holiday: number;
  paidDays: number;
  lateCount: number;
  mcoCount: number;
  lwpDays: number;
  overtimeHours: number;
  attendancePercentage: string;
}

const AttendanceReport = () => {
  const [data, setData] = useState<ReportData[]>([]);
  const [loading, setLoading] = useState(false);

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1; // 1-indexed

  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [selectedYear, setSelectedYear] = useState(currentYear);

  const months = [
    { value: 1, label: "January" },
    { value: 2, label: "February" },
    { value: 3, label: "March" },
    { value: 4, label: "April" },
    { value: 5, label: "May" },
    { value: 6, label: "June" },
    { value: 7, label: "July" },
    { value: 8, label: "August" },
    { value: 9, label: "September" },
    { value: 10, label: "October" },
    { value: 11, label: "November" },
    { value: 12, label: "December" },
  ];

  const years: number[] = [];
  const startYear = currentYear - 5;
  for (let y = currentYear; y >= startYear; y--) {
    years.push(y);
  }

  const fetchReport = async (month: number, year: number) => {
    try {
      setLoading(true);
      const firstDay = new Date(year, month - 1, 1);
      const lastDay = new Date(year, month, 0);

      const formattedStartDate = format(firstDay, "yyyy-MM-dd");
      const today = new Date();
      let formattedEndDate;

      if (year === today.getFullYear() && month === today.getMonth() + 1) {
        formattedEndDate = format(today, "yyyy-MM-dd");
      } else {
        formattedEndDate = format(lastDay, "yyyy-MM-dd");
      }

      const res = await api.get("/reports/attendance", {
        params: { startDate: formattedStartDate, endDate: formattedEndDate },
      });
      if (res.data?.success) {
        setData(res.data.data);
      }
    } catch (error) {
      console.error("Error fetching report", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport(selectedMonth, selectedYear);
  }, [selectedMonth, selectedYear]);

  const handleExport = () => {
    const headers = [
      "Employee ID",
      "Employee Name",
      "Department",
      "Total Days",
      "Working Days",
      "Present",
      "Absent",
      "Half Days",
      "Leave",
      "Weekly Off",
      "Holiday",
      "Paid Days",
      "LWP Days",
      "Late Count",
      "MCO Count",
      "Overtime Hours",
      "Attendance %"
    ];

    const csvData = data.map((item) => [
      item.employeeId || "",
      item.employeeName || "",
      item.departmentName || "-",
      item.totalDays,
      item.workingDays,
      item.present,
      item.absent,
      item.halfDays || 0,
      item.leave,
      item.weeklyOff,
      item.holiday,
      item.paidDays,
      item.lwpDays,
      item.lateCount,
      item.mcoCount,
      item.overtimeHours,
      item.attendancePercentage,
    ]);

    const csvContent = [
      headers.join(","),
      ...csvData.map((row) => row.join(","))
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    const monthName = months.find(m => m.value === selectedMonth)?.label || "";
    link.setAttribute("href", url);
    link.setAttribute("download", `Attendance_Report_${monthName}_${selectedYear}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">
            Attendance Report
          </h1>
          <p className="text-slate-500 text-sm">
            View and export attendance statistics
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="border border-slate-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 bg-white"
          >
            {months.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>

          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="border border-slate-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 bg-white"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <Button onClick={handleExport} disabled={data.length === 0} className="flex items-center gap-2">
            <Download className="h-4 w-4" /> Export CSV
          </Button>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-600 bg-orange-100/50 border-b border-slate-200 uppercase">
              <tr>
                <th className="px-4 py-3 whitespace-nowrap">Employee ID</th>
                <th className="px-4 py-3 whitespace-nowrap">Employee Name</th>
                <th className="px-4 py-3 whitespace-nowrap">Department</th>
                <th className="px-4 py-3 whitespace-nowrap text-center">Total Days</th>
                <th className="px-4 py-3 whitespace-nowrap text-center">Working Days</th>
                <th className="px-4 py-3 whitespace-nowrap text-center">Present</th>
                <th className="px-4 py-3 whitespace-nowrap text-center">Absent</th>
                <th className="px-4 py-3 whitespace-nowrap text-center">Half Days</th>
                <th className="px-4 py-3 whitespace-nowrap text-center">Leave</th>
                <th className="px-4 py-3 whitespace-nowrap text-center">Weekly Off</th>
                <th className="px-4 py-3 whitespace-nowrap text-center">Holiday</th>
                <th className="px-4 py-3 whitespace-nowrap text-center">Paid Days</th>
                <th className="px-4 py-3 whitespace-nowrap text-center">LWP Days</th>
                <th className="px-4 py-3 whitespace-nowrap text-center">Late Count</th>
                <th className="px-4 py-3 whitespace-nowrap text-center">MCO Count</th>
                <th className="px-4 py-3 whitespace-nowrap text-center">Overtime Hours</th>
                <th className="px-4 py-3 whitespace-nowrap text-center">Attendance %</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={15} className="px-4 py-8 text-center text-slate-500">
                    Loading report data...
                  </td>
                </tr>
              ) : data.length === 0 ? (
                <tr>
                  <td colSpan={15} className="px-4 py-8 text-center text-slate-500">
                    No data found for the selected month and year.
                  </td>
                </tr>
              ) : (
                data.map((row, idx) => (
                  <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-800">{row.employeeId || "-"}</td>
                    <td className="px-4 py-3">{row.employeeName}</td>
                    <td className="px-4 py-3">{row.departmentName || "-"}</td>
                    <td className="px-4 py-3 text-center">{row.totalDays}</td>
                    <td className="px-4 py-3 text-center">{row.workingDays}</td>
                    <td className="px-4 py-3 text-center font-medium text-emerald-600">{row.present}</td>
                    <td className="px-4 py-3 text-center font-medium text-rose-600">{row.absent}</td>
                    <td className="px-4 py-3 text-center text-orange-500">{row.halfDays || 0}</td>
                    <td className="px-4 py-3 text-center text-blue-600">{row.leave}</td>
                    <td className="px-4 py-3 text-center text-slate-600">{row.weeklyOff}</td>
                    <td className="px-4 py-3 text-center text-amber-600">{row.holiday}</td>
                    <td className="px-4 py-3 text-center font-semibold text-slate-800">{row.paidDays}</td>
                    <td className="px-4 py-3 text-center font-medium text-orange-600">{row.lwpDays || 0}</td>
                    <td className="px-4 py-3 text-center">{row.lateCount}</td>
                    <td className="px-4 py-3 text-center">{row.mcoCount}</td>
                    <td className="px-4 py-3 text-center">{row.overtimeHours}</td>
                    <td className="px-4 py-3 text-center font-semibold">{row.attendancePercentage}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AttendanceReport;
