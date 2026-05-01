import { useState, useEffect } from 'react';
import { Modal, Button, Table, Input } from '../../components/ui';
import { useApiClient } from '../../hooks/useApiClient';
import toast from 'react-hot-toast';

interface LeaveBalanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  employeeId: string | null;
  employeeName: string;
}

export const LeaveBalanceModal = ({ isOpen, onClose, employeeId, employeeName }: LeaveBalanceModalProps) => {
  const api = useApiClient();
  const [balances, setBalances] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState<number>(0);

  useEffect(() => {
    if (isOpen && employeeId) {
      fetchBalances();
    }
  }, [isOpen, employeeId]);

  const fetchBalances = async () => {
    setIsLoading(true);
    try {
      const res = await api.get(`/leaves/balance/employee/${employeeId}`);
      setBalances(res.data.data || []);
    } catch (error) {
      toast.error('Failed to fetch leave balances');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdate = async (balanceId: string) => {
    try {
      await api.patch(`/leaves/balance/${balanceId}`, { totalLeaves: editValue });
      toast.success('Leave limit updated successfully');
      setEditingId(null);
      fetchBalances();
    } catch (error) {
      toast.error('Failed to update leave limit');
    }
  };

  const columns = [
    {
      key: 'leaveType',
      header: 'Leave Type',
      render: (bal: any) => bal.leaveType?.name || '-',
    },
    {
      key: 'used',
      header: 'Used',
      render: (bal: any) => bal.usedLeaves || 0,
    },
    {
      key: 'total',
      header: 'Limit (Total)',
      render: (bal: any) => {
        if (editingId === bal._id) {
          return (
            <div className="flex items-center gap-2">
              <Input
                type="number"
                min="0"
                value={editValue}
                onChange={(e) => setEditValue(Number(e.target.value))}
                className="w-20"
              />
              <Button size="sm" onClick={() => handleUpdate(bal._id)}>Save</Button>
              <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>Cancel</Button>
            </div>
          );
        }
        return (
          <div className="flex items-center gap-2">
            <span>{bal.totalLeaves}</span>
            <Button size="sm" variant="outline" onClick={() => { setEditingId(bal._id); setEditValue(bal.totalLeaves); }}>
              Edit
            </Button>
          </div>
        );
      },
    },
    {
      key: 'remaining',
      header: 'Remaining',
      render: (bal: any) => bal.remainingLeaves || 0,
    },
  ];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Manage Leave Balance: ${employeeName}`} size="lg">
      <div className="space-y-4">
        {balances.length === 0 && !isLoading ? (
          <p className="text-slate-500 text-center py-4">No leave balances found for this employee yet. (They will appear once assigned or upon first request)</p>
        ) : (
          <Table
            data={balances}
            columns={columns}
            isLoading={isLoading}
            emptyMessage="No balances"
          />
        )}
        <div className="flex justify-end pt-4">
          <Button variant="ghost" onClick={onClose}>Close</Button>
        </div>
      </div>
    </Modal>
  );
};
