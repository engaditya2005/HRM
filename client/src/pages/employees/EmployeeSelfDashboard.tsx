import { useEffect, useMemo, useRef, useState } from "react";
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
  FileText,
  Sparkles,
} from "lucide-react";
import toast from "react-hot-toast";
import { Badge, Button, Card, Input, Select } from "../../components/ui";
import type { Attendance, Employee, Punch } from "../../types";
import { useEmployeeExtendedApi } from "../../hooks/employee/useEmployeeApi";
import { OfferLetterModal } from "./OfferLetterModal";
import { useApiClient } from "../../hooks/useApiClient";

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
  breakDurationMinutes?: number;
  isNightShift?: boolean;
};

const normalizeGender = (
  gender?: Employee["gender"],
): ProfileForm["gender"] => {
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
  const [profile, setProfile] = useState<Employee | null>(null);
  const [documentModalOpen, setDocumentModalOpen] = useState(false);
  const [initialActivePage, setInitialActivePage] = useState(0);

  const handleViewLetter = (pageIndex: number) => {
    setInitialActivePage(pageIndex);
    setDocumentModalOpen(true);
  };
  const [webAttendanceEnabled, setWebAttendanceEnabled] = useState(true);
  const [isCheckInLoading, setIsCheckInLoading] = useState(false);
  const [isCheckOutLoading, setIsCheckOutLoading] = useState(false);
  const [isBreakInLoading, setIsBreakInLoading] = useState(false);
  const [isBreakOutLoading, setIsBreakOutLoading] = useState(false);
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
  const [totalBreakUsed, setTotalBreakUsed] = useState(0);
  const [secsUntilCheckIn, setSecsUntilCheckIn] = useState(0);
  const [now, setNow] = useState<Date>(new Date());
  const mcoTriggeredRef = useRef(false);
  const currentMonthYear = useMemo(() => {
    const date = new Date();
    return {
      month: date.getMonth() + 1,
      year: date.getFullYear(),
    };
  }, []);
  const {
    dashboardDataQuery,
    checkInMutation,
    checkOutMutation,
    breakInMutation,
    breakOutMutation,
  } = useEmployeeExtendedApi({
    dashboardParams: currentMonthYear,
  });
  const api = useApiClient();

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
    const profileObj: Employee = result.profile;
    setProfile(profileObj);

    // ── Attendance flags from profile ────────────────────────────────────────
    setWebAttendanceEnabled((profileObj as any).webAttendanceEnabled !== false);

    const att = (result.todayAttendance as any) || null;
    setTodayAttendance(att);
    setTodayShift((result.todayShift as TodayShift) || null);
    setAttendanceSummary(
      (result.attendanceSummary as AttendanceSummary) || null,
    );
    setAttendanceList((result.attendanceList as Attendance[]) || []);
    setRecentLeaves((result.recentLeaves as LeaveItem[]) || []);
    setLeaveBalance((result.leaveBalance as LeaveBalanceItem[]) || []);
    // Sync break used from DB
    if (att?.totalBreakUsed !== undefined)
      setTotalBreakUsed(att.totalBreakUsed);

    reset({
      firstName: profileObj.firstName || "",
      lastName: profileObj.lastName || "",
      phone: profileObj.phone || "",
      alternatePhone: profileObj.alternatePhone || "",
      dateOfBirth: profileObj.dateOfBirth ? profileObj.dateOfBirth.split("T")[0] : "",
      gender: normalizeGender(profileObj.gender),
      maritalStatus: profileObj.maritalStatus || undefined,
      bloodGroup: profileObj.bloodGroup || "",
      currentAddressStreet: profileObj.currentAddress?.street || "",
      currentAddressCity: profileObj.currentAddress?.city || "",
      currentAddressState: profileObj.currentAddress?.state || "",
      currentAddressPincode: profileObj.currentAddress?.pincode || "",
      emergencyContactName: profileObj.emergencyContact?.name || "",
      emergencyContactRelationship:
        profileObj.emergencyContact?.relationship || "",
      emergencyContactPhone: profileObj.emergencyContact?.phone || "",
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

  /* ── MCO auto-trigger: calls backend when checkout window has passed ── */
  useEffect(() => {
    if (mcoTriggeredRef.current) return;
    if (!todayAttendance?.checkIn) return;
    if (todayAttendance?.checkOut) return;
    if ((todayAttendance as any)?.status === "MCO") return;

    const shiftWindow = getShiftWindow();
    if (!shiftWindow?.checkOutClosesAt) return;

    if (now > shiftWindow.checkOutClosesAt) {
      mcoTriggeredRef.current = true;
      api
        .post("/attendance/auto-mco", {})
        .then((res: any) => {
          const updated = res?.data?.data;
          if (updated) {
            setTodayAttendance((prev: any) =>
              prev ? { ...prev, status: "MCO" } : prev,
            );
            toast("Attendance marked as Missed Check-Out (MCO)", {
              icon: "⚠️",
            });
          }
        })
        .catch(() => {
          mcoTriggeredRef.current = false; // allow retry on error
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, todayAttendance]);

  /* ── Early check-in countdown (separate from now to avoid stale closure) ── */
  useEffect(() => {
    const shiftWindow = getShiftWindow();
    if (!shiftWindow?.checkInOpenAt) {
      setSecsUntilCheckIn(0);
      return;
    }
    const secs = Math.max(
      0,
      Math.floor((shiftWindow.checkInOpenAt.getTime() - now.getTime()) / 1000),
    );
    setSecsUntilCheckIn(secs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, todayShift]);

  /* ── Shift window helpers ── */
  // Returns { checkInOpenAt, checkOutClosesAt } as Date objects for today
  const getShiftWindow = () => {
    if (!todayShift) return null;
    const shiftDateStr = todayAttendance?.date 
      ? format(new Date(todayAttendance.date), "yyyy-MM-dd")
      : format(new Date(), "yyyy-MM-dd");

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

    const checkInOpenAt = new Date(`${shiftDateStr}T${firstSlotStart}`);
    const checkOutClosesAt = new Date(`${shiftDateStr}T${lastSlotEnd}`);

    // subtract earlyCheckInAllowed minutes from check-in open time
    const earlyMins = Number(todayShift.earlyCheckInAllowed) || 0;
    checkInOpenAt.setMinutes(checkInOpenAt.getMinutes() - earlyMins);

    // add lateCheckOutAllowed minutes to checkout close time
    const lateMins = Number(todayShift.lateCheckOutAllowed) || 0;
    checkOutClosesAt.setMinutes(checkOutClosesAt.getMinutes() + lateMins);

    // Handle night shift crossover (if isNightShift is true or shift ends on the next day)
    let isShiftNight = todayShift.isNightShift;
    if (!isShiftNight && firstSlotStart && lastSlotEnd) {
      const [sh, sm] = firstSlotStart.split(':').map(Number);
      const [eh, em] = lastSlotEnd.split(':').map(Number);
      if (eh * 60 + em < sh * 60 + sm) {
        isShiftNight = true;
      }
    }
    if (isShiftNight) {
      checkOutClosesAt.setDate(checkOutClosesAt.getDate() + 1);
    }

    return { checkInOpenAt, checkOutClosesAt };
  };

  // Break Timer & Cooldown Logic
  useEffect(() => {
    const punches = todayAttendance?.punches || [];
    const lastPunch = punches.length > 0 ? punches[punches.length - 1] : null;
    // For Regular shift: find active break session
    const breaksArr = (todayAttendance as any)?.breaks || [];
    const activeBreakSession = breaksArr.find(
      (b: any) => b.breakIn && !b.breakOut,
    );

    const interval = setInterval(() => {
      const now = new Date().getTime();

      // Regular shift: timer from activeBreakSession
      if (activeBreakSession) {
        const breakStart = new Date(activeBreakSession.breakIn).getTime();
        const diff = Math.max(0, now - breakStart);
        const hours = Math.floor(diff / 3600000);
        const minutes = Math.floor((diff % 3600000) / 60000);
        const seconds = Math.floor((diff % 60000) / 1000);
        setBreakTimer(
          `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`,
        );
        // Break shift: timer from last OUT punch
      } else if (lastPunch?.punchType === "OUT" && !todayAttendance?.checkOut) {
        const breakStart = new Date(lastPunch.time).getTime();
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

      // ── Cooldown: 2 min from last check-in (works for both shift types) ──
      // Break shift: uses lastPunch (IN) time
      // Regular shift: uses todayAttendance.checkIn time
      const checkInTime =
        lastPunch?.punchType === "IN"
          ? new Date(lastPunch.time).getTime()
          : todayAttendance?.checkIn && !todayAttendance?.checkOut
            ? new Date(todayAttendance.checkIn).getTime()
            : null;

      if (checkInTime && !todayAttendance?.checkOut) {
        const diffSeconds = Math.floor((now - checkInTime) / 1000);
        const cooldownPeriod = 2 * 60;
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

  // Break In handler
  const handleBreakIn = async () => {
    setIsBreakInLoading(true);
    try {
      const res = await breakInMutation.mutateAsync();
      const data = res.data?.data;
      if (data?.attendance) setTodayAttendance(data.attendance);
      if (data?.totalBreakUsed !== undefined)
        setTotalBreakUsed(data.totalBreakUsed);
      toast.success("Break started!");
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      toast.error(err.response?.data?.message || "Failed to start break");
    } finally {
      setIsBreakInLoading(false);
    }
  };

  // Break Out handler
  const handleBreakOut = async () => {
    setIsBreakOutLoading(true);
    try {
      const res = await breakOutMutation.mutateAsync();
      const data = res.data?.data;
      if (data?.attendance) setTodayAttendance(data.attendance);
      if (data?.totalBreakUsed !== undefined)
        setTotalBreakUsed(data.totalBreakUsed);
      if (data?.limitExceeded) {
        toast.error(
          data.message ||
          "Break limit exceeded! Extra time deducted from working hours.",
        );
      } else if (data?.limitReached) {
        toast(data.message || "Break limit reached!", { icon: "⚠️" });
      } else {
        toast.success("Break ended!");
      }
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      toast.error(err.response?.data?.message || "Failed to end break");
    } finally {
      setIsBreakOutLoading(false);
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
          <div className="flex flex-col gap-3 mt-3 w-full">
            {/* ── Web Attendance Disabled / Enabled ── */}
            {!webAttendanceEnabled ? (
              <div className="flex flex-col items-center gap-2 py-3 px-4 bg-slate-100 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                <p className="text-sm font-semibold text-slate-500 dark:text-slate-400 text-center">
                  🚫 Web/Mobile attendance is disabled for your account.
                </p>
                <p className="text-xs text-slate-400 text-center">Contact your admin for assistance.</p>
              </div>
            ) : (
              <>
                {/* Main Check-In/Out Buttons */}
                {(() => {
                  const isBreakShift = todayShift?.type === "Break";
                  const punches = todayAttendance?.punches || [];
                  const lastPunch =
                    punches.length > 0 ? punches[punches.length - 1] : null;
                  const completedSlots = punches.filter(
                    (p: Punch) => p.punchType === "IN",
                  ).length;
                  const totalSlots = todayShift?.slots?.length || 1;
                  const window = getShiftWindow();
                  const checkInOpenAt = window?.checkInOpenAt || null;
                  const checkOutClosesAt = window?.checkOutClosesAt || null;
                  const beforeCheckInWindow = checkInOpenAt
                    ? now < checkInOpenAt
                    : false;
                  const afterCheckOutWindow = checkOutClosesAt
                    ? now > checkOutClosesAt
                    : false;

                  // Regular shift break state
                  const isRegularShift = !isBreakShift;
                  const breaksArr = (todayAttendance as any)?.breaks || [];
                  const activeBreak = breaksArr.find(
                    (b: any) => b.breakIn && !b.breakOut,
                  );
                  const allowedBreak = todayShift?.breakDurationMinutes ?? 60;
                  const breakPct = Math.min(
                    100,
                    Math.round((totalBreakUsed / allowedBreak) * 100),
                  );
                  const breakLimitReached = totalBreakUsed >= allowedBreak;
                  const breakLimitExceeded = totalBreakUsed > allowedBreak;

                  // 1. Not checked in — early check-in countdown or enable
                  if (!todayAttendance?.checkIn && punches.length === 0) {
                    if (beforeCheckInWindow) {
                      const mins = Math.floor(secsUntilCheckIn / 60);
                      const secs = secsUntilCheckIn % 60;
                      return (
                        <div className="flex flex-col gap-2">
                          <Button
                            disabled
                            leftIcon={<Clock className="w-4 h-4" />}
                            className="opacity-80"
                          >
                            Check In opens in {mins}m{" "}
                            {String(secs).padStart(2, "0")}s
                          </Button>
                          <p className="text-xs text-slate-400 text-center">
                            Early check-in: {todayShift?.earlyCheckInAllowed ?? 0}{" "}
                            min before shift start
                          </p>
                        </div>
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

                  // 2. Already checked out
                  if (todayAttendance?.checkOut) {
                    return <Badge variant="success">Daily Duty Completed ✓</Badge>;
                  }

                  // ── REGULAR SHIFT: show Check Out + Break In/Out ──
                  if (isRegularShift && todayAttendance?.checkIn) {
                    const isMCO =
                      (todayAttendance as any)?.status === "MCO" ||
                      afterCheckOutWindow;
                    if (isMCO) {
                      return (
                        <div className="flex flex-col gap-1">
                          <Badge
                            variant="danger"
                            className="bg-red-100 text-red-700 border-red-300 text-sm px-3 py-1.5"
                          >
                            ⚠️ Missed Check-Out (MCO)
                          </Badge>
                          <p className="text-xs text-slate-400">
                            Check-out window closed. Contact admin if needed.
                          </p>
                        </div>
                      );
                    }
                    return (
                      <div className="flex flex-col gap-3 w-full">
                        {/* Check Out + Break buttons row */}
                        <div className="flex items-center gap-2 flex-wrap">
                          <Button
                            variant="danger"
                            onClick={handleCheckOut}
                            isLoading={isCheckOutLoading}
                            disabled={!!activeBreak || isBreakButtonDisabled}
                            leftIcon={<LogOut className="w-4 h-4" />}
                          >
                            {isBreakButtonDisabled
                              ? `Check Out (${Math.floor(breakCooldownSeconds / 60)}m ${breakCooldownSeconds % 60}s)`
                              : "Check Out"}
                          </Button>

                          {/* Break In button — disabled if on break OR within 5-min cooldown */}
                          <Button
                            variant="primary"
                            className={`border-amber-500 ${!!activeBreak || isBreakButtonDisabled
                                ? "bg-amber-300 hover:bg-amber-300 cursor-not-allowed"
                                : "bg-amber-500 hover:bg-amber-600"
                              }`}
                            onClick={handleBreakIn}
                            isLoading={isBreakInLoading}
                            disabled={!!activeBreak || isBreakButtonDisabled}
                            leftIcon={<Coffee className="w-4 h-4" />}
                          >
                            {isBreakButtonDisabled && !activeBreak
                              ? `Break In (${Math.floor(breakCooldownSeconds / 60)}m ${breakCooldownSeconds % 60}s)`
                              : "Break In"}
                          </Button>

                          {/* Break Out button — only show when on break */}
                          {activeBreak && (
                            <Button
                              variant="primary"
                              className="bg-teal-600 hover:bg-teal-700"
                              onClick={handleBreakOut}
                              isLoading={isBreakOutLoading}
                              leftIcon={<LogIn className="w-4 h-4" />}
                            >
                              Break Out
                            </Button>
                          )}

                          {/* Active break live timer */}
                          {activeBreak && (
                            <div className="px-3 py-1.5 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg flex items-center gap-2">
                              <span className="relative flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                              </span>
                              <span className="text-sm font-bold text-amber-600 font-mono">
                                {breakTimer}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Break progress bar */}
                        {allowedBreak > 0 && (
                          <div className="w-full max-w-xs">
                            <div className="flex justify-between items-center mb-1">
                              <span className="text-xs text-slate-500 font-medium">
                                Break Used
                              </span>
                              <span
                                className={`text-xs font-bold ${breakLimitExceeded
                                    ? "text-red-600"
                                    : breakLimitReached
                                      ? "text-orange-500"
                                      : "text-slate-600"
                                  }`}
                              >
                                {totalBreakUsed}/{allowedBreak} min
                                {breakLimitExceeded &&
                                  ` (+${totalBreakUsed - allowedBreak} extra)`}
                              </span>
                            </div>
                            <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                              <div
                                className={`h-2 rounded-full transition-all duration-500 ${breakLimitExceeded
                                    ? "bg-red-500"
                                    : breakLimitReached
                                      ? "bg-orange-400"
                                      : "bg-emerald-400"
                                  }`}
                                style={{ width: `${breakPct}%` }}
                              />
                            </div>
                            {breakLimitReached && (
                              <p
                                className={`text-xs mt-1 font-semibold ${breakLimitExceeded
                                    ? "text-red-600"
                                    : "text-orange-500"
                                  }`}
                              >
                                {breakLimitExceeded
                                  ? `⚠ Extra break deducted from working hours`
                                  : `⚠ Break limit reached`}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  }

                  // ── BREAK SHIFT: existing punch logic ──
                  if (lastPunch?.punchType === "IN") {
                    const isLastSlot = completedSlots >= totalSlots;
                    const isCooldown = !isLastSlot && isBreakButtonDisabled;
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
              </>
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

      {/* My Documents Section */}
      {(profile?.showOfferLetter !== false || (profile?.isOfferAccepted && profile?.showJoiningLetter !== false)) && (
        <Card className="border border-slate-100 dark:border-slate-800 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
              <FileText className="w-5 h-5" />
            </span>
            My Documents & Letters
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            View, print or download your official company letters and documents.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {profile?.showOfferLetter !== false && (
              <Card
                variant="list-item"
                className="p-4 flex items-center justify-between border border-slate-100 hover:border-blue-200 dark:hover:border-blue-800 transition-all cursor-pointer"
                onClick={() => handleViewLetter(0)}
              >
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-blue-50 dark:bg-blue-900/20 text-blue-600 rounded-xl">
                    <FileText className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-slate-100">Offer Letter</h3>
                    <p className="text-xs text-slate-500">Official employment offer letter</p>
                  </div>
                </div>
                <Button size="sm" variant="outline" className="border-blue-200 text-blue-600 hover:bg-blue-50">
                  View & Download
                </Button>
              </Card>
            )}
            {profile?.isOfferAccepted && profile?.showJoiningLetter !== false && (
              <Card
                variant="list-item"
                className="p-4 flex items-center justify-between border border-slate-100 hover:border-emerald-200 dark:hover:border-emerald-800 transition-all cursor-pointer"
                onClick={() => handleViewLetter(1)}
              >
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 rounded-xl">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-slate-100">Joining Letter</h3>
                    <p className="text-xs text-slate-500">Official joining and appointment letter</p>
                  </div>
                </div>
                <Button size="sm" variant="outline" className="border-emerald-200 text-emerald-600 hover:bg-emerald-50">
                  View & Download
                </Button>
              </Card>
            )}
          </div>
        </Card>
      )}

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
      <OfferLetterModal
        isOpen={documentModalOpen}
        onClose={() => setDocumentModalOpen(false)}
        employee={profile}
        viewOnly={true}
        initialPage={initialActivePage}
      />
    </div>
  );
};

export default EmployeeSelfDashboard;
