import { useState } from "react";
import { Eye, EyeOff, Printer } from "lucide-react";
import { Button, Input, Select, Modal } from "../../components/ui";
import toast from "react-hot-toast";
import { OfferLetterModal } from "./OfferLetterModal";

// ─── Types ─────────────────────────────────────────────────────────────────────
type EmploymentType = "full-time" | "part-time" | "contract" | "intern";

const EMPLOYMENT_TYPES: EmploymentType[] = ["full-time", "part-time", "contract", "intern"];
const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  "full-time": "Full-Time",
  "part-time": "Part-Time",
  contract: "Contract",
  intern: "Intern",
};

const STAFF_PERMISSION_OPTIONS = [
  { value: "ATTENDANCE_VIEW", label: "Attendance View" },
  { value: "ATTENDANCE_MARK", label: "Attendance Mark" },
  { value: "LEAVE_VIEW", label: "Leave View" },
  { value: "LEAVE_APPROVE", label: "Leave Approve" },
  { value: "PAYROLL_VIEW", label: "Payroll View" },
  { value: "REPORTS_VIEW", label: "Reports View" },
] as const;

interface StaffFormState {
  name: string; email: string; phone: string; password: string;
  permissions: string[]; department: string; designation: string;
  joiningDate: string; employmentType: EmploymentType;
  geofenceEnabled: boolean; gender: string; ctc: string;
}

const defaultForm: StaffFormState = {
  name: "", email: "", phone: "", password: "", permissions: [],
  department: "", designation: "", joiningDate: "", employmentType: "full-time",
  geofenceEnabled: true, gender: "", ctc: "",
};

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  onRefresh?: () => void;
  createStaffMutation: { mutateAsync: (payload: any) => Promise<any> };
  departmentOptions: { value: string; label: string }[];
  designationOptions: { value: string; label: string }[];
  companyName?: string;
}

