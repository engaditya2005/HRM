import { useMemo, useState } from "react";
import { HardDrive, RefreshCw, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { Badge, Button, Card, Input, Modal, Select, Table } from "../../components/ui";
import { type BiometricDevice, useBiometricEnrollmentApi } from "../../hooks/biometric/useBiometricEnrollmentApi";
import { formatIstDateTime } from "../../utils/timezone";

const DeviceManagement = () => {
  const [deviceBranchFilter, setDeviceBranchFilter] = useState("");
  const [showRegisterDeviceModal, setShowRegisterDeviceModal] = useState(false);
  const [deviceToDelete, setDeviceToDelete] = useState<BiometricDevice | null>(null);
  const [deviceForm, setDeviceForm] = useState({
    serialNumber: "",
    deviceName: "",
    location: "",
    branch: "",
    notes: "",
    linkAllEmployees: true,
  });

  const {
    devicesQuery,
    branchesDropdownQuery,
    registerDeviceMutation,
    deleteDeviceMutation,
  } = useBiometricEnrollmentApi(
    { page: 1, limit: 10 },
    deviceBranchFilter || undefined
  );

  const devices = useMemo<BiometricDevice[]>(
    () => devicesQuery.data ?? [],
    [devicesQuery.data]
  );
  const branchOptions = branchesDropdownQuery.data ?? [];

  const handleRegisterDevice = async (): Promise<boolean> => {
    if (!deviceForm.serialNumber.trim()) {
      toast.error("Device serial number is required");
      return false;
    }
    try {
      await registerDeviceMutation.mutateAsync({
        serialNumber: deviceForm.serialNumber.trim(),
        deviceName: deviceForm.deviceName.trim() || undefined,
        location: deviceForm.location.trim() || undefined,
        branch: deviceForm.branch || undefined,
        notes: deviceForm.notes.trim() || undefined,
        linkAllEmployees: deviceForm.linkAllEmployees,
      });
      toast.success("Device registered and linked successfully");
      setDeviceForm({ serialNumber: "", deviceName: "", location: "", branch: "", notes: "", linkAllEmployees: true });
      return true;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to register device";
      toast.error(message);
      return false;
    }
  };

  const handleDeleteDevice = async () => {
    if (!deviceToDelete) return;
    try {
      await deleteDeviceMutation.mutateAsync(deviceToDelete._id);
      toast.success(`Device "${deviceToDelete.serialNumber}" deleted successfully`);
      setDeviceToDelete(null);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to delete device";
      toast.error(message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Device Management</h1>
          <p className="text-sm text-slate-500 mt-1">Manage branch/tenant biometric devices and register new ones.</p>
        </div>
        <div className="flex justify-end gap-2 w-full md:w-auto">
          <Button variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void devicesQuery.refetch()}>
            Refresh
          </Button>
          <Button leftIcon={<HardDrive className="w-4 h-4" />} onClick={() => setShowRegisterDeviceModal(true)}>
            Register Device
          </Button>
        </div>
      </div>

      <Card>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-primary" />
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">Registered Devices</h2>
          </div>
          <div className="w-full md:w-72 md:ml-auto">
            <Select
              options={branchOptions}
              placeholder="Filter by branch"
              value={deviceBranchFilter}
              onChange={(e) => setDeviceBranchFilter(e.target.value)}
            />
          </div>
        </div>

        <Table
          data={devices}
          isLoading={devicesQuery.isLoading || devicesQuery.isFetching}
          emptyMessage="No registered devices"
          columns={[
            {
              key: "serialNumber",
              header: "Serial Number",
              render: (row: BiometricDevice) => row.serialNumber,
            },
            {
              key: "deviceName",
              header: "Device Name",
              render: (row: BiometricDevice) => row.deviceName || "-",
            },
            {
              key: "branch",
              header: "Scope",
              render: (row: BiometricDevice) =>
                typeof row.branch === "object" && row.branch ? row.branch.name : "Tenant Level",
            },
            {
              key: "status",
              header: "Status",
              render: (row: BiometricDevice) => (
                <Badge variant={row.isActive ? "success" : "default"} size="sm">
                  {row.isActive ? "Active" : "Inactive"}
                </Badge>
              ),
            },
            {
              key: "linkedUsers",
              header: "Users Linked",
              render: (row: BiometricDevice) => (
                <div className="flex items-center gap-2">
                  <Badge variant={row.isUsersLinked ? "success" : "warning"} size="sm">
                    {row.isUsersLinked ? "Linked" : "Not Linked"}
                  </Badge>
                  <span className="text-xs text-slate-500">{row.linkedEmployeesCount ?? 0}</span>
                </div>
              ),
            },
            {
              key: "lastSeenAt",
              header: "Last Seen",
              render: (row: BiometricDevice) => formatIstDateTime(row.lastSeenAt),
            },
            {
              key: "actions",
              header: "Actions",
              render: (row: BiometricDevice) => (
                <Button
                  variant="danger"
                  size="sm"
                  leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                  onClick={() => setDeviceToDelete(row)}
                >
                  Delete
                </Button>
              ),
            },
          ]}
        />
      </Card>

      {/* Register Device Modal */}
      <Modal
        isOpen={showRegisterDeviceModal}
        onClose={() => setShowRegisterDeviceModal(false)}
        title="Register Device"
        size="md"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Input
            label="Serial Number *"
            value={deviceForm.serialNumber}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setDeviceForm((prev) => ({ ...prev, serialNumber: e.target.value }))
            }
          />
          <Input
            label="Device Name"
            value={deviceForm.deviceName}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setDeviceForm((prev) => ({ ...prev, deviceName: e.target.value }))
            }
          />
          <Input
            label="Location"
            value={deviceForm.location}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setDeviceForm((prev) => ({ ...prev, location: e.target.value }))
            }
          />
          <Select
            label="Branch (optional)"
            options={branchOptions}
            placeholder="Tenant-level device (no branch)"
            value={deviceForm.branch}
            onChange={(e) => setDeviceForm((prev) => ({ ...prev, branch: e.target.value }))}
          />
          <Input
            label="Notes"
            value={deviceForm.notes}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setDeviceForm((prev) => ({ ...prev, notes: e.target.value }))
            }
          />
          <div className="flex items-center gap-2 pt-6">
            <input
              id="linkAllEmployeesDevicePage"
              type="checkbox"
              checked={deviceForm.linkAllEmployees}
              onChange={(e) => setDeviceForm((prev) => ({ ...prev, linkAllEmployees: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
            />
            <label htmlFor="linkAllEmployeesDevicePage" className="text-sm text-slate-700 dark:text-slate-300">
              Link this device to all employees in selected scope
            </label>
          </div>
        </div>
        <div className="flex justify-end mt-4 gap-2">
          <Button variant="ghost" onClick={() => setShowRegisterDeviceModal(false)}>Cancel</Button>
          <Button
            isLoading={registerDeviceMutation.isPending}
            onClick={async () => {
              const success = await handleRegisterDevice();
              if (success) setShowRegisterDeviceModal(false);
            }}
          >
            Register Device
          </Button>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deviceToDelete}
        onClose={() => setDeviceToDelete(null)}
        title="Delete Device"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Are you sure you want to permanently delete device{" "}
            <span className="font-bold text-slate-900 dark:text-slate-100">
              {deviceToDelete?.serialNumber}
            </span>
            {deviceToDelete?.deviceName ? ` (${deviceToDelete.deviceName})` : ""}?
          </p>
          <p className="text-xs text-red-600 font-medium">
            ⚠️ This action cannot be undone. The device will be permanently removed from the database.
          </p>
        </div>
        <div className="flex justify-end mt-6 gap-2">
          <Button variant="ghost" onClick={() => setDeviceToDelete(null)}>Cancel</Button>
          <Button
            variant="danger"
            isLoading={deleteDeviceMutation.isPending}
            leftIcon={<Trash2 className="w-4 h-4" />}
            onClick={handleDeleteDevice}
          >
            Delete Device
          </Button>
        </div>
      </Modal>
    </div>
  );
};

export default DeviceManagement;
