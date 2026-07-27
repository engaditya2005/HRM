import { useRef, useState, useEffect } from "react";
import type { Employee } from "../../types";
import { Modal } from "../../components/ui";
import { Printer, Pencil, Check, ChevronRight, ChevronLeft } from "lucide-react";
import { Button } from "../../components/ui";
import api from "../../lib/api";
import toast from "react-hot-toast";
import { formatFullName } from "../../utils/formatName";

interface OfferLetterModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee: Employee | null;
  companyName?: string;
  autoPrint?: boolean;
  viewOnly?: boolean;
  initialPage?: number;
}

export const OfferLetterModal = ({
  isOpen,
  onClose,
  employee,
  companyName: propCompanyName,
  autoPrint = false,
  viewOnly = false,
  initialPage,
}: OfferLetterModalProps) => {
  const offerPrintRef = useRef<HTMLDivElement>(null);
  const joiningPrintRef = useRef<HTMLDivElement>(null);
  const emp = employee as any;

  // Which "page" is visible: 0 = Offer Letter, 1 = Joining Letter
  const [activePage, setActivePage] = useState(0);
  const [editMode, setEditMode] = useState(false);
  const [joinEditMode, setJoinEditMode] = useState(false);

  const [showOfferLetterPortal, setShowOfferLetterPortal] = useState(true);
  const [showJoiningLetterPortal, setShowJoiningLetterPortal] = useState(true);

  // Custom templates states
  const [customOfferLetterText, setCustomOfferLetterText] = useState("");
  const [customJoiningLetterText, setCustomJoiningLetterText] = useState("");
  const [useCustomOffer, setUseCustomOffer] = useState(false);
  const [useCustomJoining, setUseCustomJoining] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [companyLogo, setCompanyLogo] = useState<string>("");
  const [letterFooter, setLetterFooter] = useState<string>("");

  useEffect(() => {
    if (!isOpen) return;
    const fetchTenantInfo = async () => {
      try {
        const res = await api.get("/tenants/self");
        const companyData = res.data?.data;
        const logo = companyData?.logo || companyData?.logoUrl || companyData?.tenant?.logo || "";
        const footerText = companyData?.letterFooter || companyData?.tenant?.letterFooter || "";
        if (logo) setCompanyLogo(logo);
        if (footerText) setLetterFooter(footerText);
      } catch {
        // ignore
      }
    };
    void fetchTenantInfo();
  }, [isOpen]);

  // Initialize checkboxes and custom templates from employee document
  useEffect(() => {
    if (!emp) return;
    setShowOfferLetterPortal(emp.showOfferLetter !== false);
    setShowJoiningLetterPortal(emp.showJoiningLetter !== false);
    setCustomOfferLetterText(emp.customOfferLetterText || "");
    setUseCustomOffer(Boolean(emp.customOfferLetterText));
    setCustomJoiningLetterText(emp.customJoiningLetterText || "");
    setUseCustomJoining(Boolean(emp.customJoiningLetterText));
  }, [employee]);

  const handleToggleOfferLetterPortal = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.checked;
    setShowOfferLetterPortal(val);
    if (!emp?._id) return;
    try {
      await api.patch(`/employees/${emp._id}`, { showOfferLetter: val });
      toast.success(val ? "Offer letter visible on employee portal" : "Offer letter hidden from employee portal");
    } catch (err: any) {
      toast.error("Failed to update visibility status");
      setShowOfferLetterPortal(!val);
    }
  };

  const handleToggleJoiningLetterPortal = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.checked;
    setShowJoiningLetterPortal(val);
    if (!emp?._id) return;
    try {
      await api.patch(`/employees/${emp._id}`, { showJoiningLetter: val });
      toast.success(val ? "Joining letter visible on employee portal" : "Joining letter hidden from employee portal");
    } catch (err: any) {
      toast.error("Failed to update visibility status");
      setShowJoiningLetterPortal(!val);
    }
  };

  const handleToggleEditMode = async () => {
    if (editMode) {
      if (!emp?._id) return;
      setIsSaving(true);
      try {
        const textToSave = useCustomOffer ? customOfferLetterText : "";
        await api.patch(`/employees/${emp._id}`, {
          customOfferLetterText: textToSave,
        });
        toast.success("Offer letter saved successfully");
      } catch (err) {
        toast.error("Failed to save offer letter changes");
      } finally {
        setIsSaving(false);
      }
    }
    setEditMode(!editMode);
  };

  const handleToggleJoinEditMode = async () => {
    if (joinEditMode) {
      if (!emp?._id) return;
      setIsSaving(true);
      try {
        const textToSave = useCustomJoining ? customJoiningLetterText : "";
        await api.patch(`/employees/${emp._id}`, {
          customJoiningLetterText: textToSave,
        });
        toast.success("Joining letter saved successfully");
      } catch (err) {
        toast.error("Failed to save joining letter changes");
      } finally {
        setIsSaving(false);
      }
    }
    setJoinEditMode(!joinEditMode);
  };

  // ─── Offer Letter fields ──────────────────────────────────────────────────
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
    closingLine:
      "We look forward to welcoming you to our family. Should you have any questions, please feel free to reach out to the HR department.",
    terms: [
      "This offer is contingent upon successful completion of background verification and submission of all required documents.",
      "You will be entitled to leaves and benefits as per company policy in effect from time to time.",
      "This offer letter is valid for {offerValidity} from the date of issuance. Please sign and return a copy as acceptance.",
      "The employment is subject to the terms outlined in the formal Employment Agreement provided on or before your joining date.",
    ],
  });

  // ─── Joining Letter fields ────────────────────────────────────────────────
  const [joinFields, setJoinFields] = useState({
    companyName: "",
    fullName: "",
    designation: "",
    department: "",
    joiningDate: "",
    email: "",
    ctc: "",
    employmentType: "",
    reportingManager: "",
    workLocation: "",
    greetingLine:
      "We are delighted to confirm your appointment and formally welcome you to our organisation. We are confident that you will make significant contributions to our team.",
    closingLine:
      "We are excited to have you on board and look forward to your valuable contributions. Please feel free to reach out to the HR department for any queries.",
    terms: [
      "You are required to report to the HR department on your first day with all original documents for verification.",
      "Your employment is governed by the company's policies and procedures as updated from time to time.",
      "You will be entitled to leaves and benefits as per company policy.",
      "This letter serves as an official confirmation of your joining and is subject to satisfactory completion of all pre-employment formalities.",
    ],
  });

  // Initialize fields when modal opens or employee changes
  useEffect(() => {
    if (!emp) return;
    const rawName =
      formatFullName(emp.firstName, emp.lastName) || emp.name || "";
    const desig =
      typeof emp.designation === "object" && emp.designation !== null
        ? (emp.designation as any)?.title ||
        (emp.designation as any)?.name ||
        ""
        : typeof emp.designation === "string"
          ? emp.designation
          : "";
    const dept =
      typeof emp.department === "object" && emp.department !== null
        ? (emp.department as any)?.name || ""
        : typeof emp.department === "string"
          ? emp.department
          : "";
    const joining =
      emp.joiningDate || emp.dateOfJoining
        ? new Date(
          emp.joiningDate || emp.dateOfJoining
        ).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "long",
          year: "numeric",
        })
        : "";
    const ctcVal = emp.ctc
      ? `₹${Number(emp.ctc).toLocaleString("en-IN")} per annum`
      : "";

    setFields((prev) => ({
      ...prev,
      companyName: propCompanyName || prev.companyName || "Your Company",
      fullName: rawName,
      designation: desig,
      department: dept,
      joiningDate: joining,
      email: emp.email || "",
      ctc: ctcVal,
      employmentType: emp.employmentType || "Full-Time",
      probationPeriod: emp.probationPeriod || "",
    }));

    setJoinFields((prev) => ({
      ...prev,
      companyName: propCompanyName || prev.companyName || "Your Company",
      fullName: rawName,
      designation: desig,
      department: dept,
      joiningDate: joining,
      email: emp.email || "",
      ctc: ctcVal,
      employmentType: emp.employmentType || "Full-Time",
    }));
  }, [employee, propCompanyName]);

  // Auto-slide to Joining Letter if offer is accepted
  useEffect(() => {
    if (isOpen) {
      if (typeof initialPage === "number") {
        setActivePage(initialPage);
      } else {
        setActivePage(emp?.isOfferAccepted ? 1 : 0);
      }
      setEditMode(false);
      setJoinEditMode(false);
    }
  }, [isOpen, employee, initialPage]);

  // Auto-print
  useEffect(() => {
    if (isOpen && autoPrint) {
      const timer = setTimeout(() => handleOfferPrint(), 800);
      return () => clearTimeout(timer);
    }
  }, [isOpen, autoPrint]);

  if (!employee) return null;

  const today = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  const resolvedCompanyLogo = companyLogo || (typeof emp?.company === "object" && ((emp.company as any)?.logo || (emp.company as any)?.logoUrl)) || "";
  const resolvedLetterFooter = letterFooter || (typeof emp?.company === "object" && (emp.company as any)?.letterFooter) || "";

  const resolvedTerms = fields.terms.map((t) =>
    t
      .replace("{probationPeriod}", fields.probationPeriod)
      .replace("{offerValidity}", fields.offerValidity)
  );

  const getStandardOfferText = () => {
    return `${fields.companyName}
Date: ${today}
Ref: OL/${emp?.employeeId || "——"}/${new Date().getFullYear()}

OFFER OF EMPLOYMENT

Dear ${fields.fullName},

${fields.greetingLine} ${fields.companyName}. After careful consideration of your qualifications and experience, we are confident that you will be a valuable addition to our team.

Full Name: ${fields.fullName}
Designation / Position: ${fields.designation}
Department: ${fields.department}
Date of Joining: ${fields.joiningDate}
Email: ${fields.email}
CTC (Annual): ${fields.ctc}
Employment Type: ${fields.employmentType}
Probation Period: ${fields.probationPeriod}

Terms & Conditions:
${fields.probationPeriod ? `- The first ${fields.probationPeriod} shall be considered a probationary period, during which your performance will be reviewed.\n` : ""}${fields.terms.map((term) => `- ${term.replace("{probationPeriod}", fields.probationPeriod).replace("{offerValidity}", fields.offerValidity)}`).join("\n")}

${fields.closingLine}

Authorized Signatory                    Candidate Signature
${fields.companyName}                    ${fields.fullName}
`;
  };

  const getStandardJoiningText = () => {
    return `${joinFields.companyName}
Date: ${today}
Ref: JL/${emp?.employeeId || "——"}/${new Date().getFullYear()}

JOINING LETTER

Dear ${joinFields.fullName},

${joinFields.greetingLine}

Full Name: ${joinFields.fullName}
Designation / Position: ${joinFields.designation}
Department: ${joinFields.department}
Date of Joining: ${joinFields.joiningDate}
Email: ${joinFields.email}
CTC (Annual): ${joinFields.ctc}
Employment Type: ${joinFields.employmentType}
Reporting Manager: ${joinFields.reportingManager || ""}
Work Location: ${joinFields.workLocation || ""}

Terms & Conditions:
${joinFields.terms.map((term) => `- ${term}`).join("\n")}

${joinFields.closingLine}

Authorized Signatory                    Employee Signature
${joinFields.companyName}                    ${joinFields.fullName}
`;
  };

  // ─── Print helpers ────────────────────────────────────────────────────────
  const buildPrintWindow = (html: string, title: string) => {
    const w = window.open("", "_blank", "width=900,height=700");
    if (!w) return;
    w.document.write(`<!DOCTYPE html><html><head>
      <title>${title}</title>
      <style>
        *{margin:0;padding:0;box-sizing:border-box}
        body{font-family:'Times New Roman',Times,serif;font-size:12pt;color:#1a1a1a;background:white}
        .page{width:210mm;min-height:297mm;margin:0 auto;padding:15mm 18mm}
        img{max-height:75px;max-width:220px;width:auto;height:auto;object-fit:contain;margin-bottom:6px;display:block}
        .header{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:24pt;padding-bottom:12pt;border-bottom:2px solid #1e3a5f}
        .company-name{font-size:20pt;font-weight:bold;color:#1e3a5f;letter-spacing:0.5pt}
        .date-ref{text-align:right;font-size:10pt;color:#444}
        h2{text-align:center;font-size:14pt;color:#1e3a5f;margin:20pt 0 16pt;text-decoration:underline;letter-spacing:1pt}
        p{margin-bottom:10pt;line-height:1.7;text-align:justify}
        .key-table{width:100%;border-collapse:collapse;margin:14pt 0}
        .key-table td{padding:7pt 10pt;font-size:11pt;border:1px solid #ccc}
        .key-table td:first-child{font-weight:bold;background:#f0f5ff;width:38%;color:#1e3a5f}
        .section-title{font-weight:bold;font-size:11pt;color:#1e3a5f;margin:14pt 0 6pt;text-transform:uppercase;letter-spacing:0.5pt}
        ul{margin-left:18pt;margin-bottom:10pt}
        ul li{margin-bottom:5pt;line-height:1.6}
        .signature-area{margin-top:36pt;display:flex;justify-content:space-between}
        .sig-box{text-align:center}
        .sig-line{border-bottom:1px solid #333;width:140pt;margin-bottom:5pt}
        .sig-label{font-size:10pt;color:#444}
        .footer{margin-top:30pt;padding-top:10pt;border-top:1px solid #ccc;font-size:9pt;color:#777;text-align:center}
        @media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
      </style></head>
      <body><div class="page">${html}</div></body></html>`);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 500);
  };

  const handleOfferPrint = () => {
    const html = offerPrintRef.current?.innerHTML;
    if (html) buildPrintWindow(html, `Offer Letter - ${fields.fullName}`);
  };

  const handleJoiningPrint = () => {
    const html = joiningPrintRef.current?.innerHTML;
    if (html) buildPrintWindow(html, `Joining Letter - ${joinFields.fullName}`);
  };

  // ─── Editable field helpers ───────────────────────────────────────────────
  const EF = ({
    field,
    multiline = false,
    className = "",
    isJoin = false,
  }: {
    field: string;
    multiline?: boolean;
    className?: string;
    isJoin?: boolean;
  }) => {
    const mode = isJoin ? joinEditMode : editMode;
    const value = isJoin
      ? (joinFields as any)[field]
      : (fields as any)[field];
    const setter = isJoin
      ? (v: string) => setJoinFields((p) => ({ ...p, [field]: v }))
      : (v: string) => setFields((p) => ({ ...p, [field]: v }));

    if (!mode) return <span className={className}>{value}</span>;
    if (multiline)
      return (
        <textarea
          value={value}
          onChange={(e) => setter(e.target.value)}
          className={`border border-blue-300 rounded px-1 py-0.5 text-sm w-full resize-none focus:outline-none focus:ring-1 focus:ring-blue-400 bg-blue-50 ${className}`}
          rows={2}
        />
      );
    return (
      <input
        type="text"
        value={value}
        onChange={(e) => setter(e.target.value)}
        className={`border border-blue-300 rounded px-1 py-0.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-400 bg-blue-50 ${className}`}
      />
    );
  };

  const isApproved = Boolean(emp?.isOfferAccepted);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={activePage === 0 ? "Offer Letter Preview" : "Joining Letter Preview"}
      size="xl"
    >
      <div className="space-y-4">

        {/* ── Tab navigation ── */}
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 rounded-xl p-1 w-fit">
          <button
            onClick={() => { setActivePage(0); setEditMode(false); }}
            className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all ${activePage === 0
              ? "bg-white dark:bg-slate-700 shadow text-blue-700 dark:text-blue-300"
              : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
          >
            📄 Offer Letter
          </button>
          <button
            onClick={() => { setActivePage(1); setJoinEditMode(false); }}
            disabled={!isApproved}
            title={!isApproved ? "Available after offer is accepted & approved" : ""}
            className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all flex items-center gap-1.5 ${activePage === 1
              ? "bg-white dark:bg-slate-700 shadow text-emerald-700 dark:text-emerald-300"
              : isApproved
                ? "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                : "text-slate-300 dark:text-slate-600 cursor-not-allowed"
              }`}
          >
            🎉 Joining Letter
            {!isApproved && (
              <span className="text-xs bg-amber-100 text-amber-600 px-1.5 py-0.5 rounded-full border border-amber-300">
                Pending
              </span>
            )}
          </button>
        </div>

        {/* ── Slide container ── */}
        <div className="overflow-hidden relative" style={{ minHeight: '70vh' }}>
          <div
            className="flex transition-transform duration-500 ease-in-out"
            style={{ transform: `translateX(-${activePage * 100}%)` }}
          >

            {/* ══════════════ PAGE 0: OFFER LETTER ══════════════ */}
            <div className="w-full flex-shrink-0">
              {/* Toolbar */}
              <div className="flex items-center justify-between gap-3 mb-3">
                <div className="flex flex-col gap-1.5">
                  <p className="text-xs text-slate-400 italic">
                    In the print dialog, select <strong>"Save as PDF"</strong> to download.
                  </p>
                  {!viewOnly && (
                    <div className="flex flex-col gap-1">
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={showOfferLetterPortal}
                          onChange={handleToggleOfferLetterPortal}
                          className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                        Show Offer Letter on Employee Portal
                      </label>
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={useCustomOffer}
                          onChange={(e) => {
                            const val = e.target.checked;
                            setUseCustomOffer(val);
                            if (val && !customOfferLetterText) {
                              setCustomOfferLetterText(getStandardOfferText());
                            }
                          }}
                          className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                        Customize entire letter text (wipes out standard fields)
                      </label>
                    </div>
                  )}
                </div>
                <div className="flex gap-2 flex-wrap justify-end items-center">
                  {!viewOnly && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      leftIcon={editMode ? <Check className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
                      onClick={handleToggleEditMode}
                      isLoading={isSaving}
                      className={editMode ? "border-emerald-500 text-emerald-600" : ""}
                    >
                      {editMode ? "Done Editing" : "Edit Letter"}
                    </Button>
                  )}
                  <Button type="button" variant="outline" size="sm" onClick={onClose}>
                    Close
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    leftIcon={<Printer className="w-4 h-4" />}
                    onClick={handleOfferPrint}
                  >
                    Print / Save as PDF
                  </Button>
                  {isApproved && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      rightIcon={<ChevronRight className="w-4 h-4" />}
                      onClick={() => setActivePage(1)}
                      className="border-emerald-500 text-emerald-600 hover:bg-emerald-50"
                    >
                      Joining Letter
                    </Button>
                  )}
                </div>
              </div>

              {editMode && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-700 dark:bg-blue-900/20 dark:text-blue-300 dark:border-blue-700 mb-3">
                  ✏️ <strong>Edit Mode On</strong> — {useCustomOffer ? 'Edit the custom text below. Click "Done Editing" to save.' : 'Click on any field to edit. Click "Done Editing" when finished.'}
                </div>
              )}

              {/* Offer Letter Preview */}
              <div
                ref={offerPrintRef}
                className="max-w-4xl mx-auto border border-slate-200 dark:border-slate-700 rounded-xl bg-white text-slate-900 p-6 sm:p-8 text-sm font-serif shadow-sm"
                style={{ fontFamily: "'Times New Roman', Times, serif", lineHeight: "1.5" }}
              >
                {useCustomOffer ? (
                  editMode ? (
                    <textarea
                      value={customOfferLetterText}
                      onChange={(e) => setCustomOfferLetterText(e.target.value)}
                      className="w-full min-h-[500px] border border-blue-300 rounded p-4 font-serif text-sm focus:outline-none focus:ring-1 focus:ring-blue-400 bg-blue-50/50 resize-y"
                      placeholder="Write your custom offer letter here..."
                    />
                  ) : (
                    <div className="whitespace-pre-wrap leading-relaxed text-justify" style={{ fontSize: "12pt" }}>
                      {customOfferLetterText}
                    </div>
                  )
                ) : (
                  <>
                    {/* Header */}
                    <div className="flex justify-between items-start border-b-2 border-blue-900 pb-3 mb-4">
                      <div>
                        {resolvedCompanyLogo && (
                          <img src={resolvedCompanyLogo} alt="Company Logo" className="h-16 max-h-20 max-w-[220px] w-auto mb-2 object-contain" />
                        )}
                        <div className="text-xl font-bold text-blue-900 tracking-wide">
                          <EF field="companyName" className="font-bold text-blue-900 text-xl" />
                        </div>
                      </div>
                      <div className="text-right text-xs text-slate-600">
                        <div>Date: {today}</div>
                        <div className="mt-1">Ref: OL/{emp.employeeId || "——"}/{new Date().getFullYear()}</div>
                      </div>
                    </div>

                    <h2 className="text-center text-blue-900 font-bold text-base underline tracking-wider mb-4">
                      OFFER OF EMPLOYMENT
                    </h2>

                    <p className="mb-2">Dear <strong><EF field="fullName" className="font-bold" /></strong>,</p>
                    <p className="mb-2">
                      <EF field="greetingLine" className="inline" />{" "}
                      <strong><EF field="companyName" className="font-bold inline" /></strong>.{" "}
                      After careful consideration of your qualifications and experience, we are confident that you will be a valuable addition to our team.
                    </p>

                    <table className="w-full border-collapse my-3 text-sm">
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
                          .filter(([, k]) => {
                            if (k === "ctc" && !fields.ctc) return false;
                            if (k === "probationPeriod" && !fields.probationPeriod) return false;
                            return true;
                          })
                          .map(([label, k]) => (
                            <tr key={label}>
                              <td className="border border-slate-300 px-3 py-1.5 font-semibold bg-blue-50 text-blue-900 w-2/5">{label}</td>
                              <td className="border border-slate-300 px-3 py-1.5">
                                <EF field={k} className="w-full" />
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>

                    <div className="font-bold text-blue-900 uppercase text-xs tracking-wider mt-3 mb-1.5">
                      Terms & Conditions
                    </div>
                    <ul className="list-disc ml-5 space-y-1 text-sm">
                      {fields.probationPeriod && (
                        <li>{`The first ${fields.probationPeriod} shall be considered a probationary period, during which your performance will be reviewed.`}</li>
                      )}
                      {fields.terms.map((term, i) => (
                        <li key={i}>
                          {editMode ? (
                            <textarea
                              value={term}
                              onChange={(e) => {
                                const t = [...fields.terms];
                                t[i] = e.target.value;
                                setFields((p) => ({ ...p, terms: t }));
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

                    <p className="mt-3 mb-3 text-sm">
                      <EF field="closingLine" multiline className="w-full text-sm" />
                    </p>

                    <div className="flex justify-between mt-8">
                      <div className="text-center">
                        <div className="border-b border-slate-600 w-32 mb-1"></div>
                        <div className="text-xs text-slate-500">Authorized Signatory</div>
                        <div className="text-xs font-semibold">{fields.companyName}</div>
                      </div>
                      <div className="text-center">
                        <div className="border-b border-slate-600 w-32 mb-1"></div>
                        <div className="text-xs text-slate-500">Candidate Signature</div>
                        <div className="text-xs font-semibold">{fields.fullName}</div>
                      </div>
                    </div>

                    {resolvedLetterFooter && (
                      <div className="mt-6 pt-3 border-t border-slate-200 text-center text-xs text-slate-500 font-medium tracking-wide">
                        {resolvedLetterFooter}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* ══════════════ PAGE 1: JOINING LETTER ══════════════ */}
            <div className="w-full flex-shrink-0">
              {/* Toolbar */}
              <div className="flex items-center justify-between gap-3 mb-3">
                <div className="flex flex-col gap-1.5">
                  <p className="text-xs text-slate-400 italic">
                    In the print dialog, select <strong>"Save as PDF"</strong> to download.
                  </p>
                  {!viewOnly && (
                    <div className="flex flex-col gap-1">
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={showJoiningLetterPortal}
                          onChange={handleToggleJoiningLetterPortal}
                          className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                        />
                        Show Joining Letter on Employee Portal
                      </label>
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={useCustomJoining}
                          onChange={(e) => {
                            const val = e.target.checked;
                            setUseCustomJoining(val);
                            if (val && !customJoiningLetterText) {
                              setCustomJoiningLetterText(getStandardJoiningText());
                            }
                          }}
                          className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                        />
                        Customize entire letter text (wipes out standard fields)
                      </label>
                    </div>
                  )}
                </div>
                <div className="flex gap-2 flex-wrap justify-end items-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    leftIcon={<ChevronLeft className="w-4 h-4" />}
                    onClick={() => setActivePage(0)}
                    className="border-blue-400 text-blue-600 hover:bg-blue-50"
                  >
                    Offer Letter
                  </Button>
                  {!viewOnly && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      leftIcon={joinEditMode ? <Check className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
                      onClick={handleToggleJoinEditMode}
                      isLoading={isSaving}
                      className={joinEditMode ? "border-emerald-500 text-emerald-600" : ""}
                    >
                      {joinEditMode ? "Done Editing" : "Edit Letter"}
                    </Button>
                  )}
                  <Button type="button" variant="outline" size="sm" onClick={onClose}>
                    Close
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    leftIcon={<Printer className="w-4 h-4" />}
                    onClick={handleJoiningPrint}
                  >
                    Print / Save as PDF
                  </Button>
                </div>
              </div>

              {joinEditMode && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300 dark:border-emerald-700 mb-3">
                  ✏️ <strong>Edit Mode On</strong> — {useCustomJoining ? 'Edit the custom text below. Click "Done Editing" to save.' : 'Click on any field to edit. Click "Done Editing" when finished.'}
                </div>
              )}

              {/* Joining Letter Preview */}
              <div
                ref={joiningPrintRef}
                className="max-w-4xl mx-auto border border-slate-200 dark:border-slate-700 rounded-xl bg-white text-slate-900 p-6 sm:p-8 text-sm font-serif shadow-sm"
                style={{ fontFamily: "'Times New Roman', Times, serif", lineHeight: "1.5" }}
              >
                {useCustomJoining ? (
                  joinEditMode ? (
                    <textarea
                      value={customJoiningLetterText}
                      onChange={(e) => setCustomJoiningLetterText(e.target.value)}
                      className="w-full min-h-[500px] border border-emerald-300 rounded p-4 font-serif text-sm focus:outline-none focus:ring-1 focus:ring-emerald-400 bg-emerald-50/50 resize-y"
                      placeholder="Write your custom joining letter here..."
                    />
                  ) : (
                    <div className="whitespace-pre-wrap leading-relaxed text-justify" style={{ fontSize: "12pt" }}>
                      {customJoiningLetterText}
                    </div>
                  )
                ) : (
                  <>
                    {/* Header */}
                    <div className="flex justify-between items-start border-b-2 border-emerald-800 pb-3 mb-4">
                      <div>
                        {resolvedCompanyLogo && (
                          <img src={resolvedCompanyLogo} alt="Company Logo" className="h-16 max-h-20 max-w-[220px] w-auto mb-2 object-contain" />
                        )}
                        <div className="text-xl font-bold text-emerald-900 tracking-wide">
                          <EF field="companyName" isJoin className="font-bold text-emerald-900 text-xl" />
                        </div>
                      </div>
                      <div className="text-right text-xs text-slate-600">
                        <div>Date: {today}</div>
                        <div className="mt-1">Ref: JL/{emp.employeeId || "——"}/{new Date().getFullYear()}</div>
                      </div>
                    </div>

                    <h2 className="text-center text-emerald-900 font-bold text-base underline tracking-wider mb-4">
                      JOINING LETTER
                    </h2>

                    <p className="mb-2">Dear <strong><EF field="fullName" isJoin className="font-bold" /></strong>,</p>
                    <p className="mb-2">
                      <EF field="greetingLine" isJoin className="inline" />
                    </p>

                    <table className="w-full border-collapse my-3 text-sm">
                      <tbody>
                        {[
                          ["Full Name", "fullName"],
                          ["Designation / Position", "designation"],
                          ["Department", "department"],
                          ["Date of Joining", "joiningDate"],
                          ["Email", "email"],
                          ["CTC (Annual)", "ctc"],
                          ["Employment Type", "employmentType"],
                          ["Reporting Manager", "reportingManager"],
                          ["Work Location", "workLocation"],
                        ]
                          .filter(([, k]) => {
                            if (k === "ctc" && !joinFields.ctc) return false;
                            if (k === "reportingManager" && !joinFields.reportingManager && !joinEditMode) return false;
                            if (k === "workLocation" && !joinFields.workLocation && !joinEditMode) return false;
                            return true;
                          })
                          .map(([label, k]) => (
                            <tr key={label}>
                              <td className="border border-slate-300 px-3 py-1.5 font-semibold bg-emerald-50 text-emerald-900 w-2/5">{label}</td>
                              <td className="border border-slate-300 px-3 py-1.5">
                                <EF field={k} isJoin className="w-full" />
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>

                    <div className="font-bold text-emerald-900 uppercase text-xs tracking-wider mt-3 mb-1.5">
                      Terms & Conditions
                    </div>
                    <ul className="list-disc ml-5 space-y-1 text-sm">
                      {joinFields.terms.map((term, i) => (
                        <li key={i}>
                          {joinEditMode ? (
                            <textarea
                              value={term}
                              onChange={(e) => {
                                const t = [...joinFields.terms];
                                t[i] = e.target.value;
                                setJoinFields((p) => ({ ...p, terms: t }));
                              }}
                              className="border border-emerald-300 rounded px-1 py-0.5 text-sm w-full resize-none focus:outline-none focus:ring-1 focus:ring-emerald-400 bg-emerald-50"
                              rows={2}
                            />
                          ) : (
                            term
                          )}
                        </li>
                      ))}
                    </ul>

                    <p className="mt-3 mb-3 text-sm">
                      <EF field="closingLine" isJoin multiline className="w-full text-sm" />
                    </p>

                    <div className="flex justify-between mt-8">
                      <div className="text-center">
                        <div className="border-b border-slate-600 w-32 mb-1"></div>
                        <div className="text-xs text-slate-500">Authorized Signatory</div>
                        <div className="text-xs font-semibold">{joinFields.companyName}</div>
                      </div>
                      <div className="text-center">
                        <div className="border-b border-slate-600 w-32 mb-1"></div>
                        <div className="text-xs text-slate-500">Employee Signature</div>
                        <div className="text-xs font-semibold">{joinFields.fullName}</div>
                      </div>
                    </div>

                    {resolvedLetterFooter && (
                      <div className="mt-6 pt-3 border-t border-slate-200 text-center text-xs text-slate-500 font-medium tracking-wide">
                        {resolvedLetterFooter}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

          </div>{/* end flex slider */}
        </div>{/* end overflow-hidden */}

      </div>
    </Modal>
  );
};
