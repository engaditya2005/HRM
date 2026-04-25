// import { useState, useEffect } from 'react';
// import {
//     Clock,
//     Plus,
//     Edit2,
//     Trash2,
//     Moon,
//     CheckCircle,
//     XCircle,
//     Coffee,
//     Star,
// } from 'lucide-react';
// import toast from 'react-hot-toast';
// import { useForm } from 'react-hook-form';
// import { zodResolver } from '@hookform/resolvers/zod';
// import { z } from 'zod';
// import { Button, Card, Badge, Table, Modal, Input } from '../../components/ui';
// import type { Shift } from '../../types';
// import api from '../../lib/api';
// import { useAuthStore } from '../../store/authStore';

// const shiftSchema = z.object({
//     name: z.string().min(2, 'Name is required'),
//     code: z.string().min(2, 'Code is required'),
//     description: z.string().optional(),
//     startTime: z.string().min(1, 'Start time is required'),
//     endTime: z.string().min(1, 'End time is required'),
//     gracePeriodMinutes: z.number().min(0).max(180),
//     breakDurationMinutes: z.number().min(0).max(480),
//     isNightShift: z.boolean().optional(),
//     isDefault: z.boolean().optional(),
// });

// type ShiftForm = z.infer<typeof shiftSchema>;

// const ShiftList = () => {
//     const { hasRole } = useAuthStore();
//     const [shifts, setShifts] = useState<Shift[]>([]);
//     const [isLoading, setIsLoading] = useState(true);
//     const [modalOpen, setModalOpen] = useState(false);
//     const [editShift, setEditShift] = useState<Shift | null>(null);
//     const [deleteModal, setDeleteModal] = useState<{ open: boolean; shift: Shift | null }>({
//         open: false,
//         shift: null,
//     });
//     const {
//         register,
//         handleSubmit,
//         formState: { errors },
//         reset,
//     } = useForm<ShiftForm>({
//         resolver: zodResolver(shiftSchema),
//         defaultValues: {
//             gracePeriodMinutes: 10,
//             breakDurationMinutes: 60,
//             isNightShift: false,
//             isDefault: false,
//         },
//     });

//     const fetchShifts = async () => {
//         setIsLoading(true);
//         try {
//             const res = await api.get('/shifts');
//             const data = res.data.data;
//             if (data && Array.isArray(data.shifts)) setShifts(data.shifts);
//             else if (Array.isArray(data)) setShifts(data);
//             else setShifts([]);
//         } catch {
//             toast.error('Failed to fetch shifts');
//         } finally {
//             setIsLoading(false);
//         }
//     };

//     useEffect(() => { fetchShifts(); }, []);

//     const openCreate = () => {
//         setEditShift(null);
//         reset({
//             gracePeriodMinutes: 10,
//             breakDurationMinutes: 60,
//             isNightShift: false,
//             isDefault: false,
//         });
//         setModalOpen(true);
//     };

//     const openEdit = (shift: Shift) => {
//         setEditShift(shift);
//         reset({
//             name: shift.name,
//             code: shift.code,
//             description: shift.description || '',
//             startTime: shift.startTime,
//             endTime: shift.endTime,
//             gracePeriodMinutes: shift.gracePeriodMinutes,
//             breakDurationMinutes: shift.breakDurationMinutes,
//             isNightShift: shift.isNightShift,
//             isDefault: shift.isDefault,
//         });
//         setModalOpen(true);
//     };

//     const onSubmit = async (data: ShiftForm) => {
//         try {
//             const payload = { ...data };
//             if (editShift) {
//                 await api.put(`/shifts/${editShift._id}`, payload);
//                 toast.success('Shift updated successfully!');
//             } else {
//                 await api.post('/shifts', payload);
//                 toast.success('Shift created successfully!');
//             }
//             setModalOpen(false);
//             reset();
//             fetchShifts();
//         } catch (err: unknown) {
//             const e = err as { response?: { data?: { message?: string } } };
//             toast.error(e.response?.data?.message || 'Failed to save shift');
//         }
//     };

//     const handleDelete = async () => {
//         if (!deleteModal.shift) return;
//         try {
//             await api.delete(`/shifts/${deleteModal.shift._id}`);
//             toast.success('Shift deleted successfully!');
//             setDeleteModal({ open: false, shift: null });
//             fetchShifts();
//         } catch (err: unknown) {
//             const e = err as { response?: { data?: { message?: string } } };
//             toast.error(e.response?.data?.message || 'Failed to delete shift');
//         }
//     };

