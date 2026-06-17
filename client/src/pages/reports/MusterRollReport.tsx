import { useState, useEffect, useCallback } from "react";
import api from "../../lib/api";
import { Download } from "lucide-react";
import { Button } from "../../components/ui/button";
import toast from "react-hot-toast";

interface EmployeeRow {
  sNo: number;
  employeeId: string;
  name: string;
  department: string;
  designation: string;
  dailyStatus: string[];
}

const MusterRollReport = () => {
  const [data, setData] = useState<EmployeeRow[]>([]);
  const [loading, setLoading] = useState(false);

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1; // 1-indexed

  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [selectedYear, setSelectedYear] = useState(currentYear);

  const months = [
    { value: 1, label: "JAN", fullName: "January" },
    { value: 2, label: "FEB", fullName: "February" },
    { value: 3, label: "MAR", fullName: "March" },
    { value: 4, label: "APR", fullName: "April" },
    { value: 5, label: "MAY", fullName: "May" },
    { value: 6, label: "JUN", fullName: "June" },
    { value: 7, label: "JUL", fullName: "July" },
    { value: 8, label: "AUG", fullName: "August" },
    { value: 9, label: "SEP", fullName: "September" },
    { value: 10, label: "OCT", fullName: "October" },
    { value: 11, label: "NOV", fullName: "November" },
    { value: 12, label: "DEC", fullName: "December" },
  ];

  const years: number[] = [];
  const startYear = currentYear - 5;
  for (let y = currentYear; y >= startYear; y--) {
    years.push(y);
  }

  // Calculate days in the selected month
  const totalDays = new Date(selectedYear, selectedMonth, 0).getDate();
  const daysArray = Array.from({ length: totalDays }, (_, i) => i + 1);

  const fetchReport = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/reports/muster-roll", {
        params: { month: selectedMonth, year: selectedYear },
      });
      if (res.data?.success) {
        setData(res.data.data || []);
      }
    } catch (error) {
      console.error("Error fetching muster roll report", error);
      toast.error("Failed to load muster roll report");
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedYear]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const getStatusStyle = (status: string) => {
    const baseStatus = status.startsWith("L:") ? "L" : status;
    switch (baseStatus) {
      case "P":
        return "bg-emerald-500 text-white font-bold";
      case "A":
        return "bg-rose-500 text-white font-bold";
      case "OFF":
        return "bg-amber-500 text-white font-semibold";
      case "C.OFF":
        return "bg-orange-500 text-white font-semibold";
      case "L":
        return "bg-blue-500 text-white font-semibold";
      case "HD":
        return "bg-cyan-500 text-white font-semibold";
      case "H":
        return "bg-violet-500 text-white font-semibold";
      case "-":
        return "bg-slate-200 dark:bg-slate-700 text-slate-400 dark:text-slate-500";
      default:
        return "bg-slate-100 text-slate-400";
    }
  };

  const handleExport = () => {
    const headers = [
      "S.No.",
      "Employee ID",
      "Employee Name",
      "Department",
      "Designation",
      ...daysArray.map(day => `Day ${day}`)
    ];

    const csvData = data.map((item) => [
      item.sNo,
      item.employeeId,
      item.name,
      item.department,
      item.designation,
      ...item.dailyStatus.map(status => {
        if (status.startsWith("L:")) {
          return status.split(":")[1];
        }
        return status;
      })
    ]);

    const csvContent = [
      headers.join(","),
      ...csvData.map((row) => row.map(val => `"${val}"`).join(","))
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    const monthName = months.find(m => m.value === selectedMonth)?.fullName || "";
    link.setAttribute("href", url);
    link.setAttribute("download", `Muster_Roll_Attendance_${monthName}_${selectedYear}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportExcel = () => {
    if (data.length === 0) return;

    const monthName = months.find(m => m.value === selectedMonth)?.fullName || "";

    const getExcelStyle = (status: string) => {
      const baseStatus = status.startsWith("L:") ? "L" : status;
      switch (baseStatus) {
        case "P":
          return "background-color: #10b981; color: #ffffff; font-weight: bold; text-align: center;";
        case "A":
          return "background-color: #f43f5e; color: #ffffff; font-weight: bold; text-align: center;";
        case "OFF":
          return "background-color: #f59e0b; color: #ffffff; font-weight: bold; text-align: center;";
        case "C.OFF":
          return "background-color: #f97316; color: #ffffff; font-weight: bold; text-align: center;";
        case "L":
          return "background-color: #3b82f6; color: #ffffff; font-weight: bold; text-align: center;";
        case "HD":
          return "background-color: #06b6d4; color: #ffffff; font-weight: bold; text-align: center;";
        case "H":
          return "background-color: #8b5cf6; color: #ffffff; font-weight: bold; text-align: center;";
        case "-":
          return "background-color: #f1f5f9; color: #94a3b8; text-align: center;";
        default:
          return "text-align: center;";
      }
    };

    const getStatusText = (status: string) => {
      if (status.startsWith("L:")) {
        const [_, code] = status.split(":");
        return code;
      }
      return status;
    };

    // Construct XML/HTML Excel table
    let html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta http-equiv="content-type" content="application/vnd.ms-excel; charset=UTF-8">
        <!--[if gte mso 9]>
        <xml>
          <x:ExcelWorkbook>
            <x:ExcelWorksheets>
              <x:ExcelWorksheet>
                <x:Name>Muster Roll</x:Name>
                <x:WorksheetOptions>
                  <x:DisplayGridlines/>
                </x:WorksheetOptions>
              </x:ExcelWorksheet>
            </x:ExcelWorksheets>
          </x:ExcelWorkbook>
        </xml>
        <![endif]-->
        <style>
          table { border-collapse: collapse; }
          th, td { border: 1px solid #cbd5e1; padding: 6px; font-family: Calibri, Arial, sans-serif; font-size: 10pt; }
          th { background-color: #f1f5f9; color: #1e293b; font-weight: bold; text-align: center; }
          .title { font-size: 14pt; font-weight: bold; color: #1e293b; text-align: left; }
        </style>
      </head>
      <body>
        <table>
          <tr>
            <td colspan="${daysArray.length + 5}" class="title" style="border: none;">${monthName.toUpperCase()} ${selectedYear} ATTENDANCE MUSTER ROLL REPORT</td>
          </tr>
          <tr></tr>
          <tr>
            <th>S.No.</th>
            <th>Employee ID</th>
            <th>Employee Name</th>
            <th>Department</th>
            <th>Designation</th>
            ${daysArray.map(d => `<th>${d}</th>`).join("")}
          </tr>
    `;

    data.forEach(item => {
      html += `
        <tr>
          <td style="text-align: center; background-color: #f8fafc;">${item.sNo}</td>
          <td style="text-align: center; background-color: #f8fafc; font-weight: 500;">${item.employeeId}</td>
          <td style="font-weight: bold; background-color: #f8fafc;">${item.name}</td>
          <td style="background-color: #f8fafc;">${item.department}</td>
          <td style="background-color: #f8fafc;">${item.designation}</td>
          ${item.dailyStatus.map(status => {
            const style = getExcelStyle(status);
            const text = getStatusText(status);
            return `<td style="${style}">${text || "-"}</td>`;
          }).join("")}
        </tr>
      `;
    });

    html += `
        </table>
      </body>
      </html>
    `;

    const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `Muster_Roll_Attendance_${monthName}_${selectedYear}.xls`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const currentMonthName = months.find(m => m.value === selectedMonth)?.fullName || "";

  return (
    <div className="p-6 max-w-[1600px] mx-auto flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wide">
            {currentMonthName} {selectedYear} ATTENDANCE SHEET
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm">
            Monthly muster roll view with status code grid.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="border border-slate-300 dark:border-slate-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <Button onClick={handleExport} disabled={data.length === 0} variant="outline" className="flex items-center gap-2">
            <Download className="h-4 w-4" /> Export CSV
          </Button>

          <Button onClick={handleExportExcel} disabled={data.length === 0} className="flex items-center gap-2">
            <Download className="h-4 w-4" /> Export Excel
          </Button>
        </div>
      </div>

      {/* Grid Legend */}
      <div className="flex flex-wrap gap-4 p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold">
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 flex items-center justify-center rounded bg-emerald-500 text-white text-[10px]">P</span>
          <span className="text-slate-600 dark:text-slate-300">Present / Late</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 flex items-center justify-center rounded bg-rose-500 text-white text-[10px]">A</span>
          <span className="text-slate-600 dark:text-slate-300">Absent</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 flex items-center justify-center rounded bg-amber-500 text-white text-[10px]">OFF</span>
          <span className="text-slate-600 dark:text-slate-300">Weekly Off</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 flex items-center justify-center rounded bg-orange-500 text-white text-[10px]">C.OFF</span>
          <span className="text-slate-600 dark:text-slate-300">Comp Off / MCO</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 flex items-center justify-center rounded bg-blue-500 text-white text-[10px]">L</span>
          <span className="text-slate-600 dark:text-slate-300">Leave</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 flex items-center justify-center rounded bg-cyan-500 text-white text-[10px]">HD</span>
          <span className="text-slate-600 dark:text-slate-300">Half Day</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 flex items-center justify-center rounded bg-violet-500 text-white text-[10px]">H</span>
          <span className="text-slate-600 dark:text-slate-300">Holiday</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 flex items-center justify-center rounded bg-slate-200 dark:bg-slate-700 text-slate-400 text-[10px]">-</span>
          <span className="text-slate-600 dark:text-slate-300">No Data / Pre-joining</span>
        </div>
      </div>

      {/* Grid container with double scroll support */}
      <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="overflow-x-auto max-w-full">
          <table className="w-full text-xs border-collapse">
            <thead className="text-[11px] text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 font-bold uppercase">
              <tr>
                <th className="sticky left-0 z-20 bg-slate-100 dark:bg-slate-800 px-3 py-3 border-r border-slate-200 dark:border-slate-700 text-center min-w-[50px]">S.No.</th>
                <th className="sticky left-[50px] z-20 bg-slate-100 dark:bg-slate-800 px-4 py-3 border-r border-slate-200 dark:border-slate-700 min-w-[120px] text-left">Name</th>
                <th className="px-4 py-3 border-r border-slate-200 dark:border-slate-700 min-w-[120px] text-left">Department</th>
                <th className="px-4 py-3 border-r border-slate-200 dark:border-slate-700 min-w-[120px] text-left">Designation</th>
                {daysArray.map((day) => (
                  <th key={day} className="px-1.5 py-3 text-center border-r border-slate-200 dark:border-slate-700 min-w-[40px] hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={totalDays + 4} className="px-4 py-12 text-center text-slate-500">
                    Loading attendance grid...
                  </td>
                </tr>
              ) : data.length === 0 ? (
                <tr>
                  <td colSpan={totalDays + 4} className="px-4 py-12 text-center text-slate-500">
                    No active employees or attendance data found for this period.
                  </td>
                </tr>
              ) : (
                data.map((row, idx) => (
                  <tr key={idx} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="sticky left-0 z-10 bg-white dark:bg-slate-800 px-3 py-2.5 border-r border-slate-200 dark:border-slate-700 text-center font-medium text-slate-800 dark:text-slate-200">
                      {row.sNo}
                    </td>
                    <td className="sticky left-[50px] z-10 bg-white dark:bg-slate-800 px-4 py-2.5 border-r border-slate-200 dark:border-slate-700 font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {row.name}
                    </td>
                    <td className="px-4 py-2.5 border-r border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {row.department}
                    </td>
                    <td className="px-4 py-2.5 border-r border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {row.designation}
                    </td>
                    {row.dailyStatus.map((status, dayIdx) => {
                      const isLeave = status.startsWith("L:");
                      const displayCode = isLeave ? status.split(":")[1] : status;
                      const leaveName = isLeave ? status.split(":")[2] : null;
                      const tooltip = leaveName ? `${leaveName} (${displayCode})` : undefined;

                      return (
                        <td key={dayIdx} className="px-1 py-1.5 border-r border-slate-200 dark:border-slate-700 text-center">
                          <div
                            title={tooltip}
                            className={`w-8 h-8 mx-auto flex items-center justify-center rounded text-[10px] shadow-sm uppercase tracking-tighter transition-all ${isLeave ? 'cursor-help font-bold' : ''} ${getStatusStyle(status)}`}
                          >
                            {displayCode}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom Month Navigation Tabs (Excel-like Sheet Tabs) */}
      <div className="flex items-center overflow-x-auto border-b border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900/50 p-1 rounded-lg">
        {months.map((m) => (
          <button
            key={m.value}
            onClick={() => setSelectedMonth(m.value)}
            className={`px-5 py-2.5 text-xs font-bold transition-all whitespace-nowrap rounded-md ${selectedMonth === m.value
                ? "bg-white dark:bg-slate-800 text-primary border-t-2 border-primary shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
          >
            {m.label} {selectedYear}
          </button>
        ))}
      </div>
    </div>
  );
};

export default MusterRollReport;
