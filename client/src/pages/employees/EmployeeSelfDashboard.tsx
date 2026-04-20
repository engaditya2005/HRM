import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format } from "date-fns";
import {
  Calendar,
  Clock,
  LogIn,
  LogOut,
  UserCircle2,
  Coffee,
} from "lucide-react";
import toast from "react-hot-toast";
import { Badge, Button, Card, Input, Select } from "../../components/ui";
import type { Attendance, Employee, Punch } from "../../types";
import { useEmployeeExtendedApi } from "../../hooks/employee/useEmployeeApi";

const profileSchema = z.object({
  firstName: z.string().min(2, "First name must be at least 2 characters"),
  lastName: z.string().min(2, "Last name must be at least 2 characters"),
  phone: z.string().min(10, "Phone number must be at least 10 digits"),
  alternatePhone: z.string().optional(),
  dateOfBirth: z.string().optional(),
  gender: z.enum(["Male", "Female", "Other"]),
  maritalStatus: z
    .union([
      z.enum(["Single", "Married", "Divorced", "Widowed"]),
      z.literal(""),
    ])
    .optional(),
  bloodGroup: z.string().optional(),
  currentAddressStreet: z.string().optional(),
  currentAddressCity: z.string().optional(),
  currentAddressState: z.string().optional(),
  currentAddressPincode: z.string().optional(),
  emergencyContactName: z.string().optional(),
  emergencyContactRelationship: z.string().optional(),
  emergencyContactPhone: z.string().optional(),
});

type ProfileForm = z.infer<typeof profileSchema>;

type AttendanceSummary = {
  totalDays: number;
  present: number;
  absent: number;
  halfDay: number;
  late: number;
  onLeave: number;
  holiday: number;
  weekOff: number;
  totalHours: number;
  averageHours: number;
};

type LeaveBalanceItem = {
  _id: string;
  totalLeaves?: number;
  usedLeaves?: number;
  remainingLeaves?: number;
  leaveType?: {
    _id?: string;
    name?: string;
    code?: string;
    description?: string;
  } | null;
};

type LeaveItem = {
  _id: string;
  leaveTypeName?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  totalDays?: number;
  reason?: string;
  leaveType?: {
    _id?: string;
    name?: string;
    code?: string;
  } | null;
};

type ShiftSlot = {
  startTime: string;
  endTime: string;
};

type TodayShift = {
  type?: string;
  name?: string;
  startTime?: string;
  endTime?: string;
  earlyCheckInAllowed?: number;
  lateCheckOutAllowed?: number;
  slots?: ShiftSlot[];
};

const normalizeGender = (gender?: Employee["gender"]): ProfileForm["gender"] => {
  if (gender === "Male" || gender === "Female" || gender === "Other") {
    return gender;
  }
  if (gender === "male") return "Male";
  if (gender === "female") return "Female";
  if (gender === "other") return "Other";
  return "Male";
};