//     const toggleStatus = async (shift: Shift) => {
//         try {
//             await api.patch(`/shifts/${shift._id}/status`, { isActive: !shift.isActive });
//             toast.success(`Shift ${!shift.isActive ? 'activated' : 'deactivated'}!`);
//             fetchShifts();
//         } catch {
//             toast.error('Failed to update status');
//         }
//     };

//     const formatTime = (t: string) => {
//         const [h, m] = t.split(':');
//         const hour = parseInt(h);
//         const ampm = hour >= 12 ? 'PM' : 'AM';
//         const display = hour % 12 || 12;
//         return `${display}:${m} ${ampm}`;
//     };

//     const columns = [
//         {
//             key: 'name',
//             header: 'Shift',
//             render: (s: Shift) => (
//                 <div className="flex items-center gap-3">
//                     <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${s.isNightShift ? 'bg-indigo-500/20' : 'bg-amber-500/20'}`}>
//                         {s.isNightShift ? <Moon className="w-5 h-5 text-indigo-500" /> : <Clock className="w-5 h-5 text-amber-500" />}
//                     </div>
//                     <div>
//                         <p className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
//                             {s.name}
//                             {s.isDefault && <Star className="w-3.5 h-3.5 text-yellow-500 fill-yellow-500" />}
//                         </p>
//                         <p className="text-xs text-slate-500 font-mono">{s.code}</p>
//                     </div>
//                 </div>
//             ),
//         },
//         {
//             key: 'timing',
//             header: 'Timing',
//             render: (s: Shift) => (
//                 <div>
//                     <p className="font-semibold text-slate-900 dark:text-slate-100">
//                         {formatTime(s.startTime)} → {formatTime(s.endTime)}
//                     </p>
//                     <p className="text-xs text-slate-500">Grace: {s.gracePeriodMinutes} min</p>
//                 </div>
//             ),
//         },
//         {
//             key: 'break',
//             header: 'Break',
//             render: (s: Shift) => (
//                 <div className="flex items-center gap-2">
//                     <Coffee className="w-4 h-4 text-slate-400" />
//                     <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{s.breakDurationMinutes} min</span>
//                 </div>
//             ),
//         },
//         {
//             key: 'type',
//             header: 'Type',
//             render: (s: Shift) => (
//                 <Badge variant={s.isNightShift ? 'info' : 'warning'} size="sm">
//                     {s.isNightShift ? 'Night' : 'Day'}
//                 </Badge>
//             ),
//         },
//         {
//             key: 'status',
//             header: 'Status',
//             render: (s: Shift) => (
//                 <button onClick={() => toggleStatus(s)}>
//                     <Badge variant={s.isActive ? 'success' : 'danger'} size="sm">
//                         {s.isActive ? 'Active' : 'Inactive'}
//                     </Badge>
//                 </button>
//             ),
//         },
//         {
//             key: 'actions',
//             header: 'Actions',
//             render: (s: Shift) =>
//                 hasRole('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN', 'HR') ? (
//                     <div className="flex items-center gap-2">
//                         <button
//                             onClick={() => openEdit(s)}
//                             className="p-2 rounded-lg hover:bg-primary/20 text-primary transition-colors"
//                             title="Edit"
//                         >
//                             <Edit2 className="w-4 h-4" />
//                         </button>
//                         <button
//                             onClick={() => setDeleteModal({ open: true, shift: s })}
//                             className="p-2 rounded-lg hover:bg-danger/20 text-danger transition-colors"
//                             title="Delete"
//                         >
//                             <Trash2 className="w-4 h-4" />
//                         </button>
//                     </div>
//                 ) : null,
//         },
//     ];

//     return (
//         <div className="space-y-6">
//             {/* Header */}
//             <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
//                 <div className="animate-fadeIn">
//                     <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Shift Management</h1>
//                     <p className="text-slate-500 mt-1 text-sm">Manage work schedules and timings</p>
//                 </div>
//                 {hasRole('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN', 'HR') && (
//                     <Button onClick={openCreate} leftIcon={<Plus className="w-4 h-4" />}>
//                         Create Shift
//                     </Button>
//                 )}
//             </div>

