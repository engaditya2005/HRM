import { useRef, useState, useEffect } from "react";
import type { Employee } from "../../types";
import { Modal } from "../../components/ui";
import { Printer, Pencil, Check } from "lucide-react";
import { Button } from "../../components/ui";

interface OfferLetterModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee: Employee | null;
  companyName?: string;
  autoPrint?: boolean;
}

export const OfferLetterModal = ({
  isOpen,
  onClose,
  employee,
  companyName: propCompanyName,
  autoPrint = false,
}: OfferLetterModalProps) => {
  const printRef = useRef<HTMLDivElement>(null);
  const emp = employee as any;

  // ─── Editable fields state ────────────────────────────────────────────────
  const [editMode, setEditMode] = useState(false);

  const [fields, setFields] = useState({
    companyName: "",
    fullName: "",
    designation: "",
    department: "",
    joiningDate: "",
    email: "",
    ctc: "",
    employmentType: "",
    probationPeriod: "",
    offerValidity: "7 days",
    greetingLine: "We are pleased to extend this offer of employment to you at",
    closingLine: "We look forward to welcoming you to our family. Should you have any questions, please feel free to reach out to the HR department.",
    terms: [
      "This offer is contingent upon successful completion of background verification and submission of all required documents.",
      "You will be entitled to leaves and benefits as per company policy in effect from time to time.",
      "This offer letter is valid for {offerValidity} from the date of issuance. Please sign and return a copy as acceptance.",
      "The employment is subject to the terms outlined in the formal Employment Agreement provided on or before your joining date.",
    ],
  });

  // Initialize fields when modal opens or employee changes
  useEffect(() => {
    if (!emp) return;
    const rawName = `${emp.firstName || ""} ${emp.lastName || ""}`.trim() || emp.name || "";
    const desig =
      typeof emp.designation === "object" && emp.designation !== null
        ? (emp.designation as any)?.title || (emp.designation as any)?.name || ""
        : typeof emp.designation === "string" ? emp.designation : "";
    const dept =
      typeof emp.department === "object" && emp.department !== null
        ? (emp.department as any)?.name || ""
        : typeof emp.department === "string" ? emp.department : "";
    const joining = emp.joiningDate || emp.dateOfJoining
      ? new Date(emp.joiningDate || emp.dateOfJoining).toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" })
      : "";

    setFields(prev => ({
      ...prev,
      companyName: propCompanyName || prev.companyName || "Your Company",
      fullName: rawName,
      designation: desig,
      department: dept,
      joiningDate: joining,
      email: emp.email || "",
      ctc: emp.ctc ? `₹${Number(emp.ctc).toLocaleString("en-IN")} per annum` : "",
      employmentType: emp.employmentType || "Full-Time",
      probationPeriod: emp.probationPeriod || "",
    }));
  }, [employee, propCompanyName]);

  // Auto-print
  useEffect(() => {
    if (isOpen && autoPrint) {
      const timer = setTimeout(() => handlePrint(), 800);
      return () => clearTimeout(timer);
    }
  }, [isOpen, autoPrint]);

  if (!employee) return null;

  const today = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" });

  const resolvedTerms = fields.terms.map(t =>
    t.replace("{probationPeriod}", fields.probationPeriod).replace("{offerValidity}", fields.offerValidity)
  );

  const handlePrint = () => {
    const printContents = printRef.current?.innerHTML;
    if (!printContents) return;
    const printWindow = window.open("", "_blank", "width=900,height=700");
    if (!printWindow) return;
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Offer Letter - ${fields.fullName}</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Times New Roman', Times, serif; font-size: 12pt; color: #1a1a1a; background: white; }
          .page { width: 210mm; min-height: 297mm; margin: 0 auto; padding: 20mm 22mm; }
          .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24pt; padding-bottom: 12pt; border-bottom: 2px solid #1e3a5f; }
          .company-name { font-size: 20pt; font-weight: bold; color: #1e3a5f; letter-spacing: 0.5pt; }
          .company-sub { font-size: 9pt; color: #555; margin-top: 3pt; }
          .date-ref { text-align: right; font-size: 10pt; color: #444; }
          h2 { text-align: center; font-size: 14pt; color: #1e3a5f; margin: 20pt 0 16pt; text-decoration: underline; letter-spacing: 1pt; }
          p { margin-bottom: 10pt; line-height: 1.7; text-align: justify; }
          .key-table { width: 100%; border-collapse: collapse; margin: 14pt 0; }
          .key-table td { padding: 7pt 10pt; font-size: 11pt; border: 1px solid #ccc; }
          .key-table td:first-child { font-weight: bold; background: #f0f5ff; width: 38%; color: #1e3a5f; }
          .section-title { font-weight: bold; font-size: 11pt; color: #1e3a5f; margin: 14pt 0 6pt; text-transform: uppercase; letter-spacing: 0.5pt; }
          ul { margin-left: 18pt; margin-bottom: 10pt; }
          ul li { margin-bottom: 5pt; line-height: 1.6; }
          .signature-area { margin-top: 36pt; display: flex; justify-content: space-between; }
          .sig-box { text-align: center; }
          .sig-line { border-bottom: 1px solid #333; width: 140pt; margin-bottom: 5pt; }
          .sig-label { font-size: 10pt; color: #444; }
          .footer { margin-top: 30pt; padding-top: 10pt; border-top: 1px solid #ccc; font-size: 9pt; color: #777; text-align: center; }
          @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
        </style>
      </head>
      <body><div class="page">${printContents}</div></body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 500);
  };

  // Helper: editable inline text
  const EF = ({ field, multiline = false, className = "" }: { field: keyof typeof fields; multiline?: boolean; className?: string }) => {
    if (!editMode) return <span className={className}>{fields[field] as string}</span>;
    if (multiline) return (
      <textarea
        value={fields[field] as string}
        onChange={e => setFields(p => ({ ...p, [field]: e.target.value }))}
        className={`border border-blue-300 rounded px-1 py-0.5 text-sm w-full resize-none focus:outline-none focus:ring-1 focus:ring-blue-400 bg-blue-50 ${className}`}
        rows={2}
      />
    );
    return (
      <input
        type="text"
        value={fields[field] as string}
        onChange={e => setFields(p => ({ ...p, [field]: e.target.value }))}
        className={`border border-blue-300 rounded px-1 py-0.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-400 bg-blue-50 ${className}`}
      />
    );
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Offer Letter Preview" size="xl">
      <div className="space-y-4">
        {/* Toolbar */}
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-slate-400 italic">
            In the print dialog, select <strong>"Save as PDF"</strong> instead of a printer to download the PDF.
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={editMode ? <Check className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
              onClick={() => setEditMode(p => !p)}
              className={editMode ? "border-emerald-500 text-emerald-600" : ""}
            >
              {editMode ? "Done Editing" : "Edit Letter"}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={onClose}>Close</Button>
            <Button type="button" size="sm" leftIcon={<Printer className="w-4 h-4" />} onClick={handlePrint}>
              Print / Save as PDF
            </Button>
          </div>
        </div>

        {editMode && (
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-700 dark:bg-blue-900/20 dark:text-blue-300 dark:border-blue-700">
            ✏️ <strong>Edit Mode On</strong> — Click on any underlined field in the letter below to edit it. Click "Done Editing" when finished.
          </div>
        )}

        {/* Offer Letter Preview */}
        <div
          ref={printRef}
          className="border border-slate-200 dark:border-slate-700 rounded-xl bg-white text-slate-900 p-8 text-sm font-serif"
          style={{ fontFamily: "'Times New Roman', Times, serif", lineHeight: "1.7" }}
        >
          {/* Header */}
          <div className="flex justify-between items-start border-b-2 border-blue-900 pb-4 mb-6">
            <div>
              <div className="text-xl font-bold text-blue-900 tracking-wide">
                <EF field="companyName" className="font-bold text-blue-900 text-xl" />
              </div>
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
          <p>Dear <strong><EF field="fullName" className="font-bold" /></strong>,</p>
          <p>
            <EF field="greetingLine" className="inline" />{" "}
            <strong><EF field="companyName" className="font-bold inline" /></strong>.{" "}
            After careful consideration of your qualifications and experience, we are confident that you will be a valuable addition to our team.
          </p>

          {/* Key details table */}
          <table className="w-full border-collapse my-4 text-sm">
            <tbody>
              {[
                ["Full Name", "fullName"],
                ["Designation / Position", "designation"],
                ["Department", "department"],
                ["Date of Joining", "joiningDate"],
                ["Email", "email"],
                ["CTC (Annual)", "ctc"],
                ["Employment Type", "employmentType"],
                ["Probation Period", "probationPeriod"],
              ]
                .filter(([, fieldKey]) => {
                  // Hide CTC row if value is empty
                  if (fieldKey === "ctc" && !fields.ctc) return false;
                  // Hide Probation Period row if value is empty
                  if (fieldKey === "probationPeriod" && !fields.probationPeriod) return false;
                  return true;
                })
                .map(([label, fieldKey]) => (
                <tr key={label}>
                  <td className="border border-slate-300 px-3 py-2 font-semibold bg-blue-50 text-blue-900 w-2/5">{label}</td>
                  <td className="border border-slate-300 px-3 py-2">
                    <EF field={fieldKey as keyof typeof fields} className="w-full" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Terms */}
          <div className="font-bold text-blue-900 uppercase text-xs tracking-wider mt-4 mb-2">
            Terms & Conditions
          </div>
          <ul className="list-disc ml-5 space-y-1 text-sm">
            {/* Conditionally add probation period term only if probation is set */}
            {fields.probationPeriod && (
              <li>
                {editMode ? (
                  <textarea
                    value={`The first ${fields.probationPeriod} shall be considered a probationary period, during which your performance will be reviewed.`}
                    readOnly
                    className="border border-blue-300 rounded px-1 py-0.5 text-sm w-full resize-none focus:outline-none focus:ring-1 focus:ring-blue-400 bg-blue-50"
                    rows={2}
                  />
                ) : (
                  `The first ${fields.probationPeriod} shall be considered a probationary period, during which your performance will be reviewed.`
                )}
              </li>
            )}
            {fields.terms.map((term, i) => (
              <li key={i}>
                {editMode ? (
                  <textarea
                    value={term}
                    onChange={e => {
                      const newTerms = [...fields.terms];
                      newTerms[i] = e.target.value;
                      setFields(p => ({ ...p, terms: newTerms }));
                    }}
                    className="border border-blue-300 rounded px-1 py-0.5 text-sm w-full resize-none focus:outline-none focus:ring-1 focus:ring-blue-400 bg-blue-50"
                    rows={2}
                  />
                ) : (
                  resolvedTerms[i]
                )}
              </li>
            ))}
          </ul>

          <p className="mt-4">
            <EF field="closingLine" multiline className="w-full" />
          </p>

          {/* Signature */}
          <div className="flex justify-between mt-10">
            <div className="text-center">
              <div className="border-b border-slate-600 w-36 mb-1"></div>
              <div className="text-xs text-slate-500">Authorized Signatory</div>
              <div className="text-xs font-semibold">{fields.companyName}</div>
            </div>
            <div className="text-center">
              <div className="border-b border-slate-600 w-36 mb-1"></div>
              <div className="text-xs text-slate-500">Candidate Signature</div>
              <div className="text-xs font-semibold">{fields.fullName}</div>
            </div>
          </div>

          {/* Footer */}
          <div className="mt-8 pt-4 border-t border-slate-200 text-center text-xs text-slate-400">
            This is a system-generated offer letter by {fields.companyName}. For queries contact HR.
          </div>
        </div>
      </div>
    </Modal>
  );
};
