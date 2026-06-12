import { useState, useEffect, useMemo } from "react";
import { format, startOfMonth } from "date-fns";
import api from "../../lib/api";
import { Download, Search } from "lucide-react";
import { Button } from "../../components/ui/button";
import toast from "react-hot-toast";
import { formatIstDate, formatIstTime } from "../../utils/timezone";

const MasterAttendanceReport = () => {
  const [attendances, setAttendances] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [startDate, setStartDate] = useState(
    format(startOfMonth(new Date()), "yyyy-MM-dd")
  );
  const [endDate, setEndDate] = useState(
    format(new Date(), "yyyy-MM-dd")
  );

  const fetchReport = async () => {
    try {
      setLoading(true);
      const today = format(new Date(), "yyyy-MM-dd");
      const effectiveEndDate = endDate > today ? today : endDate;

      const params = new URLSearchParams({
        startDate,
        endDate: effectiveEndDate,
        limit: "10000", // Retrieve all matching records for the report
      });
      const response = await api.get(`/attendance?${params}`);
      setAttendances(
        response.data.data.attendances ||
        response.data.data.data ||
        response.data.data ||
        []
      );
    } catch (error) {
      console.error("Error fetching report", error);
      toast.error("Failed to fetch report data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, []);

  const getEmpName = (a: any): string => {
    if (typeof a.employee === "object" && a.employee) {
      return `${a.employee.firstName || ""} ${a.employee.lastName || ""}`.trim();
    }
    if (a.employeeName) return a.employeeName;
    return "Unknown Employee";
  };

  const getEmpCode = (a: any): string => {
    if (typeof a.employee === "object" && a.employee)
      return a.employee.employeeId || "";
    if (a.employeeCode) return a.employeeCode;
    return "-";
  };

  const isBreakShiftRecord = (r: any): boolean => {
    const hasOutPunch = (r.punches || []).some((p: any) => p.punchType === "OUT");
    const hasBreaksArray = (r.breaks || []).length > 0;
    return hasOutPunch && !hasBreaksArray;
  };

  const getInAndOutPairs = (r: any) => {
    const pairs: Array<{ in: string; out: string }> = [];
    if (isBreakShiftRecord(r)) {
      let currentIn: string | null = null;
      for (const p of r.punches!) {
        if (p.punchType === "IN") {
          currentIn = p.time;
        } else if (p.punchType === "OUT" && currentIn) {
          pairs.push({ in: currentIn || "", out: p.time || "" });
          currentIn = null;
        }
      }
      if (currentIn) pairs.push({ in: currentIn, out: "" });
    } else if (r.checkIn) {
      const breaks = r.breaks || [];
      let currentIn: string | null = r.checkIn;
      for (const b of breaks) {
        if (b.breakIn) {
          pairs.push({ in: currentIn || "", out: b.breakIn || "" });
          currentIn = b.breakOut || null;
        }
      }
      if (currentIn) {
        pairs.push({ in: currentIn, out: r.checkOut || "" });
      }
    }
    return pairs;
  };

  const toRowData = (r: any) => {
    const empName = getEmpName(r);
    const empCode = getEmpCode(r);
    const dept = typeof r.department === "object" ? (r.department?.name ?? "-") : "-";
    const date = formatIstDate(r.date);

    const isBreakShift = isBreakShiftRecord(r);
    let in1 = "";
    let out1 = "";
    let in2 = "";
    let out2 = "";
    let in3 = "";
    let out3 = "";

    if (isBreakShift) {
      const pairs = getInAndOutPairs(r);
      in1 = formatIstTime(pairs[0]?.in);
      out1 = formatIstTime(pairs[0]?.out);
      in2 = formatIstTime(pairs[1]?.in);
      out2 = formatIstTime(pairs[1]?.out);
      in3 = formatIstTime(pairs[2]?.in);
      out3 = formatIstTime(pairs[2]?.out);
    } else {
      in1 = formatIstTime(r.checkIn);
      out1 = formatIstTime(r.checkOut);
    }

    let breakSessions = 0;
    let totalBreakUsed = 0;
    let allowedBreak = 0;

    if (isBreakShiftRecord(r)) {
      const bsPairs = getInAndOutPairs(r);
      for (let i = 0; i < bsPairs.length - 1; i++) {
        const currentOut = bsPairs[i].out;
        const nextIn = bsPairs[i + 1].in;
        if (currentOut && nextIn) {
          breakSessions++;
        }
      }
      totalBreakUsed = r.breakDuration ?? 0;
      allowedBreak = r.shiftBreakAllowance ?? 0;
    } else {
      const breaksArr = r.breaks ?? [];
      breakSessions = breaksArr.filter((b: any) => b.breakIn).length;
      totalBreakUsed = r.totalBreakUsed ?? 0;
      allowedBreak = r.shiftBreakAllowance ?? r.breakDuration ?? 0;
    }

    const extraBreak = Math.max(0, totalBreakUsed - allowedBreak);
    const workingHours = r.totalHours !== undefined ? r.totalHours : (r.workingHours ?? 0);
    const notes = r.notes ?? "";
    const status = r.status === "On-Leave" && notes && !notes.toLowerCase().includes("status updated by admin")
      ? notes
      : r.status;
    const lateMin = r.lateMinutes ?? 0;
    const hasExtra = extraBreak > 0;

    return {
      empCode, empName, dept, date,
      in1, out1, in2, out2, in3, out3,
      breakSessions, totalBreakUsed, allowedBreak, extraBreak,
      workingHours, status, lateMin, notes, hasExtra,
    };
  };

  const rows = useMemo(() => {
    const sortedRecords = [...attendances].sort((a, b) => {
      const codeA = (typeof a.employee === "object" && a.employee ? a.employee.employeeId || "unknown" : a.employeeCode || "unknown").toLowerCase();
      const codeB = (typeof b.employee === "object" && b.employee ? b.employee.employeeId || "unknown" : b.employeeCode || "unknown").toLowerCase();
      const codeCompare = codeA.localeCompare(codeB);
      if (codeCompare !== 0) return codeCompare;
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });

    const grouped = new Map<string, any[]>();
    sortedRecords.forEach((record) => {
      const key =
        typeof record.employee === "object" && record.employee
          ? record.employee._id || record.employee.employeeId || "unknown"
          : record.employeeCode || "unknown";
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key)!.push(record);
    });
    const flat: any[] = [];
    grouped.forEach((recs) => recs.forEach((r) => flat.push(r)));
    return flat.map(toRowData);
  }, [attendances]);

  // Pagination calculations
  const totalRecords = rows.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const paginatedRows = rows.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  // Reset to page 1 whenever data or page size changes
  useEffect(() => { setCurrentPage(1); }, [attendances, pageSize]);

  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize);
    setCurrentPage(1);
  };

  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= totalPages) setCurrentPage(page);
  };

  const handleExport = () => {
    if (rows.length === 0) {
      toast.error("No records to export");
      return;
    }

    const esc = (v: string | number) =>
      String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

    const headers = [
      "Emp Code", "Employee Name", "Department", "Date",
      "In 1", "Out 1", "In 2", "Out 2", "In 3", "Out 3",
      "Break Sessions", "Total Break (min)", "Allowed Break (min)", "Extra Break (min)",
      "Working Hours", "Status", "Late (min)", "Notes",
    ];

    const headerBg = "#1e293b";
    const headerFg = "#ffffff";
    const extraBg = "#fef2f2";
    const extraFg = "#b91c1c";
    const altBg = "#f8fafc";

    let tableHtml = `
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:x="urn:schemas-microsoft-com:office:excel"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
  <!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets>
    <x:ExcelWorksheet><x:Name>Attendance</x:Name>
    <x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions>
    </x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
  <style>
    td, th { font-family: Calibri, Arial, sans-serif; font-size: 11pt; padding: 6px 10px; border: 1px solid #cbd5e1; }
    th { background-color: ${headerBg}; color: ${headerFg}; font-weight: bold; }
    .extra { background-color: ${extraBg}; color: ${extraFg}; font-weight: bold; }
    .alt { background-color: ${altBg}; }
  </style>
</head>
<body>
<table>
  <thead><tr>`;

    headers.forEach((h) => {
      tableHtml += `<th>${esc(h)}</th>`;
    });
    tableHtml += `</tr></thead><tbody>`;

    rows.forEach((d, i) => {
      const rowClass = d.hasExtra ? "extra" : i % 2 === 1 ? "alt" : "";
      tableHtml += `<tr class="${rowClass}">
        <td>${esc(d.empCode)}</td>
        <td>${esc(d.empName)}</td>
        <td>${esc(d.dept)}</td>
        <td>${esc(d.date)}</td>
        <td>${esc(d.in1)}</td>
        <td>${esc(d.out1)}</td>
        <td>${esc(d.in2)}</td>
        <td>${esc(d.out2)}</td>
        <td>${esc(d.in3)}</td>
        <td>${esc(d.out3)}</td>
        <td style="text-align:center">${esc(d.breakSessions)}</td>
        <td style="text-align:center">${esc(d.totalBreakUsed)}</td>
        <td style="text-align:center">${esc(d.allowedBreak)}</td>
        <td style="text-align:center;${d.hasExtra ? "color:#b91c1c;font-weight:bold;" : ""}">${esc(d.extraBreak > 0 ? `+${d.extraBreak}` : "0")}</td>
        <td style="text-align:center">${esc(d.workingHours !== undefined && d.workingHours !== null ? Number(d.workingHours).toFixed(2) + " hrs" : "-")}</td>
        <td>${esc(d.status)}</td>
        <td style="text-align:center">${esc(d.lateMin)}</td>
        <td>${esc(d.notes)}</td>
      </tr>`;
    });

    tableHtml += `</tbody></table></body></html>`;

    const fileName = `Master_Attendance_Report_${startDate}_to_${endDate}.xls`;
    const blob = new Blob([tableHtml], { type: "application/vnd.ms-excel;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("Excel report downloaded successfully!");
  };

  return (
    <div className="p-6 max-w-[100vw] mx-auto flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">
            Master Attendance Report
          </h1>
          <p className="text-slate-500 text-sm">
            Detailed daily attendance punches and breaks
          </p>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="date"
            value={startDate}
            max={format(new Date(), "yyyy-MM-dd")}
            onChange={(e) => {
              const today = format(new Date(), "yyyy-MM-dd");
              setStartDate(e.target.value > today ? today : e.target.value);
            }}
            className="border border-slate-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
          />
          <span className="text-slate-500">to</span>
          <input
            type="date"
            value={endDate}
            max={format(new Date(), "yyyy-MM-dd")}
            onChange={(e) => {
              const today = format(new Date(), "yyyy-MM-dd");
              setEndDate(e.target.value > today ? today : e.target.value);
            }}
            className="border border-slate-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
          />
          <Button onClick={fetchReport} disabled={loading} variant="outline" className="flex items-center gap-2">
            <Search className="h-4 w-4" /> Filter
          </Button>
          <Button onClick={handleExport} disabled={rows.length === 0} className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white">
            <Download className="h-4 w-4" /> Export Excel
          </Button>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-[11px] text-slate-600 bg-emerald-50 border-b border-slate-200 uppercase whitespace-nowrap">
              <tr>
                <th className="px-3 py-3">Emp Code</th>
                <th className="px-3 py-3">Employee Name</th>
                <th className="px-3 py-3">Department</th>
                <th className="px-3 py-3">Date</th>
                <th className="px-3 py-3 text-center">In 1</th>
                <th className="px-3 py-3 text-center">Out 1</th>
                <th className="px-3 py-3 text-center">In 2</th>
                <th className="px-3 py-3 text-center">Out 2</th>
                <th className="px-3 py-3 text-center">In 3</th>
                <th className="px-3 py-3 text-center">Out 3</th>
                <th className="px-3 py-3 text-center">Break Sessions</th>
                <th className="px-3 py-3 text-center">Total Break (m)</th>
                <th className="px-3 py-3 text-center">Allowed Break (m)</th>
                <th className="px-3 py-3 text-center">Extra Break (m)</th>
                <th className="px-3 py-3 text-center">Working Hours</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-center">Late (m)</th>
                <th className="px-3 py-3 min-w-[150px]">Notes</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={18} className="px-4 py-8 text-center text-slate-500">
                    Loading report data...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={18} className="px-4 py-8 text-center text-slate-500">
                    No data found for the selected date range.
                  </td>
                </tr>
              ) : (
                paginatedRows.map((row, idx) => (
                  <tr key={idx} className={`border-b border-slate-100 ${row.hasExtra ? 'bg-red-50 hover:bg-red-100' : 'hover:bg-slate-50'}`}>
                    <td className="px-3 py-2 font-medium text-slate-800 whitespace-nowrap">{row.empCode}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{row.empName}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{row.dept}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{row.date}</td>
                    <td className="px-3 py-2 text-center text-emerald-600 font-medium whitespace-nowrap">{row.in1 || '-'}</td>
                    <td className="px-3 py-2 text-center text-rose-600 font-medium whitespace-nowrap">{row.out1 || '-'}</td>
                    <td className="px-3 py-2 text-center text-emerald-600 font-medium whitespace-nowrap">{row.in2 || '-'}</td>
                    <td className="px-3 py-2 text-center text-rose-600 font-medium whitespace-nowrap">{row.out2 || '-'}</td>
                    <td className="px-3 py-2 text-center text-emerald-600 font-medium whitespace-nowrap">{row.in3 || '-'}</td>
                    <td className="px-3 py-2 text-center text-rose-600 font-medium whitespace-nowrap">{row.out3 || '-'}</td>
                    <td className="px-3 py-2 text-center whitespace-nowrap">{row.breakSessions}</td>
                    <td className="px-3 py-2 text-center whitespace-nowrap">{row.totalBreakUsed}</td>
                    <td className="px-3 py-2 text-center whitespace-nowrap">{row.allowedBreak}</td>
                    <td className={`px-3 py-2 text-center font-bold whitespace-nowrap ${row.extraBreak > 0 ? 'text-red-600' : 'text-slate-500'}`}>
                      {row.extraBreak > 0 ? `+${row.extraBreak}` : "0"}
                    </td>
                    <td className="px-3 py-2 text-center font-medium whitespace-nowrap">
                      {row.workingHours !== undefined && row.workingHours !== null ? Number(row.workingHours).toFixed(2) + " hrs" : "-"}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        row.status === 'Present' ? 'bg-emerald-100 text-emerald-700' :
                        row.status === 'Absent' ? 'bg-red-100 text-red-700' :
                        row.status === 'Late' || row.status === 'Half-Day' ? 'bg-amber-100 text-amber-700' :
                        'bg-slate-100 text-slate-700'
                      }`}>
                        {row.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-center whitespace-nowrap">{row.lateMin}</td>
                    <td className="px-3 py-2 text-[11px] text-slate-500 truncate max-w-[200px]" title={row.notes}>{row.notes || '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Pagination ── */}
      {!loading && rows.length > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-2 py-3">
          {/* Left: record count info */}
          <p className="text-sm text-slate-500">
            Showing{" "}
            <span className="font-medium text-slate-700">
              {Math.min((currentPage - 1) * pageSize + 1, totalRecords)}
            </span>{" "}–{" "}
            <span className="font-medium text-slate-700">
              {Math.min(currentPage * pageSize, totalRecords)}
            </span>{" "}of{" "}
            <span className="font-medium text-slate-700">{totalRecords}</span> records
          </p>

          {/* Right: page-size dropdown + page navigation */}
          <div className="flex items-center gap-3">
            {/* Page size dropdown */}
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <span>Rows per page:</span>
              <select
                value={pageSize}
                onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                className="border border-slate-300 rounded-md px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 bg-white"
              >
                {[15, 25, 75, 100].map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </div>

            {/* Page buttons */}
            <div className="flex items-center gap-1">
              <button
                onClick={() => handlePageChange(1)}
                disabled={currentPage === 1}
                className="px-2 py-1 text-xs rounded border border-slate-300 disabled:opacity-40 hover:bg-slate-100 disabled:cursor-not-allowed"
              >
                «
              </button>
              <button
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
                className="px-3 py-1 text-xs rounded border border-slate-300 disabled:opacity-40 hover:bg-slate-100 disabled:cursor-not-allowed"
              >
                Previous
              </button>

              {/* Page number pills */}
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
                .reduce<(number | string)[]>((acc, p, i, arr) => {
                  if (i > 0 && (p as number) - (arr[i - 1] as number) > 1) acc.push("…");
                  acc.push(p);
                  return acc;
                }, [])
                .map((p, i) =>
                  p === "…" ? (
                    <span key={`ellipsis-${i}`} className="px-1 text-slate-400 text-xs">…</span>
                  ) : (
                    <button
                      key={p}
                      onClick={() => handlePageChange(p as number)}
                      className={`px-3 py-1 text-xs rounded border ${
                        currentPage === p
                          ? "bg-primary text-white border-primary font-semibold"
                          : "border-slate-300 hover:bg-slate-100"
                      }`}
                    >
                      {p}
                    </button>
                  )
                )}

              <button
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
                className="px-3 py-1 text-xs rounded border border-slate-300 disabled:opacity-40 hover:bg-slate-100 disabled:cursor-not-allowed"
              >
                Next
              </button>
              <button
                onClick={() => handlePageChange(totalPages)}
                disabled={currentPage === totalPages}
                className="px-2 py-1 text-xs rounded border border-slate-300 disabled:opacity-40 hover:bg-slate-100 disabled:cursor-not-allowed"
              >
                »
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MasterAttendanceReport;