//             {/* Stats cards */}
//             <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
//                 {[
//                     { label: 'Total Shifts', value: shifts.length, color: 'bg-primary/20', icon: <Clock className="w-5 h-5 text-primary" /> },
//                     { label: 'Active', value: shifts.filter((s) => s.isActive).length, color: 'bg-green-500/20', icon: <CheckCircle className="w-5 h-5 text-green-500" /> },
//                     { label: 'Night Shifts', value: shifts.filter((s) => s.isNightShift).length, color: 'bg-indigo-500/20', icon: <Moon className="w-5 h-5 text-indigo-500" /> },
//                     { label: 'Inactive', value: shifts.filter((s) => !s.isActive).length, color: 'bg-danger/20', icon: <XCircle className="w-5 h-5 text-danger" /> },
//                 ].map((stat, i) => (
//                     <Card key={i} variant="stat" padding="sm" className="animate-fadeIn" style={{ animationDelay: `${i * 50}ms` }}>
//                         <div className="flex items-center gap-3">
//                             <div className={`w-10 h-10 rounded-lg ${stat.color} flex items-center justify-center`}>
//                                 {stat.icon}
//                             </div>
//                             <div>
//                                 <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{stat.value}</p>
//                                 <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">{stat.label}</p>
//                             </div>
//                         </div>
//                     </Card>
//                 ))}
//             </div>

//             {/* Shifts Table */}
//             <Card className="animate-fadeIn" style={{ animationDelay: '200ms' }}>
//                 <Table data={shifts} columns={columns} isLoading={isLoading} emptyMessage="No shifts found. Create your first shift!" />
//             </Card>

//             {/* Create / Edit Modal */}
//             <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editShift ? 'Edit Shift' : 'Create Shift'} size="lg">
//                 <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
//                     <div className="grid grid-cols-2 gap-4">
//                         <Input label="Shift Name" placeholder="e.g. Morning Shift" error={errors.name?.message} {...register('name')} />
//                         <Input label="Shift Code" placeholder="e.g. MS-01" error={errors.code?.message} {...register('code')} />
//                     </div>
//                     <div className="grid grid-cols-2 gap-4">
//                         <Input label="Start Time" type="time" error={errors.startTime?.message} {...register('startTime')} />
//                         <Input label="End Time" type="time" error={errors.endTime?.message} {...register('endTime')} />
//                     </div>
//                     <div className="grid grid-cols-2 gap-4">
//                         <Input label="Grace Period (minutes)" type="number" error={errors.gracePeriodMinutes?.message} {...register('gracePeriodMinutes', { valueAsNumber: true })} />
//                         <Input label="Break Duration (minutes)" type="number" error={errors.breakDurationMinutes?.message} {...register('breakDurationMinutes', { valueAsNumber: true })} />
//                     </div>



//                     <div className="flex items-center justify-end gap-3 pt-2">
//                         <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
//                         <Button type="submit">{editShift ? 'Update Shift' : 'Create Shift'}</Button>
//                     </div>
//                 </form>
//             </Modal>

//             {/* Delete Confirmation Modal */}
//             <Modal isOpen={deleteModal.open} onClose={() => setDeleteModal({ open: false, shift: null })} title="Delete Shift" size="sm">
//                 <div className="space-y-4">
//                     <p className="text-slate-500">
//                         Are you sure you want to delete <span className="font-bold text-slate-900 dark:text-slate-100">{deleteModal.shift?.name}</span>? This action cannot be undone.
//                     </p>
//                     <div className="flex items-center justify-end gap-3">
//                         <Button variant="ghost" onClick={() => setDeleteModal({ open: false, shift: null })}>Cancel</Button>
//                         <Button variant="danger" onClick={handleDelete}>Delete</Button>
//                     </div>
//                 </div>
//             </Modal>
//         </div>
//     );
// };

// export default ShiftList;
import { useState, useEffect } from 'react';
import {
    Clock,
    Plus,
    Edit2,
    Trash2,
    Moon,
    CheckCircle,
    XCircle,
    Coffee,
    Star,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, Card, Badge, Table, Modal, Input } from '../../components/ui';
import type { Shift } from '../../types';
import { useApiClient } from '../../hooks/useApiClient';
import { useAuthStore } from '../../store/authStore';

