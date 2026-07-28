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
  const [letterPhone, setLetterPhone] = useState<string>("");
  const [letterEmail, setLetterEmail] = useState<string>("");
  const [letterCIN, setLetterCIN] = useState<string>("");

  // Clean HTML helper for saving
  const getCleanHTML = (container: HTMLElement | null) => {
    if (!container) return "";
    const clone = container.cloneNode(true) as HTMLElement;
    clone.removeAttribute("contenteditable");
    clone.querySelectorAll("[contenteditable]").forEach((el) => el.removeAttribute("contenteditable"));
    clone.querySelectorAll(".print\\:hidden, button, .footer-address, .signatory-and-footer").forEach((el) => el.remove());
    clone.querySelectorAll(".ring-2, .border-dashed, .border-emerald-500, .border-blue-500, .ring-emerald-400, .ring-blue-400").forEach((el) => {
      el.classList.remove("ring-2", "border-dashed", "border-emerald-500", "border-blue-500", "ring-emerald-400", "ring-blue-400");
    });
    return clone.innerHTML;
  };

  useEffect(() => {
    if (!isOpen) return;
    const fetchTenantInfo = async () => {
      try {
        const res = await api.get("/tenants/self");
        const companyData = res.data?.data;
        const logo = companyData?.logo || companyData?.logoUrl || companyData?.tenant?.logo || "";
        const footerText = companyData?.letterFooter || companyData?.tenant?.letterFooter || "";
        const phone = companyData?.letterPhone || companyData?.tenant?.letterPhone || "";
        const email = companyData?.letterEmail || companyData?.tenant?.letterEmail || "";
        const cin = companyData?.letterCIN || companyData?.tenant?.letterCIN || "";
        if (logo) setCompanyLogo(logo);
        if (footerText) setLetterFooter(footerText);
        if (phone) setLetterPhone(phone);
        if (email) setLetterEmail(email);
        if (cin) setLetterCIN(cin);
      } catch {
        // ignore
      }
    };
    void fetchTenantInfo();
  }, [isOpen]);

  // Initialize checkboxes and custom templates from employee document
  useEffect(() => {
    if (!isOpen || !emp?._id) return;
    const loadLatestEmp = async () => {
      try {
        const res = await api.get(`/employees/${emp._id}`);
        const latestEmp = res.data?.data;
        if (latestEmp) {
          setShowOfferLetterPortal(latestEmp.showOfferLetter !== false);
          setShowJoiningLetterPortal(latestEmp.showJoiningLetter !== false);
          const offerText = latestEmp.customOfferLetterText || "";
          const joinText = latestEmp.customJoiningLetterText || "";
          setCustomOfferLetterText(offerText);
          setUseCustomOffer(Boolean(offerText));
          setCustomJoiningLetterText(joinText);
          setUseCustomJoining(Boolean(joinText));
        }
      } catch {
        setShowOfferLetterPortal(emp.showOfferLetter !== false);
        setShowJoiningLetterPortal(emp.showJoiningLetter !== false);
        setCustomOfferLetterText(emp.customOfferLetterText || "");
        setUseCustomOffer(Boolean(emp.customOfferLetterText));
        setCustomJoiningLetterText(emp.customJoiningLetterText || "");
        setUseCustomJoining(Boolean(emp.customJoiningLetterText));
      }
    };
    void loadLatestEmp();
  }, [isOpen, emp?._id]);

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

  const attachDeleteButtonsToTableRows = (container: HTMLElement | null) => {
    if (!container) return;
    const trs = container.querySelectorAll("tr");
    trs.forEach((tr) => {
      const lastTd = tr.querySelector("td:last-child");
      if (lastTd && !lastTd.querySelector(".delete-row-btn")) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.contentEditable = "false";
        btn.className = "delete-row-btn ml-2 text-rose-500 hover:text-rose-700 hover:bg-rose-100 rounded px-1.5 py-0.5 text-xs font-bold print:hidden cursor-pointer select-none float-right";
        btn.title = "Delete box/row";
        btn.innerText = "✕";
        btn.onclick = (e) => {
          e.stopPropagation();
          const parentTr = (e.currentTarget as HTMLElement).closest("tr");
          if (parentTr) parentTr.remove();
        };
        lastTd.appendChild(btn);
      }
    });
  };

  const removeDeleteButtonsFromTableRows = (container: HTMLElement | null) => {
    if (!container) return;
    container.querySelectorAll(".delete-row-btn").forEach((btn) => btn.remove());
  };

  const handleAddRow = (container: HTMLElement | null, colorTheme: "blue" | "emerald" = "blue") => {
    if (!container) return;
    const table = container.querySelector("table");
    if (!table) return;
    let tbody = table.querySelector("tbody");
    if (!tbody) {
      tbody = document.createElement("tbody");
      table.appendChild(tbody);
    }
    const tr = document.createElement("tr");
    const bgClass = colorTheme === "emerald" ? "bg-emerald-50 text-emerald-900 font-bold" : "bg-blue-50 text-blue-900 font-bold";
    tr.innerHTML = `
      <td class="border border-slate-300 px-3 py-1.5 font-semibold ${bgClass} w-2/5" contenteditable="true">Custom Field</td>
      <td class="border border-slate-300 px-3 py-1.5" contenteditable="true">
        <div class="flex justify-between items-center">
          <span class="w-full" contenteditable="true">Enter Value</span>
          <button
            type="button"
            contenteditable="false"
            class="delete-row-btn ml-2 text-rose-500 hover:text-rose-700 hover:bg-rose-100 rounded px-1.5 py-0.5 text-xs font-bold print:hidden cursor-pointer select-none float-right"
            title="Delete box/row"
          >
            ✕
          </button>
        </div>
      </td>
    `;
    const delBtn = tr.querySelector(".delete-row-btn") as HTMLButtonElement;
    if (delBtn) {
      delBtn.onclick = (e) => {
        e.stopPropagation();
        tr.remove();
      };
    }
    tbody.appendChild(tr);
  };

  const handleToggleEditMode = async () => {
    if (editMode) {
      if (!emp?._id) return;
      setIsSaving(true);
      try {
        removeDeleteButtonsFromTableRows(offerPrintRef.current);
        const textToSave = getCleanHTML(offerPrintRef.current);
        await api.patch(`/employees/${emp._id}`, {
          customOfferLetterText: textToSave,
        });
        setCustomOfferLetterText(textToSave);
        setUseCustomOffer(Boolean(textToSave));
        toast.success("Offer letter saved successfully");
      } catch (err) {
        toast.error("Failed to save offer letter changes");
      } finally {
        setIsSaving(false);
      }
    } else {
      setTimeout(() => attachDeleteButtonsToTableRows(offerPrintRef.current), 50);
    }
    setEditMode(!editMode);
  };

  const handleToggleJoinEditMode = async () => {
    if (joinEditMode) {
      if (!emp?._id) return;
      setIsSaving(true);
      try {
        removeDeleteButtonsFromTableRows(joiningPrintRef.current);
        const textToSave = getCleanHTML(joiningPrintRef.current);
        await api.patch(`/employees/${emp._id}`, {
          customJoiningLetterText: textToSave,
        });
        setCustomJoiningLetterText(textToSave);
        setUseCustomJoining(Boolean(textToSave));
        toast.success("Joining letter saved successfully");
      } catch (err) {
        toast.error("Failed to save joining letter changes");
      } finally {
        setIsSaving(false);
      }
    } else {
      setTimeout(() => attachDeleteButtonsToTableRows(joiningPrintRef.current), 50);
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
  const resolvedLetterPhone = letterPhone || (typeof emp?.company === "object" && (emp.company as any)?.letterPhone) || "";
  const resolvedLetterEmail = letterEmail || (typeof emp?.company === "object" && (emp.company as any)?.letterEmail) || "";
  const resolvedLetterCIN = letterCIN || (typeof emp?.company === "object" && (emp.company as any)?.letterCIN) || "";

  const resolvedTerms = fields.terms.map((t) =>
    t
      .replace("{probationPeriod}", fields.probationPeriod)
      .replace("{offerValidity}", fields.offerValidity)
  );

  // ─── Print helpers ────────────────────────────────────────────────────────
  const buildPrintWindow = (html: string, title: string) => {
    const w = window.open("", "_blank", "width=900,height=700");
    if (!w) return;
    w.document.write(`<!DOCTYPE html><html><head>
      <title>${title}</title>
      <script src="https://cdn.tailwindcss.com"></script>
      <style>
        @media print {
          html, body { margin: 0; padding: 0; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          @page { size: A4; margin: 10mm 14mm; }
          .page { display: flex !important; flex-direction: column !important; justify-content: space-between !important; min-height: 270mm !important; box-sizing: border-box !important; }
          .footer-address { margin-top: auto !important; padding-top: 8px !important; border-top: 1px solid #cbd5e1 !important; page-break-inside: avoid !important; break-inside: avoid !important; }
          .break-inside-avoid { page-break-inside: avoid !important; break-inside: avoid !important; }
        }
        body { font-family: 'Times New Roman', Times, serif; background: white; color: #0f172a; font-size: 12pt; }
        .page { width: 210mm; min-height: 270mm; margin: 0 auto; padding: 15mm 18mm; box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; position: relative; }
        img { max-height: 105px; max-width: 260px; width: auto; height: auto; object-fit: contain; margin-bottom: 6px; display: block; }
        table { width: 100% !important; border-collapse: collapse !important; margin: 12px 0 !important; }
        td, th { border: 1px solid #cbd5e1 !important; padding: 6px 12px !important; font-size: 11pt !important; }
        .bg-blue-50 { background-color: #eff6ff !important; }
        .bg-emerald-50 { background-color: #ecfdf5 !important; }
        .text-blue-900 { color: #1e3a8a !important; }
        .text-emerald-900 { color: #064e3b !important; }
        .border-blue-900 { border-color: #1e3a8a !important; }
        .border-emerald-800 { border-color: #065f46 !important; }
        .border-slate-600 { border-color: #475569 !important; }
        .border-slate-300 { border-color: #cbd5e1 !important; }
        .border-slate-200 { border-color: #e2e8f0 !important; }
        .font-semibold { font-weight: 600 !important; }
        .font-bold { font-weight: 700 !important; }
      </style></head>
      <body><div class="page">${html}</div></body></html>`);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 600);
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
    className = "",
    isJoin = false,
  }: {
    field: string;
    multiline?: boolean;
    className?: string;
    isJoin?: boolean;
  }) => {
    const value = isJoin
      ? (joinFields as any)[field]
      : (fields as any)[field];
    return <span className={className}>{value}</span>;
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
                    </div>
                  )}
                </div>
                <div className="flex gap-2 flex-wrap justify-end items-center">
                  {useCustomOffer && !viewOnly && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        if (!emp?._id) return;
                        try {
                          await api.patch(`/employees/${emp._id}`, { customOfferLetterText: "" });
                          setCustomOfferLetterText("");
                          setUseCustomOffer(false);
                          setEditMode(false);
                          toast.success("Reset to default offer letter template");
                        } catch {
                          toast.error("Failed to reset template");
                        }
                      }}
                      className="border-rose-300 text-rose-600 hover:bg-rose-50"
                    >
                      Reset Template
                    </Button>
                  )}
                  {!viewOnly && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      leftIcon={editMode ? <Check className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
                      onClick={handleToggleEditMode}
                      isLoading={isSaving}
                      className={editMode ? "border-emerald-500 text-emerald-600 bg-emerald-50" : ""}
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
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-700 dark:bg-blue-900/20 dark:text-blue-300 dark:border-blue-700 mb-3 flex items-center justify-between gap-3 flex-wrap">
                  <span>✏️ <strong>Edit Mode Active (MS Word Style)</strong> — Click on any text, date, table cell, or paragraph below to edit directly. Click <strong>"Done Editing"</strong> when finished.</span>
                  <button
                    type="button"
                    onClick={() => handleAddRow(offerPrintRef.current, "blue")}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 bg-white border border-blue-300 hover:bg-blue-100 rounded px-2.5 py-1 transition-all select-none shadow-sm cursor-pointer shrink-0"
                  >
                    ➕ Add Row to Table
                  </button>
                </div>
              )}

              {/* Offer Letter Preview */}
              <div
                ref={offerPrintRef}
                contentEditable={editMode}
                suppressContentEditableWarning={true}
                className={`max-w-4xl mx-auto border rounded-xl bg-white text-slate-900 p-6 sm:p-8 text-sm font-serif shadow-sm transition-all flex flex-col justify-between min-h-[750px] ${editMode ? "border-blue-500 ring-2 ring-blue-400 ring-dashed" : "border-slate-200 dark:border-slate-700"
                  }`}
                style={{ fontFamily: "'Times New Roman', Times, serif", lineHeight: "1.5" }}
              >
                <div className="flex-1 flex flex-col justify-between">
                  {useCustomOffer && customOfferLetterText ? (
                    <div className="w-full flex-1 flex flex-col justify-between" dangerouslySetInnerHTML={{ __html: customOfferLetterText }} />
                  ) : (
                    <>
                      <div className="flex-1">
                        {/* Header */}
                        <div className="flex justify-between items-end border-b-2 border-blue-900 pb-3 mb-4">
                          <div>
                            {resolvedCompanyLogo && (
                              <img src={resolvedCompanyLogo} alt="Company Logo" className="h-24 max-h-28 max-w-[260px] w-auto mb-2 object-contain" />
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
                                    <div className="flex justify-between items-center">
                                      <EF field={k} className="w-full" />
                                      {editMode && (
                                        <button
                                          type="button"
                                          contentEditable={false}
                                          onClick={(e) => {
                                            const tr = (e.currentTarget as HTMLElement).closest("tr");
                                            if (tr) tr.remove();
                                          }}
                                          className="ml-2 text-rose-500 hover:text-rose-700 hover:bg-rose-100 rounded px-1.5 py-0.5 text-xs font-bold print:hidden cursor-pointer select-none"
                                          title="Delete box/row"
                                        >
                                          ✕
                                        </button>
                                      )}
                                    </div>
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
                          {fields.terms.map((_, i) => (
                            <li key={i}>{resolvedTerms[i]}</li>
                          ))}
                        </ul>

                        <p className="mt-3 mb-3 text-sm">
                          <EF field="closingLine" multiline className="w-full text-sm" />
                        </p>

                      </div>
                    </>
                  )}
                </div>

                <div className="signatory-and-footer mt-auto pt-6 break-inside-avoid page-break-inside-avoid">
                  <div className="mb-4">
                    <div className="text-center w-36">
                      <div className="border-b border-slate-600 w-36 mb-1"></div>
                      <div className="text-xs text-slate-500">Authorized Signatory</div>
                      <div className="text-xs font-semibold">{fields.companyName}</div>
                    </div>
                  </div>

                {(resolvedLetterFooter || resolvedLetterCIN || resolvedLetterEmail || resolvedLetterPhone) && (
                    <div className="footer-address text-center text-xs text-slate-500 font-medium tracking-wide">
                      {resolvedLetterFooter && (
                        <div className="mb-1">{resolvedLetterFooter}</div>
                      )}
                      {(resolvedLetterCIN || resolvedLetterEmail || resolvedLetterPhone) && (
                        <div className="pt-2 border-t border-slate-200 mt-0.5">
                          {[resolvedLetterCIN && `CIN: ${resolvedLetterCIN}`, resolvedLetterEmail && `Email: ${resolvedLetterEmail}`, resolvedLetterPhone && `Ph No. ${resolvedLetterPhone}`].filter(Boolean).join("  ·  ")}
                        </div>
                      )}
                      {!resolvedLetterCIN && !resolvedLetterEmail && !resolvedLetterPhone && resolvedLetterFooter && (
                        <div className="pt-0 border-t border-slate-200" />
                      )}
                    </div>
                  )}
                </div>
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
                  {useCustomJoining && !viewOnly && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        if (!emp?._id) return;
                        try {
                          await api.patch(`/employees/${emp._id}`, { customJoiningLetterText: "" });
                          setCustomJoiningLetterText("");
                          setUseCustomJoining(false);
                          setJoinEditMode(false);
                          toast.success("Reset to default joining letter template");
                        } catch {
                          toast.error("Failed to reset template");
                        }
                      }}
                      className="border-rose-300 text-rose-600 hover:bg-rose-50"
                    >
                      Reset Template
                    </Button>
                  )}
                  {!viewOnly && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      leftIcon={joinEditMode ? <Check className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
                      onClick={handleToggleJoinEditMode}
                      isLoading={isSaving}
                      className={joinEditMode ? "border-emerald-500 text-emerald-600 bg-emerald-50" : ""}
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
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300 dark:border-emerald-700 mb-3 flex items-center justify-between gap-3 flex-wrap">
                  <span>✏️ <strong>Edit Mode Active (MS Word Style)</strong> — Click on any text, date, table cell, or paragraph below to edit directly. Click <strong>"Done Editing"</strong> when finished.</span>
                  <button
                    type="button"
                    onClick={() => handleAddRow(joiningPrintRef.current, "emerald")}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-white border border-emerald-300 hover:bg-emerald-100 rounded px-2.5 py-1 transition-all select-none shadow-sm cursor-pointer shrink-0"
                  >
                    ➕ Add Row to Table
                  </button>
                </div>
              )}

              {/* Joining Letter Preview */}
              <div
                ref={joiningPrintRef}
                contentEditable={joinEditMode}
                suppressContentEditableWarning={true}
                className={`max-w-4xl mx-auto border rounded-xl bg-white text-slate-900 p-6 sm:p-8 text-sm font-serif shadow-sm transition-all flex flex-col justify-between min-h-[750px] ${joinEditMode ? "border-emerald-500 ring-2 ring-emerald-400 ring-dashed" : "border-slate-200 dark:border-slate-700"
                  }`}
                style={{ fontFamily: "'Times New Roman', Times, serif", lineHeight: "1.5" }}
              >
                <div className="flex-1 flex flex-col justify-between">
                  {useCustomJoining && customJoiningLetterText ? (
                    <div className="w-full flex-1 flex flex-col justify-between" dangerouslySetInnerHTML={{ __html: customJoiningLetterText }} />
                  ) : (
                    <>
                      <div className="flex-1">
                        {/* Header */}
                        <div className="flex justify-between items-end border-b-2 border-emerald-800 pb-3 mb-4">
                          <div>
                            {resolvedCompanyLogo && (
                              <img src={resolvedCompanyLogo} alt="Company Logo" className="h-24 max-h-28 max-w-[260px] w-auto mb-2 object-contain" />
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
                                if (k === "reportingManager" && !joinFields.reportingManager) return false;
                                if (k === "workLocation" && !joinFields.workLocation) return false;
                                return true;
                              })
                              .map(([label, k]) => (
                                <tr key={label}>
                                  <td className="border border-slate-300 px-3 py-1.5 font-semibold bg-emerald-50 text-emerald-900 w-2/5">{label}</td>
                                  <td className="border border-slate-300 px-3 py-1.5">
                                    <div className="flex justify-between items-center">
                                      <EF field={k} isJoin className="w-full" />
                                      {joinEditMode && (
                                        <button
                                          type="button"
                                          contentEditable={false}
                                          onClick={(e) => {
                                            const tr = (e.currentTarget as HTMLElement).closest("tr");
                                            if (tr) tr.remove();
                                          }}
                                          className="ml-2 text-rose-500 hover:text-rose-700 hover:bg-rose-100 rounded px-1.5 py-0.5 text-xs font-bold print:hidden cursor-pointer select-none"
                                          title="Delete box/row"
                                        >
                                          ✕
                                        </button>
                                      )}
                                    </div>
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
                            <li key={i}>{term}</li>
                          ))}
                        </ul>

                        <p className="mt-3 mb-3 text-sm">
                          <EF field="closingLine" isJoin multiline className="w-full text-sm" />
                        </p>

                      </div>
                    </>
                  )}
                </div>

                <div className="signatory-and-footer mt-auto pt-6 break-inside-avoid page-break-inside-avoid">
                  <div className="mb-4">
                    <div className="text-center w-36">
                      <div className="border-b border-slate-600 w-36 mb-1"></div>
                      <div className="text-xs text-slate-500">Authorized Signatory</div>
                      <div className="text-xs font-semibold">{joinFields.companyName}</div>
                    </div>
                  </div>

                  {(resolvedLetterFooter || resolvedLetterCIN || resolvedLetterEmail || resolvedLetterPhone) && (
                    <div className="footer-address text-center text-xs text-slate-500 font-medium tracking-wide">
                      {resolvedLetterFooter && (
                        <div className="mb-1">{resolvedLetterFooter}</div>
                      )}
                      {(resolvedLetterCIN || resolvedLetterEmail || resolvedLetterPhone) && (
                        <div className="pt-2 border-t border-slate-200 mt-0.5">
                          {[resolvedLetterCIN && `CIN: ${resolvedLetterCIN}`, resolvedLetterEmail && `Email: ${resolvedLetterEmail}`, resolvedLetterPhone && `Ph No. ${resolvedLetterPhone}`].filter(Boolean).join("  ·  ")}
                        </div>
                      )}
                      {!resolvedLetterCIN && !resolvedLetterEmail && !resolvedLetterPhone && resolvedLetterFooter && (
                        <div className="pt-0 border-t border-slate-200" />
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

          </div>{/* end flex slider */}
        </div>{/* end overflow-hidden */}

      </div>
    </Modal>
  );
};