const EmployeeSelfDashboard = () => {
  const [isLoading, setIsLoading] = useState(true);
  const [isCheckInLoading, setIsCheckInLoading] = useState(false);
  const [isCheckOutLoading, setIsCheckOutLoading] = useState(false);
  const [todayAttendance, setTodayAttendance] = useState<Attendance | null>(
    null,
  );
  const [todayShift, setTodayShift] = useState<TodayShift | null>(null);
  const [attendanceSummary, setAttendanceSummary] =
    useState<AttendanceSummary | null>(null);
  const [attendanceList, setAttendanceList] = useState<Attendance[]>([]);
  const [leaveBalance, setLeaveBalance] = useState<LeaveBalanceItem[]>([]);
  const [recentLeaves, setRecentLeaves] = useState<LeaveItem[]>([]);
  const [breakTimer, setBreakTimer] = useState<string>("00:00:00");
  const [isBreakButtonDisabled, setIsBreakButtonDisabled] = useState(false);
  const [breakCooldownSeconds, setBreakCooldownSeconds] = useState(0);
  const [now, setNow] = useState<Date>(new Date());
  const currentMonthYear = useMemo(() => {
    const date = new Date();
    return {
      month: date.getMonth() + 1,
      year: date.getFullYear(),
    };
  }, []);
  const { dashboardDataQuery, checkInMutation, checkOutMutation } =
    useEmployeeExtendedApi({
      dashboardParams: currentMonthYear,
    });

  const {
    register,
    formState: { errors },
    reset,
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      gender: "Male",
    },
  });

  const getStatusBadge = (status: string) => {
    const variants: Record<
      string,
      "success" | "danger" | "warning" | "info" | "primary"
    > = {
      Present: "success",
      Absent: "danger",
      "Half-Day": "warning",
      Late: "warning",
      "On-Leave": "info",
      Holiday: "primary",
      "Week-Off": "primary",
    };
    return <Badge variant={variants[status] || "default"}>{status}</Badge>;
  };

  useEffect(() => {
    if (dashboardDataQuery.isPending) {
      setIsLoading(true);
      return;
    }

    if (dashboardDataQuery.isError) {
      setIsLoading(false);
      toast.error("Failed to load employee dashboard");
      return;
    }

    if (!dashboardDataQuery.data) return;

    const result = dashboardDataQuery.data;
    const profile: Employee = result.profile;

    setTodayAttendance((result.todayAttendance as Attendance) || null);
    setTodayShift((result.todayShift as TodayShift) || null);
    setAttendanceSummary((result.attendanceSummary as AttendanceSummary) || null);
    setAttendanceList((result.attendanceList as Attendance[]) || []);
    setRecentLeaves((result.recentLeaves as LeaveItem[]) || []);
    setLeaveBalance((result.leaveBalance as LeaveBalanceItem[]) || []);

    reset({
      firstName: profile.firstName || "",
      lastName: profile.lastName || "",
      phone: profile.phone || "",
      alternatePhone: profile.alternatePhone || "",
      dateOfBirth: profile.dateOfBirth ? profile.dateOfBirth.split("T")[0] : "",
      gender: normalizeGender(profile.gender),
      maritalStatus: profile.maritalStatus || undefined,
      bloodGroup: profile.bloodGroup || "",
      currentAddressStreet: profile.currentAddress?.street || "",
      currentAddressCity: profile.currentAddress?.city || "",
      currentAddressState: profile.currentAddress?.state || "",
      currentAddressPincode: profile.currentAddress?.pincode || "",
      emergencyContactName: profile.emergencyContact?.name || "",
      emergencyContactRelationship: profile.emergencyContact?.relationship || "",
      emergencyContactPhone: profile.emergencyContact?.phone || "",
    });
    setIsLoading(false);
  }, [
    dashboardDataQuery.data,
    dashboardDataQuery.isError,
    dashboardDataQuery.isPending,
    reset,
  ]);

  // Tick every second for real-time UI
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  /* ── Shift window helpers ── */
  // Returns { checkInOpenAt, checkOutClosesAt } as Date objects for today
  const getShiftWindow = () => {
    if (!todayShift) return null;
    const today = format(new Date(), "yyyy-MM-dd");

    let firstSlotStart: string | null = null;
    let lastSlotEnd: string | null = null;

    const shiftSlots = todayShift.slots ?? [];
    if (todayShift.type === "Break" && shiftSlots.length > 0) {
      firstSlotStart = shiftSlots[0].startTime; // e.g. "09:30"
      lastSlotEnd = shiftSlots[shiftSlots.length - 1].endTime;
    } else if (todayShift.startTime && todayShift.endTime) {
      firstSlotStart = todayShift.startTime;
      lastSlotEnd = todayShift.endTime;
    }

    if (!firstSlotStart || !lastSlotEnd) return null;

    const checkInOpenAt = new Date(`${today}T${firstSlotStart}`);
    const checkOutClosesAt = new Date(`${today}T${lastSlotEnd}`);

    // subtract earlyCheckInAllowed minutes from check-in open time
    const earlyMins = Number(todayShift.earlyCheckInAllowed) || 0;
    checkInOpenAt.setMinutes(checkInOpenAt.getMinutes() - earlyMins);

    // add lateCheckOutAllowed minutes to checkout close time
    const lateMins = Number(todayShift.lateCheckOutAllowed) || 0;
    checkOutClosesAt.setMinutes(checkOutClosesAt.getMinutes() + lateMins);

    return { checkInOpenAt, checkOutClosesAt };
  };

  // Break Timer & Cooldown Logic
  useEffect(() => {
    const punches = todayAttendance?.punches || [];
    const lastPunch = punches.length > 0 ? punches[punches.length - 1] : null;

    const interval = setInterval(() => {
      // 1. Handle Break Timer (If OUT)
      if (lastPunch?.punchType === "OUT" && !todayAttendance?.checkOut) {
        const breakStart = new Date(lastPunch.time).getTime();
        const now = new Date().getTime();
        const diff = Math.max(0, now - breakStart);

        const hours = Math.floor(diff / 3600000);
        const minutes = Math.floor((diff % 3600000) / 60000);
        const seconds = Math.floor((diff % 60000) / 1000);

        setBreakTimer(
          `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`,
        );
      } else {
        setBreakTimer("00:00:00");
      }

      if (lastPunch?.punchType === "IN" && !todayAttendance?.checkOut) {
        const checkInTime = new Date(lastPunch.time).getTime();
        const now = new Date().getTime();
        const diffSeconds = Math.floor((now - checkInTime) / 1000);
        const cooldownPeriod = 5 * 60;

        if (diffSeconds < cooldownPeriod) {
          setIsBreakButtonDisabled(true);
          setBreakCooldownSeconds(cooldownPeriod - diffSeconds);
        } else {
          setIsBreakButtonDisabled(false);
          setBreakCooldownSeconds(0);
        }
      } else {
        setIsBreakButtonDisabled(false);
        setBreakCooldownSeconds(0);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [todayAttendance]);

  /* ── helper: get current GPS position ── */
  const getCurrentPosition = (): Promise<{
    latitude: number;
    longitude: number;
  }> =>
    new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation is not supported by this browser."));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          }),
        (err) => {
          if (err.code === 1)
            reject(
              new Error(
                "Location permission denied. Please allow location access in your browser settings.",
              ),
            );
          else
            reject(
              new Error("Unable to fetch your location. Please try again."),
            );
        },
        { timeout: 10000, enableHighAccuracy: true },
      );
    });

  const handleCheckIn = async () => {
    setIsCheckInLoading(true);
    try {
      let location: { latitude: number; longitude: number } | undefined;
      try {
        location = await getCurrentPosition();
      } catch (geoErr: unknown) {
        const e = geoErr as Error;
        toast.error(e.message || "Location access required for attendance.");
        setIsCheckInLoading(false);
        return;
      }

      const response = await checkInMutation.mutateAsync({
        checkInMethod: "Web",
        checkInLocation: location,
      });
      setTodayAttendance(response.data.data);
      toast.success("Checked in successfully");
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      toast.error(err.response?.data?.message || "Failed to check in");
    } finally {
      setIsCheckInLoading(false);
    }
  };

  const handleCheckOut = async () => {
    setIsCheckOutLoading(true);
    try {
      let location: { latitude: number; longitude: number } | undefined;
      try {
        location = await getCurrentPosition();
      } catch (geoErr: unknown) {
        const e = geoErr as Error;
        toast.error(e.message || "Location access required for checkout.");
        setIsCheckOutLoading(false);
        return;
      }

      const response = await checkOutMutation.mutateAsync({
        checkOutMethod: "Web",
        checkOutLocation: location,
      });
      setTodayAttendance(response.data.data);
      toast.success("Checked out successfully");
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      toast.error(err.response?.data?.message || "Failed to check out");
    } finally {
      setIsCheckOutLoading(false);
    }
  };

  const latestAttendance = useMemo(
    () =>
      [...attendanceList]
        .sort((a, b) => +new Date(b.date) - +new Date(a.date))
        .slice(0, 6),
    [attendanceList],
  );

  const shiftWindow = getShiftWindow();
  const hasMissedCheckout =
    Boolean(todayAttendance?.checkIn) &&
    !todayAttendance?.checkOut &&
    Boolean(shiftWindow?.checkOutClosesAt) &&
    now > shiftWindow!.checkOutClosesAt;

  if (isLoading) {
    return <div className="text-slate-500">Loading employee dashboard...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:items-start gap-4">
        {/* Today's Shift Card */}
        {todayShift && (
          <Card
            padding="sm"
            className="w-full md:w-auto border-primary/20 bg-primary/5"
          >
            <div className="flex items-center gap-2 mb-2">
              <Clock className="w-4 h-4 text-primary" />
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Today's Shift: {todayShift.name}
              </p>
              {todayShift.type === "Break" && (
                <Badge
                  variant="primary"
                  size="sm"
                  className="bg-purple-500/20 text-purple-600 border-purple-200 ml-1"
                >
                  Break Shift
                </Badge>
              )}
            </div>

            {todayShift.type === "Break" &&
            todayShift.slots &&
            todayShift.slots.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                {todayShift.slots.map(
                  (
                    slot: { startTime: string; endTime: string },
                    index: number,
                  ) => (
                    <div
                      key={index}
                      className="flex items-center gap-2 text-[13px] bg-white dark:bg-slate-800 p-2 rounded-lg border border-slate-100 dark:border-slate-700"
                    >
                      <div className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-[10px] font-bold">
                        {index + 1}
                      </div>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {format(
                          new Date(`2000-01-01T${slot.startTime}`),
                          "hh:mm a",
                        )}
                      </span>
                      <span className="text-slate-400">→</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {format(
                          new Date(`2000-01-01T${slot.endTime}`),
                          "hh:mm a",
                        )}
                      </span>
                    </div>
                  ),
                )}
              </div>
            ) : (
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-1">
                {format(
                  new Date(`2000-01-01T${todayShift.startTime || "09:00"}`),
                  "hh:mm a",
                )}{" "}
                –{" "}
                {format(
                  new Date(`2000-01-01T${todayShift.endTime || "18:00"}`),
                  "hh:mm a",
                )}
              </p>
            )}
          </Card>
        )}

        <Card padding="sm" className="w-full md:w-auto">
          <div className="flex items-center gap-3">
            <Calendar className="w-5 h-5 text-primary" />
            <p className="text-sm text-slate-500 font-bold uppercase tracking-wider">
              {format(new Date(), "EEEE, dd MMM yyyy")}
            </p>
          </div>
          <div className="flex items-center gap-2 mt-3">
            {/* Logic for Buttons */}
            {(() => {
              const isBreakShift = todayShift?.type === "Break";
              const punches = todayAttendance?.punches || [];
              const lastPunch =
                punches.length > 0 ? punches[punches.length - 1] : null;
              const completedSlots = punches.filter(
                (p: Punch) => p.punchType === "IN",
              ).length;
              const totalSlots = todayShift?.slots?.length || 1;

              // ── Shift window ──
              const window = getShiftWindow();
              const checkInOpenAt = window?.checkInOpenAt || null;
              const checkOutClosesAt = window?.checkOutClosesAt || null;

              const beforeCheckInWindow = checkInOpenAt
                ? now < checkInOpenAt
                : false;
              const afterCheckOutWindow = checkOutClosesAt
                ? now > checkOutClosesAt
                : false;

              // Seconds until check-in window opens
              const secsUntilOpen = checkInOpenAt
                ? Math.max(
                    0,
                    Math.floor(
                      (checkInOpenAt.getTime() - now.getTime()) / 1000,
                    ),
                  )
                : 0;

              // 1. Not checked in at all → just show disabled button before window, enabled after
              if (!todayAttendance?.checkIn && punches.length === 0) {
                if (beforeCheckInWindow) {
                  return (
                    <Button disabled leftIcon={<LogIn className="w-4 h-4" />}>
                      {`Check In opens in ${Math.floor(secsUntilOpen / 60)}m ${secsUntilOpen % 60}s`}
                    </Button>
                  );
                }
                return (
                  <Button
                    onClick={handleCheckIn}
                    isLoading={isCheckInLoading}
                    leftIcon={<LogIn className="w-4 h-4" />}
                  >
                    Check In
                  </Button>
                );
              }

              // 2. Already checked out completely
              if (todayAttendance?.checkOut) {
                return <Badge variant="success">Daily Duty Completed</Badge>;
              }

              // 3. Current Status: WORKING (Last punch was IN)
              if (lastPunch?.punchType === "IN") {
                const isLastSlot = isBreakShift
                  ? completedSlots >= totalSlots
                  : true;
                const isCooldown = !isLastSlot && isBreakButtonDisabled;
                // Missed Checkout: last slot + late checkout window has passed
                const checkoutMissed = isLastSlot && afterCheckOutWindow;

                if (checkoutMissed) {
                  return (
                    <Badge
                      variant="danger"
                      className="bg-red-100 text-red-700 border-red-300"
                    >
                      ⚠ Missed Checkout
                    </Badge>
                  );
                }

                return (
                  <Button
                    variant={isLastSlot ? "danger" : "primary"}
                    onClick={handleCheckOut}
                    isLoading={isCheckOutLoading}
                    disabled={isCooldown}
                    leftIcon={
                      isLastSlot ? (
                        <LogOut className="w-4 h-4" />
                      ) : (
                        <Coffee className="w-4 h-4" />
                      )
                    }
                  >
                    {isLastSlot
                      ? "Check Out"
                      : isCooldown
                        ? `Break in ${Math.floor(breakCooldownSeconds / 60)}m ${breakCooldownSeconds % 60}s`
                        : "Start Break"}
                  </Button>
                );
              }

              // 4. Current Status: ON BREAK (Last punch was OUT, but day not finished)
              if (
                lastPunch?.punchType === "OUT" &&
                !todayAttendance?.checkOut
              ) {
                return (
                  <div className="flex flex-col sm:flex-row items-center gap-3">
                    <Button
                      variant="primary"
                      className="bg-teal-600 hover:bg-teal-700"
                      onClick={handleCheckIn}
                      isLoading={isCheckInLoading}
                      leftIcon={<LogIn className="w-4 h-4" />}
                    >
                      Re-Check In
                    </Button>
                    <div className="px-3 py-1.5 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg flex items-center gap-2">
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                      </span>
                      <span className="text-sm font-bold text-amber-600 font-mono">
                        {breakTimer}
                      </span>
                    </div>
                  </div>
                );
              }

              return null;
            })()}
            {todayAttendance && (
              <div className="ml-2">
                {hasMissedCheckout ? (
                  <span
                    title="Missed Checkout"
                    className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-orange-100 text-orange-700 border border-orange-300"
                  >
                    MCO
                  </span>
                ) : (
                  getStatusBadge(todayAttendance.status)
                )}
              </div>
            )}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-4">
            Attendance
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <Card variant="stat" padding="sm">
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                Present
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                {attendanceSummary?.present || 0}
              </p>
            </Card>
            <Card variant="stat" padding="sm">
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                Absent
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                {attendanceSummary?.absent || 0}
              </p>
            </Card>
            <Card variant="stat" padding="sm">
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                Late
              </p>
              <p className="text-2xl font-bold text-rose-500 mt-1">
                {attendanceSummary?.late || 0}
              </p>
            </Card>
            <Card variant="stat" padding="sm">
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                Half Day
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                {attendanceSummary?.halfDay || 0}
              </p>
            </Card>
            <Card variant="stat" padding="sm">
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                On Leave
              </p>
              <p className="text-2xl font-bold text-blue-600 mt-1">
                {attendanceSummary?.onLeave || 0}
              </p>
            </Card>
            <Card variant="stat" padding="sm">
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                Avg Hours
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                {attendanceSummary?.averageHours || 0}
              </p>
            </Card>
          </div>
        </Card>

        <Card>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-4">
            Leave
          </h2>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              {leaveBalance.slice(0, 4).map((item) => (
                <Card key={item._id} variant="stat" padding="sm">
                  <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                    {item.leaveType?.code || item.leaveType?.name || "Leave"}
                  </p>
                  <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                    {item.remainingLeaves ?? 0}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    of {item.totalLeaves ?? 0} remaining
                  </p>
                </Card>
              ))}
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
                Recent Leaves
              </p>
              <div className="space-y-2">
                {recentLeaves.length === 0 && (
                  <p className="text-sm text-slate-500">
                    No leave requests found
                  </p>
                )}
                {recentLeaves.map((leave) => (
                  <Card
                    key={leave._id}
                    variant="list-item"
                    padding="sm"
                    className="flex items-center justify-between"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {leave.leaveType?.name ||
                          leave.leaveTypeName ||
                          "Leave"}
                      </p>
                      <p className="text-xs text-slate-500">
                        {leave.startDate
                          ? new Date(leave.startDate).toLocaleDateString()
                          : "-"}{" "}
                        to{" "}
                        {leave.endDate
                          ? new Date(leave.endDate).toLocaleDateString()
                          : "-"}
                      </p>
                    </div>
                    <Badge
                      variant={
                        leave.status === "Approved"
                          ? "success"
                          : leave.status === "Rejected"
                            ? "danger"
                            : "warning"
                      }
                      size="sm"
                    >
                      {leave.status || "Pending"}
                    </Badge>
                  </Card>
                ))}
              </div>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
          <UserCircle2 className="w-5 h-5" />
          My Profile
        </h2>
        <form onSubmit={(e) => e.preventDefault()} className="space-y-5">
          <p className="text-xs text-slate-500">
            Profile is view-only. Contact admin to update.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="First Name"
              disabled
              error={errors.firstName?.message}
              {...register("firstName")}
            />
            <Input
              label="Last Name"
              disabled
              error={errors.lastName?.message}
              {...register("lastName")}
            />
            <Input
              label="Phone"
              disabled
              error={errors.phone?.message}
              {...register("phone")}
            />
            <Input
              label="Alternate Phone"
              disabled
              error={errors.alternatePhone?.message}
              {...register("alternatePhone")}
            />
            <Input
              label="Date of Birth"
              type="date"
              disabled
              error={errors.dateOfBirth?.message}
              {...register("dateOfBirth")}
            />
            <Select
              label="Gender"
              options={[
                { value: "Male", label: "Male" },
                { value: "Female", label: "Female" },
                { value: "Other", label: "Other" },
              ]}
              disabled
              error={errors.gender?.message}
              {...register("gender")}
            />
            <Select
              label="Marital Status"
              placeholder="Select status"
              options={[
                { value: "Single", label: "Single" },
                { value: "Married", label: "Married" },
                { value: "Divorced", label: "Divorced" },
                { value: "Widowed", label: "Widowed" },
              ]}
              disabled
              error={errors.maritalStatus?.message}
              {...register("maritalStatus")}
            />
            <Input
              label="Blood Group"
              disabled
              error={errors.bloodGroup?.message}
              {...register("bloodGroup")}
            />
            <Input
              label="Address Street"
              disabled
              error={errors.currentAddressStreet?.message}
              {...register("currentAddressStreet")}
            />
            <Input
              label="Address City"
              disabled
              error={errors.currentAddressCity?.message}
              {...register("currentAddressCity")}
            />
            <Input
              label="Address State"
              disabled
              error={errors.currentAddressState?.message}
              {...register("currentAddressState")}
            />
            <Input
              label="Address Pincode"
              disabled
              error={errors.currentAddressPincode?.message}
              {...register("currentAddressPincode")}
            />
            <Input
              label="Emergency Contact Name"
              disabled
              {...register("emergencyContactName")}
            />
            <Input
              label="Emergency Relationship"
              disabled
              {...register("emergencyContactRelationship")}
            />
            <Input
              label="Emergency Contact Phone"
              disabled
              {...register("emergencyContactPhone")}
            />
          </div>
        </form>
      </Card>

      <Card>
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-4">
          Recent Attendance
        </h2>
        <div className="space-y-3">
          {latestAttendance.length === 0 && (
            <p className="text-sm text-slate-500">
              No attendance records found
            </p>
          )}
          {latestAttendance.map((item) => (
            <Card
              key={item._id}
              variant="list-item"
              padding="sm"
              className="flex items-center justify-between"
            >
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {format(new Date(item.date), "dd MMM yyyy")}
              </p>
              <div className="flex items-center gap-3">
                <p className="text-xs text-slate-500 font-bold tracking-wide">
                  {item.checkIn
                    ? format(new Date(item.checkIn), "hh:mm a")
                    : "-"}{" "}
                  -{" "}
                  {item.checkOut
                    ? format(new Date(item.checkOut), "hh:mm a")
                    : "-"}
                </p>
                {getStatusBadge(item.status)}
              </div>
            </Card>
          ))}
        </div>
      </Card>
    </div>
  );
};

export default EmployeeSelfDashboard;