const shiftSchema = z.object({
    name: z.string().min(2, 'Name is required'),
    code: z.string().min(2, 'Code is required'),
    description: z.string().optional(),
    startTime: z.string().optional(),
    endTime: z.string().optional(),
    gracePeriodMinutes: z.number().min(0).max(180),
    breakDurationMinutes: z.number().min(0).max(480),
    earlyCheckInAllowed: z.number().min(0).max(480).optional(),
    lateCheckOutAllowed: z.number().min(0).max(480).optional(),
    isNightShift: z.boolean().optional(),
    isDefault: z.boolean().optional(),
    type: z.enum(['Regular', 'Break']).optional(),
    slots: z.array(z.object({
        startTime: z.string(),
        endTime: z.string()
    })).optional(),
});

type ShiftForm = z.infer<typeof shiftSchema>;
type ShiftPayload = ShiftForm & {
    type: 'Regular' | 'Break';
    slots?: Array<{ startTime: string; endTime: string }>;
    startTime?: string;
    endTime?: string;
};

const ShiftList = () => {
    const api = useApiClient();
    const { hasRole } = useAuthStore();
    const [shifts, setShifts] = useState<Shift[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [modalOpen, setModalOpen] = useState(false);
    const [editShift, setEditShift] = useState<Shift | null>(null);
    const [deleteModal, setDeleteModal] = useState<{ open: boolean; shift: Shift | null }>({
        open: false,
        shift: null,
    });
    const [selectedTab, setSelectedTab] = useState<'Regular' | 'Break'>('Regular');
    const [slots, setSlots] = useState<{ startTime: string; endTime: string }[]>([
        { startTime: '', endTime: '' },
        { startTime: '', endTime: '' },
    ]);
    const {
        register,
        handleSubmit,
        formState: { errors },
        reset,
    } = useForm<ShiftForm>({
        resolver: zodResolver(shiftSchema),
        defaultValues: {
            gracePeriodMinutes: 10,
            breakDurationMinutes: 60,
            earlyCheckInAllowed: 0,
            lateCheckOutAllowed: 0,
            isNightShift: false,
            isDefault: false,
        },
    });

    const fetchShifts = async () => {
        setIsLoading(true);
        try {
            const res = await api.get('/shifts');
            const data = res.data.data;
            if (data && Array.isArray(data.shifts)) setShifts(data.shifts);
            else if (Array.isArray(data)) setShifts(data);
            else setShifts([]);
        } catch {
            toast.error('Failed to fetch shifts');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => { fetchShifts(); }, []);

    const openCreate = () => {
        setEditShift(null);
        reset({
            gracePeriodMinutes: 10,
            breakDurationMinutes: 60,
            earlyCheckInAllowed: 0,
            lateCheckOutAllowed: 0,
            isNightShift: false,
            isDefault: false,
        });
        setModalOpen(true);
    };

    const openEdit = (shift: Shift) => {
        setEditShift(shift);
        const shiftType = shift.type || 'Regular';
        setSelectedTab(shiftType);
        if (shiftType === 'Break' && shift.slots) {
            setSlots(shift.slots);
        } else {
            setSlots([
                { startTime: '', endTime: '' },
                { startTime: '', endTime: '' },
            ]);
        }
        reset({
            name: shift.name,
            code: shift.code,
            description: shift.description || '',
            startTime: shift.startTime,
            endTime: shift.endTime,
            gracePeriodMinutes: shift.gracePeriodMinutes,
            breakDurationMinutes: shift.breakDurationMinutes,
            earlyCheckInAllowed: shift.earlyCheckInAllowed || 0,
            lateCheckOutAllowed: shift.lateCheckOutAllowed || 0,
            isNightShift: shift.isNightShift,
            isDefault: shift.isDefault,
            type: shiftType,
        });
        setModalOpen(true);
    };

    const calculateTotalHours = (currentSlots: { startTime: string; endTime: string }[]) => {
        let totalMinutes = 0;
        currentSlots.forEach(slot => {
            if (slot.startTime && slot.endTime) {
                const [startH, startM] = slot.startTime.split(':').map(Number);
                const [endH, endM] = slot.endTime.split(':').map(Number);
                let diff = (endH * 60 + endM) - (startH * 60 + startM);
                if (diff < 0) diff += 24 * 60; // Over midnight
                totalMinutes += diff;
            }
        });
        return (totalMinutes / 60).toFixed(2);
    };

    const onSubmit = async (data: ShiftForm) => {
        try {
            const payload: ShiftPayload = { ...data, type: selectedTab };

            if (selectedTab === 'Regular') {
                if (!data.startTime || !data.endTime) {
                    toast.error('Start time and End time are required');
                    return;
                }
            }

            if (selectedTab === 'Break') {
                const validSlots = slots.filter(s => s.startTime && s.endTime);
                if (validSlots.length < 2) {
                    toast.error('Break shift must have at least 2 slots');
                    return;
                }
                payload.slots = validSlots;
                // For overview compatibility, use first start and last end
                payload.startTime = validSlots[0].startTime;
                payload.endTime = validSlots[validSlots.length - 1].endTime;

                const totalHours = calculateTotalHours(validSlots);
                const confirm = window.confirm(`Total shift time is ${totalHours} hours. Press OK to proceed.`);
                if (!confirm) return;
            }

            if (editShift) {
                await api.put(`/shifts/${editShift._id}`, payload);
                toast.success('Shift updated successfully!');
            } else {
                await api.post('/shifts', payload);
                toast.success('Shift created successfully!');
            }
            setModalOpen(false);
            reset();
            fetchShifts();
        } catch (err: unknown) {
            const e = err as { response?: { data?: { message?: string } } };
            toast.error(e.response?.data?.message || 'Failed to save shift');
        }
    };

    const handleDelete = async () => {
        if (!deleteModal.shift) return;
        try {
            await api.delete(`/shifts/${deleteModal.shift._id}`);
            toast.success('Shift deleted successfully!');
            setDeleteModal({ open: false, shift: null });
            fetchShifts();
        } catch (err: unknown) {
            const e = err as { response?: { data?: { message?: string } } };
            toast.error(e.response?.data?.message || 'Failed to delete shift');
        }
    };

    const toggleStatus = async (shift: Shift) => {
        try {
            await api.patch(`/shifts/${shift._id}/status`, { isActive: !shift.isActive });
            toast.success(`Shift ${!shift.isActive ? 'activated' : 'deactivated'}!`);
            fetchShifts();
        } catch {
            toast.error('Failed to update status');
        }
    };

    const formatTime = (t: string) => {
        const [h, m] = t.split(':');
        const hour = parseInt(h);
        const ampm = hour >= 12 ? 'PM' : 'AM';
        const display = hour % 12 || 12;
        return `${display}:${m} ${ampm}`;
    };

    const columns = [
        {
            key: 'name',
            header: 'Shift',
            render: (s: Shift) => (
                <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${s.isNightShift ? 'bg-indigo-500/20' : 'bg-amber-500/20'}`}>
                        {s.isNightShift ? <Moon className="w-5 h-5 text-indigo-500" /> : <Clock className="w-5 h-5 text-amber-500" />}
                    </div>
                    <div>
                        <p className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                            {s.name}
                            {s.isDefault && <Star className="w-3.5 h-3.5 text-yellow-500 fill-yellow-500" />}
                        </p>
                        <p className="text-xs text-slate-500 font-mono">{s.code}</p>
                    </div>
                </div>
            ),
        },
        {
            key: 'timing',
            header: 'Timing',
            render: (s: Shift) => (
                <div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {formatTime(s.startTime)} → {formatTime(s.endTime)}
                    </p>
                    <p className="text-xs text-slate-500">Grace: {s.gracePeriodMinutes} min</p>
                </div>
            ),
        },
        {
            key: 'break',
            header: 'Break',
            render: (s: Shift) => (
                <div className="flex items-center gap-2">
                    <Coffee className="w-4 h-4 text-slate-400" />
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                        {s.type === 'Break' ? '-' : `${s.breakDurationMinutes} min`}
                    </span>
                </div>
            ),
        },
        {
            key: 'type',
            header: 'Type',
            render: (s: Shift) => (
                <div className="flex flex-col gap-1">
                    <Badge variant={s.isNightShift ? 'info' : 'warning'} size="sm">
                        {s.isNightShift ? 'Night' : 'Day'}
                    </Badge>
                    {s.type === 'Break' && (
                        <Badge variant="primary" size="sm" className="bg-purple-500/20 text-purple-600 border-purple-200">
                            Break Shift
                        </Badge>
                    )}
                </div>
            ),
        },
        {
            key: 'status',
            header: 'Status',
            render: (s: Shift) => (
                <button onClick={() => toggleStatus(s)}>
                    <Badge variant={s.isActive ? 'success' : 'danger'} size="sm">
                        {s.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                </button>
            ),
        },
        {
            key: 'actions',
            header: 'Actions',
            render: (s: Shift) =>
                hasRole('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN', 'HR') ? (
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => openEdit(s)}
                            className="p-2 rounded-lg hover:bg-primary/20 text-primary transition-colors"
                            title="Edit"
                        >
                            <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                            onClick={() => setDeleteModal({ open: true, shift: s })}
                            className="p-2 rounded-lg hover:bg-danger/20 text-danger transition-colors"
                            title="Delete"
                        >
                            <Trash2 className="w-4 h-4" />
                        </button>
                    </div>
                ) : null,
        },
    ];

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="animate-fadeIn">
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Shift Management</h1>
                    <p className="text-slate-500 mt-1 text-sm">Manage work schedules and timings</p>
                </div>
                {hasRole('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN', 'HR') && (
                    <Button onClick={openCreate} leftIcon={<Plus className="w-4 h-4" />}>
                        Create Shift
                    </Button>
                )}
            </div>

            {/* Stats cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                    { label: 'Total Shifts', value: shifts.length, color: 'bg-primary/20', icon: <Clock className="w-5 h-5 text-primary" /> },
                    { label: 'Active', value: shifts.filter((s) => s.isActive).length, color: 'bg-green-500/20', icon: <CheckCircle className="w-5 h-5 text-green-500" /> },
                    { label: 'Night Shifts', value: shifts.filter((s) => s.isNightShift).length, color: 'bg-indigo-500/20', icon: <Moon className="w-5 h-5 text-indigo-500" /> },
                    { label: 'Inactive', value: shifts.filter((s) => !s.isActive).length, color: 'bg-danger/20', icon: <XCircle className="w-5 h-5 text-danger" /> },
                ].map((stat, i) => (
                    <Card key={i} variant="stat" padding="sm" className="animate-fadeIn" style={{ animationDelay: `${i * 50}ms` }}>
                        <div className="flex items-center gap-3">
                            <div className={`w-10 h-10 rounded-lg ${stat.color} flex items-center justify-center`}>
                                {stat.icon}
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{stat.value}</p>
                                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">{stat.label}</p>
                            </div>
                        </div>
                    </Card>
                ))}
            </div>

            {/* Shifts Table */}
            <Card className="animate-fadeIn" style={{ animationDelay: '200ms' }}>
                <Table data={shifts} columns={columns} isLoading={isLoading} emptyMessage="No shifts found. Create your first shift!" />
            </Card>

            {/* Create / Edit Modal */}
            <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editShift ? 'Edit Shift' : 'Create Shift'} size="lg">
                <div className="flex gap-4 mb-6 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-fit">
                    <button
                        type="button"
                        onClick={() => setSelectedTab('Regular')}
                        className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${selectedTab === 'Regular'
                            ? 'bg-white dark:bg-slate-700 text-teal-600 shadow-sm'
                            : 'text-slate-500 hover:text-slate-700'
                            }`}
                    >
                        Create Shift
                    </button>
                    <button
                        type="button"
                        onClick={() => setSelectedTab('Break')}
                        className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${selectedTab === 'Break'
                            ? 'bg-white dark:bg-slate-700 text-teal-600 shadow-sm'
                            : 'text-slate-500 hover:text-slate-700'
                            }`}
                    >
                        Break Shift
                    </button>
                </div>

                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <Input label="Shift Name" placeholder="e.g. Morning Shift" error={errors.name?.message} {...register('name')} />
                        <Input label="Shift Code" placeholder="e.g. MS-01" error={errors.code?.message} {...register('code')} />
                    </div>

                    {selectedTab === 'Regular' ? (
                        <div className="grid grid-cols-2 gap-4 animate-fadeIn">
                            <Input label="Start Time" type="time" error={errors.startTime?.message} {...register('startTime')} />
                            <Input label="End Time" type="time" error={errors.endTime?.message} {...register('endTime')} />
                        </div>
                    ) : (
                        <div className="space-y-4 p-4 bg-slate-50 dark:bg-slate-900/40 rounded-2xl border border-slate-100 dark:border-slate-800 animate-fadeIn">
                            <div className="flex items-center justify-between mb-2">
                                <p className="text-sm font-bold text-slate-700 dark:text-slate-300">Shift Slots</p>
                                {slots.length < 3 && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setSlots([...slots, { startTime: '', endTime: '' }])}
                                        leftIcon={<Plus className="w-4 h-4" />}
                                    >
                                        Add Slot
                                    </Button>
                                )}
                            </div>
                            <div className="grid grid-cols-1 gap-4">
                                {slots.map((slot, index) => (
                                    <div key={index} className="flex items-end gap-3 p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700 group">
                                        <div className="flex-1">
                                            <p className="text-[10px] font-bold text-slate-400 uppercase mb-1 ml-1">Slot {index + 1} Start</p>
                                            <input
                                                type="time"
                                                value={slot.startTime}
                                                onChange={(e) => {
                                                    const newSlots = [...slots];
                                                    newSlots[index].startTime = e.target.value;
                                                    setSlots(newSlots);
                                                }}
                                                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm focus:ring-1 focus:ring-teal-500/50 outline-none"
                                            />
                                        </div>
                                        <div className="flex-1">
                                            <p className="text-[10px] font-bold text-slate-400 uppercase mb-1 ml-1">Slot {index + 1} End</p>
                                            <input
                                                type="time"
                                                value={slot.endTime}
                                                onChange={(e) => {
                                                    const newSlots = [...slots];
                                                    newSlots[index].endTime = e.target.value;
                                                    setSlots(newSlots);
                                                }}
                                                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm focus:ring-1 focus:ring-teal-500/50 outline-none"
                                            />
                                        </div>
                                        {slots.length > 2 && (
                                            <button
                                                type="button"
                                                onClick={() => setSlots(slots.filter((_, i) => i !== index))}
                                                className="mb-1.5 p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-colors"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-4">
                        <Input label="Grace Period (minutes)" type="number" error={errors.gracePeriodMinutes?.message} {...register('gracePeriodMinutes', { valueAsNumber: true })} />
                        {selectedTab === 'Regular' && (
                            <Input label="Break Duration (minutes)" type="number" error={errors.breakDurationMinutes?.message} {...register('breakDurationMinutes', { valueAsNumber: true })} />
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <Input label="Early Check-in (mins)" type="number" error={errors.earlyCheckInAllowed?.message} {...register('earlyCheckInAllowed', { valueAsNumber: true })} />
                        <Input label="Late Check-out (mins)" type="number" error={errors.lateCheckOutAllowed?.message} {...register('lateCheckOutAllowed', { valueAsNumber: true })} />
                    </div>

                    <div className="flex flex-wrap gap-6 p-3 bg-slate-50 dark:bg-slate-900/50 rounded-lg">
                        <label className="flex items-center gap-2 cursor-pointer">
                            {/* <input type="checkbox" className="form-checkbox h-4 w-4 text-primary rounded" {...register('isNightShift')} /> */}
                            {/* <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Night Shift</span> */}
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                            {/* <input type="checkbox" className="form-checkbox h-4 w-4 text-primary rounded" {...register('isDefault')} /> */}
                            {/* <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Default Shift</span> */}
                        </label>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-2">
                        <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
                        <Button type="submit">{editShift ? 'Update Shift' : (selectedTab === 'Break' ? 'Create Break Shift' : 'Create Shift')}</Button>
                    </div>
                </form>
            </Modal>

            {/* Delete Confirmation Modal */}
            <Modal isOpen={deleteModal.open} onClose={() => setDeleteModal({ open: false, shift: null })} title="Delete Shift" size="sm">
                <div className="space-y-4">
                    <p className="text-slate-500">
                        Are you sure you want to delete <span className="font-bold text-slate-900 dark:text-slate-100">{deleteModal.shift?.name}</span>? This action cannot be undone.
                    </p>
                    <div className="flex items-center justify-end gap-3">
                        <Button variant="ghost" onClick={() => setDeleteModal({ open: false, shift: null })}>Cancel</Button>
                        <Button variant="danger" onClick={handleDelete}>Delete</Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
};

export default ShiftList;
