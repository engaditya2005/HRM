import { useMemo, useState } from "react";
import { Fingerprint, Link2, ShieldAlert, RefreshCw } from "lucide-react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Badge, Button, Card, Input, Modal, Select, Table } from "../../components/ui";
import {
  type BiometricEnrollmentCandidate,
  type BiometricEnrollmentPrompt,
  useBiometricEnrollmentApi,
} from "../../hooks/biometric/useBiometricEnrollmentApi";
import { useAuthStore } from "../../store/authStore";
import { APP_ROUTES } from "../../constants/routes";
import { formatIstDateTime } from "../../utils/timezone";

const statusOptions = [
  { value: "", label: "All Statuses" },
  { value: "NOT_ENROLLED", label: "Not Enrolled" },
  { value: "PENDING", label: "Pending" },
  { value: "ENROLLED", label: "Enrolled" },
  { value: "FAILED", label: "Failed" },
];

const BiometricEnrollment = () => {
  const navigate = useNavigate();
  const { hasRole, hasPermission } = useAuthStore();
  const canManage = hasRole("ADMIN", "BRANCH_ADMIN", "JUNIOR_ADMIN", "HR") &&
    hasPermission("EMPLOYEE_UPDATE");

  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const limit = 10;

  const [mapModal, setMapModal] = useState<{
    open: boolean;
    employeeId: string;
    employeeName: string;
    biometricId: string;
    biometricDeviceSN: string;
    notes: string;
  }>({
    open: false,
    employeeId: "",
    employeeName: "",
    biometricId: "",
    biometricDeviceSN: "",
    notes: "",
  });

  const [resolveModal, setResolveModal] = useState<{
    open: boolean;
    enrollNo: string;
    employeeId: string;
    biometricDeviceSN: string;
    notes: string;
  }>({
    open: false,
    enrollNo: "",
    employeeId: "",
    biometricDeviceSN: "",
    notes: "",
  });

  const {
    candidatesQuery,
    promptsQuery,
    mapEnrollmentMutation,
    resolvePromptMutation,
  } = useBiometricEnrollmentApi({
    page,
    limit,
    status,
    search: appliedSearch,
  });

  const candidates = useMemo<BiometricEnrollmentCandidate[]>(
    () => candidatesQuery.data?.employees ?? [],
    [candidatesQuery.data?.employees]
  );
  const prompts = useMemo<BiometricEnrollmentPrompt[]>(
    () => promptsQuery.data ?? [],
    [promptsQuery.data]
  );
  const total = candidatesQuery.data?.total ?? 0;
  const totalPages = candidatesQuery.data?.totalPages ?? 0;

  const employeeOptions = useMemo(
    () =>
      candidates.map((employee) => ({
        value: employee._id,
        label: `${employee.firstName} ${employee.lastName} (${employee.employeeId})`,
      })),
    [candidates]
  );

  const handleMapSubmit = async () => {
    if (!mapModal.employeeId || !mapModal.biometricId.trim()) {
      toast.error("Employee and Biometric ID are required");
      return;
    }
    try {
      await mapEnrollmentMutation.mutateAsync({
        employeeId: mapModal.employeeId,
        biometricId: mapModal.biometricId.trim(),
        biometricDeviceSN: mapModal.biometricDeviceSN.trim() || undefined,
        notes: mapModal.notes.trim() || undefined,
      });
      toast.success("Biometric mapping saved");
      setMapModal({
        open: false,
        employeeId: "",
        employeeName: "",
        biometricId: "",
        biometricDeviceSN: "",
        notes: "",
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to save mapping";
      toast.error(message);
    }
  };

  const handleResolveSubmit = async () => {
    if (!resolveModal.enrollNo || !resolveModal.employeeId) {
      toast.error("Enroll No and Employee are required");
      return;
    }
    try {
      await resolvePromptMutation.mutateAsync({
        enrollNo: resolveModal.enrollNo,
        employeeId: resolveModal.employeeId,
        biometricDeviceSN: resolveModal.biometricDeviceSN.trim() || undefined,
        notes: resolveModal.notes.trim() || undefined,
      });
      toast.success("Prompt resolved and punches reprocessed");
      setResolveModal({
        open: false,
        enrollNo: "",
        employeeId: "",
        biometricDeviceSN: "",
        notes: "",
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to resolve prompt";
      toast.error(message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Biometric Enrollment
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Register and map employee biometric IDs, and resolve blocked punch prompts.
          </p>
        </div>
        <Button
          variant="outline"
          leftIcon={<RefreshCw className="w-4 h-4" />}
          onClick={() => {
            void candidatesQuery.refetch();
            void promptsQuery.refetch();
          }}
        >
          Refresh
        </Button>
        <Button onClick={() => navigate(APP_ROUTES.BIOMETRIC_DEVICE_MANAGEMENT)}>
          Device Management
        </Button>
      </div>

      <Card>
        <div className="flex flex-col md:flex-row gap-3">
          <Input
            placeholder="Search by employee name, code, email, biometric ID..."
            value={search}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
            onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
              if (e.key === "Enter") {
                setAppliedSearch(search.trim());
                setPage(1);
              }
            }}
          />
          <Select
            options={statusOptions}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          />
          <Button
            onClick={() => {
              setAppliedSearch(search.trim());
              setPage(1);
            }}
          >
            Search
          </Button>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card variant="stat" padding="sm">
          <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">Candidates</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">{total}</p>
        </Card>
        <Card variant="stat" padding="sm">
          <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">Blocked Prompts</p>
          <p className="text-2xl font-bold text-amber-500 mt-1">{prompts.length}</p>
        </Card>
        <Card variant="stat" padding="sm">
          <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">Strict Gate</p>
          <p className="text-2xl font-bold text-emerald-500 mt-1">Active</p>
        </Card>
      </div>

      <Card>
        <div className="flex items-center gap-2 mb-4">
          <Fingerprint className="w-4 h-4 text-primary" />
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">Enrollment Candidates</h2>
        </div>
        <Table
          data={candidates}
          isLoading={candidatesQuery.isLoading || candidatesQuery.isFetching}
          emptyMessage="No enrollment candidates found"
          columns={[
            {
              key: "employee",
              header: "Employee",
              render: (row: BiometricEnrollmentCandidate) => (
                <div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    {row.firstName} {row.lastName}
                  </p>
                  <p className="text-xs text-slate-500">{row.employeeId}</p>
                </div>
              ),
            },
            {
              key: "email",
              header: "Email",
              render: (row: BiometricEnrollmentCandidate) => row.email,
            },
            {
              key: "biometricId",
              header: "Biometric ID",
              render: (row: BiometricEnrollmentCandidate) => row.biometricId || "-",
            },
            {
              key: "status",
              header: "Status",
              render: (row: BiometricEnrollmentCandidate) => {
                const enrollmentStatus =
                  row.biometricEnrollmentStatus || "NOT_ENROLLED";
                return (
                <Badge
                  variant={
                    enrollmentStatus === "ENROLLED"
                      ? "success"
                      : enrollmentStatus === "FAILED"
                      ? "danger"
                      : enrollmentStatus === "PENDING"
                      ? "warning"
                      : "default"
                  }
                  size="sm"
                >
                  {enrollmentStatus}
                </Badge>
                );
              },
            },
            {
              key: "actions",
              header: "Actions",
              render: (row: BiometricEnrollmentCandidate) => (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    leftIcon={<Link2 className="w-3 h-3" />}
                    disabled={!canManage}
                    onClick={() =>
                      setMapModal({
                        open: true,
                        employeeId: row._id,
                        employeeName: `${row.firstName} ${row.lastName}`,
                        biometricId: row.biometricId || "",
                        biometricDeviceSN: row.biometricDeviceSN || "",
                        notes: row.biometricEnrollmentNotes || "",
                      })
                    }
                  >
                    Map
                  </Button>
                </div>
              ),
            },
          ]}
        />

        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4">
            <p className="text-sm text-slate-500">
              Page {page} of {totalPages}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((prev) => prev - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((prev) => prev + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

      <Card>
        <div className="flex items-center gap-2 mb-4">
          <ShieldAlert className="w-4 h-4 text-amber-500" />
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">Blocked Punch Prompts</h2>
        </div>
        <Table
          data={prompts}
          isLoading={promptsQuery.isLoading || promptsQuery.isFetching}
          emptyMessage="No blocked prompts"
          columns={[
            {
              key: "enrollNo",
              header: "Enroll No",
              render: (row: BiometricEnrollmentPrompt) => row.enrollNo,
            },
            {
              key: "blockedCount",
              header: "Blocked Count",
              render: (row: BiometricEnrollmentPrompt) => row.blockedCount,
            },
            {
              key: "lastBlockedAt",
              header: "Last Blocked At",
              render: (row: BiometricEnrollmentPrompt) =>
                formatIstDateTime(row.lastBlockedAt),
            },
            {
              key: "reasons",
              header: "Reasons",
              render: (row: BiometricEnrollmentPrompt) => row.reasons?.join(", ") || "-",
            },
            {
              key: "actions",
              header: "Resolve",
              render: (row: BiometricEnrollmentPrompt) => (
                <Button
                  size="sm"
                  disabled={!canManage}
                  onClick={() =>
                    setResolveModal({
                      open: true,
                      enrollNo: row.enrollNo,
                      employeeId: "",
                      biometricDeviceSN: row.targetDeviceSN || "",
                      notes: "",
                    })
                  }
                >
                  Resolve
                </Button>
              ),
            },
          ]}
        />
      </Card>

      <Modal
        isOpen={mapModal.open}
        onClose={() =>
          setMapModal({
            open: false,
            employeeId: "",
            employeeName: "",
            biometricId: "",
            biometricDeviceSN: "",
            notes: "",
          })
        }
        title="Map Biometric Enrollment"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-500">
            Employee:{" "}
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {mapModal.employeeName}
            </span>
          </p>
          <Input
            label="Biometric ID"
            value={mapModal.biometricId}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setMapModal((prev) => ({ ...prev, biometricId: e.target.value }))
            }
          />
          <Input
            label="Device Serial Number (optional)"
            value={mapModal.biometricDeviceSN}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setMapModal((prev) => ({ ...prev, biometricDeviceSN: e.target.value }))
            }
          />
          <Input
            label="Notes (optional)"
            value={mapModal.notes}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setMapModal((prev) => ({ ...prev, notes: e.target.value }))
            }
          />
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="ghost"
              onClick={() =>
                setMapModal({
                  open: false,
                  employeeId: "",
                  employeeName: "",
                  biometricId: "",
                  biometricDeviceSN: "",
                  notes: "",
                })
              }
            >
              Cancel
            </Button>
            <Button isLoading={mapEnrollmentMutation.isPending} onClick={handleMapSubmit}>
              Save Mapping
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={resolveModal.open}
        onClose={() =>
          setResolveModal({
            open: false,
            enrollNo: "",
            employeeId: "",
            biometricDeviceSN: "",
            notes: "",
          })
        }
        title="Resolve Blocked Prompt"
        size="sm"
      >
        <div className="space-y-4">
          <Input
            label="Enroll No"
            value={resolveModal.enrollNo}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setResolveModal((prev) => ({ ...prev, enrollNo: e.target.value }))
            }
          />
          <Select
            label="Link To Employee"
            options={employeeOptions}
            value={resolveModal.employeeId}
            onChange={(e) =>
              setResolveModal((prev) => ({ ...prev, employeeId: e.target.value }))
            }
          />
          <Input
            label="Device Serial Number (optional)"
            value={resolveModal.biometricDeviceSN}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setResolveModal((prev) => ({
                ...prev,
                biometricDeviceSN: e.target.value,
              }))
            }
          />
          <Input
            label="Notes (optional)"
            value={resolveModal.notes}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setResolveModal((prev) => ({ ...prev, notes: e.target.value }))
            }
          />
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="ghost"
              onClick={() =>
                setResolveModal({
                  open: false,
                  enrollNo: "",
                  employeeId: "",
                  biometricDeviceSN: "",
                  notes: "",
                })
              }
            >
              Cancel
            </Button>
            <Button isLoading={resolvePromptMutation.isPending} onClick={handleResolveSubmit}>
              Resolve + Reprocess
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default BiometricEnrollment;

