import { useState, useEffect, useMemo } from "react";
import { format, startOfMonth } from "date-fns";
import api from "../../lib/api";
import { Download, Search } from "lucide-react";
import { Button } from "../../components/ui/button";
import toast from "react-hot-toast";
import { formatIstDate, formatIstTime } from "../../utils/timezone";

interface PunchRecord {
  _id: string;
  employeeId: string;
  employeeName: string;
  branchName: string;
  date: string;
  punches: string[];
}

const PunchStateReport = () => {
  const [data, setData] = useState<PunchRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [startDate, setStartDate] = useState(
    format(startOfMonth(new Date()), "yyyy-MM-dd")
  );
  const [endDate, setEndDate] = useState(
    format(new Date(), "yyyy-MM-dd")
  );
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  const fetchReport = async () => {
    try {
      setLoading(true);
      const today = format(new Date(), "yyyy-MM-dd");
      const effectiveEndDate = endDate > today ? today : endDate;

      const params = new URLSearchParams({
        startDate,
        endDate: effectiveEndDate,
      });

      const response = await api.get(`/reports/punch-state?${params}`);
      if (response.data?.success) {
        setData(response.data.data || []);
        setCurrentPage(1);
      }
    } catch (error) {
      console.error("Error fetching punch state report", error);
      toast.error("Failed to fetch punch report data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, []);

  const handleExport = () => {
    if (data.length === 0) {
      toast.error("No records to export");
      return;
    }

    const esc = (v: string | number) =>
      String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

    const maxPunches = 10;
    const headers = [
      "Emp Code", "Employee Name", "Date",
      ...Array.from({ length: maxPunches }, (_, i) => `Punch ${i + 1}`)
    ];

    const headerBg = "#1e293b";
    const headerFg = "#ffffff";
    const altBg = "#f8fafc";

    let tableHtml = `
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:x="urn:schemas-microsoft-com:office:excel"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
  <!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets>
    <x:ExcelWorksheet><x:Name>PunchState</x:Name>
    <x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions>
    </x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
  <style>
    td, th { font-family: Calibri, Arial, sans-serif; font-size: 11pt; padding: 6px 10px; border: 1px solid #cbd5e1; }
    th { background-color: ${headerBg}; color: ${headerFg}; font-weight: bold; }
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

    data.forEach((row, i) => {
      const rowClass = i % 2 === 1 ? "alt" : "";
      tableHtml += `<tr class="${rowClass}">
        <td>${esc(row.employeeId)}</td>
        <td>${esc(row.employeeName)}</td>
        <td>${esc(formatIstDate(row.date))}</td>`;

      for (let pIdx = 0; pIdx < maxPunches; pIdx++) {
        const timeVal = row.punches[pIdx] ? formatIstTime(row.punches[pIdx]) : "-";
        tableHtml += `<td style="text-align:center">${esc(timeVal)}</td>`;
      }
      tableHtml += `</tr>`;
    });

    tableHtml += `</tbody></table></body></html>`;

    const fileName = `Punch_State_Report_${startDate}_to_${endDate}.xls`;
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

  const totalPages = Math.ceil(data.length / itemsPerPage);

  const paginatedData = useMemo(() => {
    return data.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  }, [data, currentPage]);

  return (
    <div className="p-6 max-w-[100vw] mx-auto flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">
            Punch State Report
          </h1>
          <p className="text-slate-500 text-sm">
            Detailed log of all employee punches in chronological order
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
            className="border border-slate-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 bg-white"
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
            className="border border-slate-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 bg-white"
          />
          <Button onClick={fetchReport} disabled={loading} variant="outline" className="flex items-center gap-2">
            <Search className="h-4 w-4" /> Filter
          </Button>
          <Button onClick={handleExport} disabled={data.length === 0} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white border-none">
            <Download className="h-4 w-4" /> Export Excel
          </Button>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-[11px] text-slate-600 bg-blue-50 border-b border-slate-200 uppercase whitespace-nowrap">
              <tr>
                <th className="px-3 py-3">Emp Code</th>
                <th className="px-3 py-3">Employee Name</th>
                <th className="px-3 py-3">Date</th>
                {Array.from({ length: 10 }).map((_, i) => (
                  <th key={i} className="px-3 py-3 text-center">Punch {i + 1}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={14} className="px-4 py-8 text-center text-slate-500">
                    Loading punch logs...
                  </td>
                </tr>
              ) : data.length === 0 ? (
                <tr>
                  <td colSpan={14} className="px-4 py-8 text-center text-slate-500">
                    No punch records found for the selected date range.
                  </td>
                </tr>
              ) : (
                paginatedData.map((row, idx) => (
                  <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-3 py-2 font-medium text-slate-800 whitespace-nowrap">{row.employeeId}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{row.employeeName}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{formatIstDate(row.date)}</td>
                    {Array.from({ length: 10 }).map((_, pIdx) => {
                      const timeVal = row.punches[pIdx] ? formatIstTime(row.punches[pIdx]) : null;
                      return (
                        <td key={pIdx} className="px-3 py-2 text-center whitespace-nowrap font-medium">
                          {timeVal ? (
                            <span className="inline-block px-2 py-1 rounded bg-slate-100 text-slate-700 text-xs shadow-sm">
                              {timeVal}
                            </span>
                          ) : (
                            <span className="text-slate-300">-</span>
                          )}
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

      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-4 bg-white px-4 py-3 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-sm text-slate-500 font-medium">
            Showing <span className="font-bold text-slate-700">{Math.min(data.length, (currentPage - 1) * itemsPerPage + 1)}</span> to{" "}
            <span className="font-bold text-slate-700">
              {Math.min(data.length, currentPage * itemsPerPage)}
            </span>{" "}
            of <span className="font-bold text-slate-700">{data.length}</span> records
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
            >
              Previous
            </Button>

            <div className="flex items-center gap-1">
              {Array.from({ length: totalPages }).map((_, i) => {
                const pageNum = i + 1;
                if (
                  pageNum === 1 ||
                  pageNum === totalPages ||
                  Math.abs(pageNum - currentPage) <= 1
                ) {
                  return (
                    <button
                      key={pageNum}
                      onClick={() => setCurrentPage(pageNum)}
                      className={`w-8 h-8 rounded-lg text-xs font-bold transition-all border ${currentPage === pageNum
                        ? "bg-blue-600 text-white shadow-sm border-blue-600"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 border-transparent bg-transparent"
                        }`}
                    >
                      {pageNum}
                    </button>
                  );
                }
                if (
                  (pageNum === 2 && currentPage > 3) ||
                  (pageNum === totalPages - 1 && currentPage < totalPages - 2)
                ) {
                  return <span key={`dots-${pageNum}`} className="text-slate-400 px-1 text-xs">...</span>;
                }
                return null;
              })}
            </div>

            <Button
              variant="outline"
              size="sm"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PunchStateReport;