export function CreateStaffStepper({ isOpen, onClose, onSuccess, onRefresh, createStaffMutation, departmentOptions, designationOptions, companyName }: Props) {
  const [staffRole, setStaffRole] = useState<"HR" | "EMPLOYEE">("EMPLOYEE");
  const [form, setForm] = useState<StaffFormState>(defaultForm);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // For Offer Letter
  const [showOfferLetter, setShowOfferLetter] = useState(false);
  const [triggerPrint, setTriggerPrint] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  const reset = () => {
    setForm(defaultForm);
    setStaffRole("EMPLOYEE");
    setIsSubmitting(false);
    setShowOfferLetter(false);
    setTriggerPrint(false);
  };

  const handleClose = () => { reset(); onClose(); };

  const validateForm = () => {
    if (!form.name.trim() || !form.email.trim() || !form.phone.trim() || !form.password) {
      toast.error("Please fill in all required fields (Name, Email, Phone, Password)");
      return false;
    }
    if (staffRole === "EMPLOYEE") {
      if (!form.department) { toast.error("Please select a department"); return false; }
      if (!form.designation) { toast.error("Please select a designation"); return false; }
      if (!form.joiningDate) { toast.error("Please select a joining date"); return false; }
    }
    return true;
  };

  const nameParts = form.name.trim().split(/\s+/);
  const offerLetterEmployee = {
    name: form.name,
    firstName: nameParts[0] || "",
    lastName: nameParts.slice(1).join(" ") || "NA",
    email: form.email,
    phone: form.phone,
    designation: designationOptions.find(d => d.value === form.designation)?.label || "N/A",
    department: departmentOptions.find(d => d.value === form.department)?.label || "N/A",
    joiningDate: form.joiningDate,
    ctc: form.ctc ? Number(form.ctc) : undefined,
    employmentType: form.employmentType,
  };

  // Save Only handler - commented out for now (Save Only button is hidden)
  // const handleCreate = async () => {
  //   if (!validateForm()) return;
  //   setIsSubmitting(true);
  //   try {
  //     const nameParts = form.name.trim().split(/\s+/);
  //     const firstName = nameParts[0];
  //     const rawLast = nameParts.slice(1).join(" ");
  //     const lastName = rawLast.length >= 2 ? rawLast : "NA";
  //     const payload: Record<string, unknown> = {
  //       name: form.name, email: form.email, phone: form.phone,
  //       password: form.password, role: staffRole,
  //     };
  //     if (staffRole === "HR") payload.permissions = form.permissions;
  //     if (staffRole === "EMPLOYEE") {
  //       payload.employee = {
  //         firstName, lastName, email: form.email, phone: form.phone,
  //         department: form.department || undefined, designation: form.designation || undefined,
  //         joiningDate: form.joiningDate || undefined, basicSalary: 0,
  //         employmentType: EMPLOYMENT_TYPE_LABELS[form.employmentType],
  //         geofenceEnabled: form.geofenceEnabled,
  //         gender: form.gender || undefined,
  //         ctc: form.ctc ? Number(form.ctc) : undefined,
  //       };
  //     }
  //     await createStaffMutation.mutateAsync(payload);
  //     toast.success("Staff created successfully!");
  //     reset();
  //     onSuccess();
  //   } catch (err: any) {
  //     toast.error(err?.response?.data?.message || "Failed to create staff");
  //   } finally {
  //     setIsSubmitting(false);
  //   }
  // };

  const handleCreateAndPrint = async () => {
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      const nameParts = form.name.trim().split(/\s+/);
      const firstName = nameParts[0];
      const rawLast = nameParts.slice(1).join(" ");
      const lastName = rawLast.length >= 2 ? rawLast : "NA";

      const payload: Record<string, unknown> = {
        name: form.name, email: form.email, phone: form.phone,
        password: form.password, role: staffRole,
      };
      if (staffRole === "HR") payload.permissions = form.permissions;
      if (staffRole === "EMPLOYEE") {
        payload.employee = {
          firstName, lastName, email: form.email, phone: form.phone,
          department: form.department || undefined, designation: form.designation || undefined,
          joiningDate: form.joiningDate || undefined, basicSalary: 0,
          employmentType: EMPLOYMENT_TYPE_LABELS[form.employmentType],
          geofenceEnabled: form.geofenceEnabled,
          gender: form.gender || undefined,
          ctc: form.ctc ? Number(form.ctc) : undefined,
        };
      }

      await createStaffMutation.mutateAsync(payload);
      toast.success("Staff created successfully!");
      setIsSaved(true);
      if (onRefresh) onRefresh();
      
      // Don't close parent modal, just trigger print
      setTriggerPrint(true);
      setShowOfferLetter(true);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to create staff");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Modal isOpen={isOpen} onClose={handleClose} title="Create Staff" size="xl">
        <div className="space-y-4">

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Input label="Full Name *" value={form.name} onChange={(e: any) => setForm(p => ({ ...p, name: e.target.value }))} />
              <Input label="Email *" type="email" value={form.email} onChange={(e: any) => setForm(p => ({ ...p, email: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Input label="Phone *" value={form.phone} autoComplete="off" onChange={(e: any) => setForm(p => ({ ...p, phone: e.target.value }))} />
              <Input label="Password *" type={showPassword ? "text" : "password"} value={form.password}
                autoComplete="new-password" onChange={(e: any) => setForm(p => ({ ...p, password: e.target.value }))}
                rightIcon={<button type="button" onClick={() => setShowPassword(p => !p)} className="text-slate-500 hover:text-primary transition-colors">{showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>} />
            </div>

            <Select label="Role" options={[{ value: "EMPLOYEE", label: "Employee" }, { value: "HR", label: "HR" }]}
              value={staffRole} onChange={(e: any) => setStaffRole(e.target.value as "HR" | "EMPLOYEE")} />

            {staffRole === "HR" && (
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4">
                <p className="text-sm font-semibold mb-3">Access Permissions</p>
                <div className="grid grid-cols-2 gap-2">
                  {STAFF_PERMISSION_OPTIONS.map(p => (
                    <label key={p.value} className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                      <input type="checkbox" checked={form.permissions.includes(p.value)} className="h-4 w-4 rounded border-slate-300 text-primary"
                        onChange={(e: any) => setForm(prev => ({ ...prev, permissions: e.target.checked ? [...prev.permissions, p.value] : prev.permissions.filter(x => x !== p.value) }))} />
                      {p.label}
                    </label>
                  ))}
                </div>
              </div>
            )}

            {staffRole === "EMPLOYEE" && (
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <Select label="Department *" options={departmentOptions} placeholder="Select department" value={form.department}
                    onChange={(e: any) => setForm(p => ({ ...p, department: e.target.value }))} />
                  <Select label="Designation *" options={designationOptions} placeholder="Select designation" value={form.designation}
                    onChange={(e: any) => setForm(p => ({ ...p, designation: e.target.value }))} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <Input label="Joining Date *" type="date" value={form.joiningDate}
                    onChange={(e: any) => setForm(p => ({ ...p, joiningDate: e.target.value }))} />
                  <Select label="Employment Type" options={EMPLOYMENT_TYPES.map(v => ({ value: v, label: EMPLOYMENT_TYPE_LABELS[v] }))}
                    value={form.employmentType} onChange={(e: any) => setForm(p => ({ ...p, employmentType: e.target.value as EmploymentType }))} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <Select label="Gender" options={[{ value: "Male", label: "Male" }, { value: "Female", label: "Female" }, { value: "Others", label: "Others" }]}
                    placeholder="Select gender" value={form.gender} onChange={(e: any) => setForm(p => ({ ...p, gender: e.target.value }))} />
                  <Input label="CTC (Annual)" type="number" placeholder="e.g. 500000" value={form.ctc}
                    onChange={(e: any) => setForm(p => ({ ...p, ctc: e.target.value }))} />
                </div>
              </div>
            )}

            {/* Offer Letter Action Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs text-slate-400 shrink-0">Offer Letter:</p>
              {/* Print Preview button - commented out for now
              <Button type="button" variant="outline" size="sm" className="flex-1"
                leftIcon={<Printer className="w-3.5 h-3.5" />}
                onClick={() => { setTriggerPrint(true); setShowOfferLetter(true); }}>
                Print Preview
              </Button>
              */}
              <Button type="button" variant="outline" size="sm" className="flex-1 border-emerald-500 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20"
                leftIcon={<Printer className="w-3.5 h-3.5" />}
                onClick={handleCreateAndPrint} disabled={isSubmitting}>
                {isSubmitting ? "Saving..." : "Print & Save"}
              </Button>
              {/* Save Only button - commented out for now
              <Button type="button" size="sm" className="flex-1 bg-primary hover:bg-primary/90"
                onClick={handleCreate} disabled={isSubmitting}>
                {isSubmitting ? "Saving..." : "Save Only"}
              </Button>
              */}
            </div>
          </div>
        </div>
      </Modal>

      {/* Offer Letter Preview Modal */}
      <OfferLetterModal
        isOpen={showOfferLetter}
        onClose={() => { 
          setShowOfferLetter(false); 
          setTriggerPrint(false); 
          if (isSaved) {
            reset();
            onSuccess();
          }
        }}
        employee={offerLetterEmployee as any}
        companyName={companyName}
        autoPrint={triggerPrint}
      />
    </>
  );
}
