import { useRef, useState, useEffect } from "react";
import type { Employee } from "../../types";
import { Modal } from "../../components/ui";
import { Printer } from "lucide-react";
import { Button } from "../../components/ui";

interface OfferLetterModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee: Employee | null;
  companyName?: string;
  autoPrint?: boolean;
}
//export offer latter 

export const OfferLetterModal = ({
  isOpen,
  onClose,
  employee,
  companyName: propCompanyName,
  autoPrint = false,
}: OfferLetterModalProps) => {
  const printRef = useRef<HTMLDivElement>(null);
  const [editableCompany, setEditableCompany] = useState("");

  // Auto-trigger print when autoPrint=true and modal opens
  useEffect(() => {
    if (isOpen && autoPrint) {
      const timer = setTimeout(() => handlePrint(), 800);
      return () => clearTimeout(timer);
    }
  }, [isOpen, autoPrint]);

  if (!employee) return null;

  const emp = employee as any;

  const today = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  const joiningDate = emp.joiningDate || emp.dateOfJoining
    ? new Date(emp.joiningDate || emp.dateOfJoining).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    })
    : "___________";

  const fullName = `${emp.firstName || ""} ${emp.lastName || ""}`.trim() || "___________";
  const designation =
    typeof emp.designation === "object" && emp.designation !== null
      ? (emp.designation as any)?.title || (emp.designation as any)?.name || "___________"
      : typeof emp.designation === "string" && emp.designation.length > 0
        ? emp.designation
        : "___________";
  const department =
    typeof emp.department === "object" && emp.department !== null
      ? (emp.department as any)?.name || "___________"
      : typeof emp.department === "string" && emp.department.length > 0
        ? emp.department
        : "___________";
  const ctc = emp.ctc
    ? `₹${Number(emp.ctc).toLocaleString("en-IN")} per annum`
    : "As per the salary structure agreed upon";
  const email = emp.email || "___________";
  const companyName = propCompanyName || editableCompany || "Your Company";

  const handlePrint = () => {
    const printContents = printRef.current?.innerHTML;
    if (!printContents) return;

    const printWindow = window.open("", "_blank", "width=900,height=700");
    if (!printWindow) return;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Offer Letter - ${fullName}</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body {
            font-family: 'Times New Roman', Times, serif;
            font-size: 12pt;
            color: #1a1a1a;
            background: white;
          }
          .page {
            width: 210mm;
            min-height: 297mm;
            margin: 0 auto;
            padding: 20mm 22mm;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            margin-bottom: 24pt;
            padding-bottom: 12pt;
            border-bottom: 2px solid #1e3a5f;
          }
          .company-name {
            font-size: 20pt;
            font-weight: bold;
            color: #1e3a5f;
            letter-spacing: 0.5pt;
          }
          .company-sub {
            font-size: 9pt;
            color: #555;
            margin-top: 3pt;
          }
          .date-ref {
            text-align: right;
            font-size: 10pt;
            color: #444;
          }
          h2 {
            text-align: center;
            font-size: 14pt;
            color: #1e3a5f;
            margin: 20pt 0 16pt;
            text-decoration: underline;
            letter-spacing: 1pt;
          }
          p {
            margin-bottom: 10pt;
            line-height: 1.7;
            text-align: justify;
          }
          .greeting { font-size: 11pt; margin-bottom: 10pt; }
          .key-table {
            width: 100%;
            border-collapse: collapse;
            margin: 14pt 0;
          }
          .key-table td {
            padding: 7pt 10pt;
            font-size: 11pt;
            border: 1px solid #ccc;
          }
          .key-table td:first-child {
            font-weight: bold;
            background: #f0f5ff;
            width: 38%;
            color: #1e3a5f;
          }
          .section-title {
            font-weight: bold;
            font-size: 11pt;
            color: #1e3a5f;
            margin: 14pt 0 6pt;
            text-transform: uppercase;
            letter-spacing: 0.5pt;
          }
          ul { margin-left: 18pt; margin-bottom: 10pt; }
          ul li { margin-bottom: 5pt; line-height: 1.6; }
          .signature-area {
            margin-top: 36pt;
            display: flex;
            justify-content: space-between;
          }
          .sig-box { text-align: center; }
          .sig-line {
            border-bottom: 1px solid #333;
            width: 140pt;
            margin-bottom: 5pt;
          }
          .sig-label { font-size: 10pt; color: #444; }
          .footer {
            margin-top: 30pt;
            padding-top: 10pt;
            border-top: 1px solid #ccc;
            font-size: 9pt;
            color: #777;
            text-align: center;
          }
          @media print {
            body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          }
        </style>
      </head>
      <body>
        <div class="page">
          ${printContents}
        </div>
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 500);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Offer Letter Preview"
      size="xl"
    >
      <div className="space-y-4">
        {/* Company Name (editable if not auto-filled) */}
        {!propCompanyName && (
          <div className="flex items-center gap-3 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-lg">
            <span className="text-xs text-amber-700 dark:text-amber-300 shrink-0">⚠️ Company name auto-detect nahi hua:</span>
            <input
              type="text"
              placeholder="Apni company ka naam type karo..."
              value={editableCompany}
              onChange={(e) => setEditableCompany(e.target.value)}
              className="flex-1 text-sm border border-amber-300 rounded px-2 py-1 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>
        )}

        {/* Action buttons */}
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-slate-400 italic">
            In the print dialog, select <strong>"Save as PDF"</strong> instead of a printer to download the PDF.          </p>
          <div className="flex gap-3">
            <Button type="button" variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button
              type="button"
              leftIcon={<Printer className="w-4 h-4" />}
              onClick={handlePrint}
            >
              Print / Save as PDF
            </Button>
          </div>
        </div>

        {/* Offer Letter Preview */}
        <div
          ref={printRef}
          className="border border-slate-200 dark:border-slate-700 rounded-xl bg-white text-slate-900 p-8 text-sm font-serif"
          style={{ fontFamily: "'Times New Roman', Times, serif", lineHeight: "1.7" }}
        >
          {/* Header */}
          <div className="flex justify-between items-start border-b-2 border-blue-900 pb-4 mb-6">
            <div>
              <div className="text-xl font-bold text-blue-900 tracking-wide">{companyName}</div>
              <div className="text-xs text-slate-500 mt-1">Confidential — Offer of Employment</div>
            </div>
            <div className="text-right text-xs text-slate-600">
              <div>Date: {today}</div>
              <div className="mt-1">Ref: OL/{emp.employeeId || "——"}/{new Date().getFullYear()}</div>
            </div>
          </div>

          {/* Title */}
          <h2 className="text-center text-blue-900 font-bold text-base underline tracking-wider mb-5">
            OFFER OF EMPLOYMENT
          </h2>

          {/* Salutation */}
          <p>Dear <strong>{fullName}</strong>,</p>
          <p>
            We are pleased to extend this offer of employment to you at{" "}
            <strong>{companyName}</strong>. After careful consideration of your
            qualifications and experience, we are confident that you will be a
            valuable addition to our team.
          </p>

          {/* Key details table */}
          <table className="w-full border-collapse my-4 text-sm">
            <tbody>
              {[
                ["Full Name", fullName],
                ["Designation / Position", designation],
                ["Department", department],
                ["Date of Joining", joiningDate],
                ["Email", email],
                ["CTC (Annual)", ctc],
                ["Employment Type", emp.employmentType || "Full-Time"],
              ].map(([label, value]) => (
                <tr key={label}>
                  <td className="border border-slate-300 px-3 py-2 font-semibold bg-blue-50 text-blue-900 w-2/5">
                    {label}
                  </td>
                  <td className="border border-slate-300 px-3 py-2">{value}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Terms */}
          <div className="font-bold text-blue-900 uppercase text-xs tracking-wider mt-4 mb-2">
            Terms & Conditions
          </div>
          <ul className="list-disc ml-5 space-y-1 text-sm">
            <li>
              This offer is contingent upon successful completion of background
              verification and submission of all required documents.
            </li>
            <li>
              The first <strong>3 months</strong> shall be considered a
              probationary period, during which your performance will be reviewed.
            </li>
            <li>
              You will be entitled to leaves and benefits as per company policy in
              effect from time to time.
            </li>
            <li>
              This offer letter is valid for <strong>7 days</strong> from the date
              of issuance. Please sign and return a copy as acceptance.
            </li>
            <li>
              The employment is subject to the terms outlined in the formal
              Employment Agreement provided on or before your joining date.
            </li>
          </ul>

          <p className="mt-4">
            We look forward to welcoming you to the{" "}
            <strong>{companyName}</strong> family. Should you have any questions,
            please feel free to reach out to the HR department.
          </p>

          {/* Signature */}
          <div className="flex justify-between mt-10">
            <div className="text-center">
              <div className="border-b border-slate-600 w-36 mb-1"></div>
              <div className="text-xs text-slate-500">Authorized Signatory</div>
              <div className="text-xs font-semibold">{companyName}</div>
            </div>
            <div className="text-center">
              <div className="border-b border-slate-600 w-36 mb-1"></div>
              <div className="text-xs text-slate-500">Candidate Signature</div>
              <div className="text-xs font-semibold">{fullName}</div>
            </div>
          </div>

          {/* Footer */}
          <div className="mt-8 pt-4 border-t border-slate-200 text-center text-xs text-slate-400">
            This is a system-generated offer letter by {companyName}. For queries contact HR.
          </div>
        </div>
      </div>
    </Modal>
  );
};
