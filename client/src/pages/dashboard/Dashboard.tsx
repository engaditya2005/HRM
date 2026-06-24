// import { useEffect, useMemo, useState } from "react";
// import {
//   Building2,
//   GitBranch,
//   ShieldCheck,
//   Users,
//   UserCheck,
//   CalendarOff,
//   Briefcase,
// } from "lucide-react";
// import { Card, Badge } from "../../components/ui";
// import { useAuthStore } from "../../store/authStore";
// import { useApiClient } from "../../hooks/useApiClient";
// import EmployeeSelfDashboard from "../employees/EmployeeSelfDashboard";
// import { format } from "date-fns";
// import type {
//   AttendanceDetail,
//   DashboardAdminUser,
//   DashboardPayload,
// } from "../../types/dashboard";

// const StatCard = ({
//   title,
//   value,
//   icon,
//   colorClass = "bg-primary/20 text-primary",
// }: {
//   title: string;
//   value: string | number;
//   icon: React.ReactNode;
//   colorClass?: string;
// }) => (
//   <Card padding="sm" variant="stat">
//     <div className="flex items-center gap-3">
//       <div
//         className={`w-10 h-10 rounded-lg flex items-center justify-center ${colorClass}`}
//       >
//         {icon}
//       </div>
//       <div>
//         <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
//           {title}
//         </p>
//         <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
//           {value}
//         </p>
//       </div>
//     </div>
//   </Card>
// );

// const getStatusBadge = (status: string) => {
//   const variants: Record<
//     string,
//     "success" | "danger" | "warning" | "info" | "primary"
//   > = {
//     Present: "success",
//     Absent: "danger",
//     "Half-Day": "warning",
//     Late: "warning",
//     "On-Leave": "info",
//     Holiday: "primary",
//     "Week-Off": "primary",
//   };
//   return (
//     <Badge variant={variants[status] || "default"} size="sm">
//       {status}
//     </Badge>
//   );
// };

// const formatTime = (value?: string | Date | null) =>
//   value ? format(new Date(value), "hh:mm a") : "-";

// const getAdminAvatarUrl = (admin: DashboardAdminUser): string | undefined => {
//   const candidates = [
//     admin.avatarUrl,
//     admin.avatar,
//     admin.profileImage,
//     admin.image,
//   ];
//   return candidates.find(
//     (value) => typeof value === "string" && value.trim().length > 0,
//   );
// };

// const getCompanyImageUrl = (admin: DashboardAdminUser): string | undefined => {
//   if (!admin.company || typeof admin.company === "string") return undefined;
//   const candidates = [
//     admin.company.logoUrl,
//     admin.company.logo,
//     admin.company.image,
//   ];
//   return candidates.find(
//     (value) => typeof value === "string" && value.trim().length > 0,
//   );
// };

// const normalizeRole = (role?: string | null) => {
//   const normalized = (role || "").toUpperCase().replace(/[\s-]+/g, "_");

//   const roleAliases: Record<string, string> = {
//     SUPERADMIN: "SUPER_ADMIN",
//     SUPER_ADMIN: "SUPER_ADMIN",
//     COMPANY_ADMIN: "ADMIN",
//     BRANCHADMIN: "BRANCH_ADMIN",
//     BRANCH_ADMIN: "BRANCH_ADMIN",
//     JUNIORADMIN: "JUNIOR_ADMIN",
//     JUNIOR_ADMIN: "JUNIOR_ADMIN",
//   };

//   return roleAliases[normalized] ?? normalized;
// };

// const Dashboard = () => {
//   const api = useApiClient();
//   const { user, hasPermission, isInitializing, isSwitching } = useAuthStore();
//   const [data, setData] = useState<DashboardPayload | null>(null);
//   const [loading, setLoading] = useState(true);
//   const userRole = normalizeRole(user?.role);
//   const hasCustomAdminRole = !!user?.adminRole;

//   const isSuperAdmin = userRole === "SUPER_ADMIN";
//   const isAdmin = userRole === "ADMIN";
//   const isBranchAdmin =
//     userRole === "JUNIOR_ADMIN" || userRole === "BRANCH_ADMIN";
//   const isHR = userRole === "HR";
//   const isEmployee = userRole === "EMPLOYEE";
//   const canShowAdminEmployees =
//     !hasCustomAdminRole || hasPermission("EMPLOYEE_VIEW");
//   const canShowAdminBranches =
//     !hasCustomAdminRole || hasPermission("BRANCH_MANAGE");
//   const canShowAdminDepartments =
//     !hasCustomAdminRole || hasPermission("DEPARTMENT_MANAGE");
//   const canShowAdminLeaves = !hasCustomAdminRole || hasPermission("LEAVE_VIEW");
//   const canShowAdminBranchAdmins =
//     !hasCustomAdminRole || hasPermission("USER_MANAGE");

//   const endpoint = useMemo(() => {
//     if (!userRole) return null;

//     switch (userRole) {
//       case "SUPER_ADMIN":
//         return "/dashboard/super-admin";
//       case "ADMIN":
//         return "/dashboard/admin";
//       case "JUNIOR_ADMIN":
//       case "BRANCH_ADMIN":
//         return "/dashboard/branch-admin";
//       case "HR":
//       case "MANAGER":
//         return "/dashboard/hr";
//       case "EMPLOYEE":
//         return "/dashboard/employee";
//       default:
//         return null;
//     }
//   }, [userRole]);

//   useEffect(() => {
//     if (isInitializing || isSwitching) {
//       return;
//     }

//     if (!endpoint) {
//       Promise.resolve().then(() => {
//         setData(null);
//         setLoading(false);
//       });
//       return;
//     }

//     const fetchDashboard = async () => {
//       setData(null);
//       setLoading(true);
//       try {
//         const response = await api.get(endpoint);
//         setData(response.data?.data ?? null);
//       } catch {
//         setData(null);
//       }
//       setLoading(false);
//     };

//     fetchDashboard();
//   }, [api, endpoint, isInitializing, isSwitching]);

//   const stats = useMemo(() => data?.stats || {}, [data]);

//   if (loading) {
//     return (
//       <div className="h-[60vh] flex flex-col items-center justify-center space-y-4">
//         <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
//         <p className="text-slate-500 animate-pulse">
//           Loading dashboard components...
//         </p>
//       </div>
//     );
//   }

//   if (!data) {
//     return (
//       <div className="h-[60vh] flex items-center justify-center">
//         <Card className="max-w-md w-full text-center border-danger/50 bg-danger/10">
//           <p className="text-red-500 dark:text-red-400 font-bold">
//             Failed to load dashboard data. Please refresh the page.
//           </p>
//         </Card>
//       </div>
//     );
//   }

//   if (isEmployee) {
//     return <EmployeeSelfDashboard />;
//   }

//   return (
//     <div className="space-y-6">
//       {/* Create staff button removed from here */}

//       {isSuperAdmin && (
//         <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
//           <StatCard
//             title="Companies"
//             value={stats.totalCompanies || 0}
//             icon={<Building2 className="w-5 h-5" />}
//             colorClass="bg-blue-500/20 text-blue-500 dark:text-blue-400"
//           />
//           <StatCard
//             title="Active Companies"
//             value={stats.activeCompanies || 0}
//             icon={<ShieldCheck className="w-5 h-5" />}
//             colorClass="bg-green-500/20 text-green-500 dark:text-green-400"
//           />
//           <StatCard
//             title="Branches"
//             value={stats.totalBranches || 0}
//             icon={<GitBranch className="w-5 h-5" />}
//             colorClass="bg-purple-500/20 text-purple-500 dark:text-purple-400"
//           />
//           <StatCard
//             title="Employees"
//             value={stats.totalEmployees || 0}
//             icon={<Users className="w-5 h-5" />}
//             colorClass="bg-orange-500/20 text-orange-500 dark:text-orange-400"
//           />
//           <StatCard
//             title="Company Admins"
//             value={stats.totalCompanyAdmins || 0}
//             icon={<ShieldCheck className="w-5 h-5" />}
//             colorClass="bg-pink-500/20 text-pink-500 dark:text-pink-400"
//           />
//           <StatCard
//             title="Branch Admins"
//             value={stats.totalBranchAdmins || 0}
//             icon={<ShieldCheck className="w-5 h-5" />}
//             colorClass="bg-indigo-500/20 text-indigo-500 dark:text-indigo-400"
//           />
//         </div>
//       )}

//       {isAdmin && (
//         <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
//           {canShowAdminEmployees && (
//             <>
//               <StatCard
//                 title="Employees"
//                 value={stats.totalEmployees || 0}
//                 icon={<Users className="w-5 h-5" />}
//                 colorClass="bg-blue-500/20 text-blue-500 dark:text-blue-400"
//               />
//               <StatCard
//                 title="Active Employees"
//                 value={stats.activeEmployees || 0}
//                 icon={<UserCheck className="w-5 h-5" />}
//                 colorClass="bg-green-500/20 text-green-500 dark:text-green-400"
//               />
//             </>
//           )}
//           {canShowAdminBranches && (
//             <StatCard
//               title="Branches"
//               value={stats.totalBranches || 0}
//               icon={<GitBranch className="w-5 h-5" />}
//               colorClass="bg-purple-500/20 text-purple-500 dark:text-purple-400"
//             />
//           )}
//           {canShowAdminDepartments && (
//             <StatCard
//               title="Departments"
//               value={stats.totalDepartments || 0}
//               icon={<Briefcase className="w-5 h-5" />}
//               colorClass="bg-orange-500/20 text-orange-500 dark:text-orange-400"
//             />
//           )}
//           {canShowAdminBranchAdmins && (
//             <StatCard
//               title="Branch Admins"
//               value={stats.totalBranchAdmins || 0}
//               icon={<ShieldCheck className="w-5 h-5" />}
//               colorClass="bg-indigo-500/20 text-indigo-500 dark:text-indigo-400"
//             />
//           )}
//           {canShowAdminLeaves && (
//             <StatCard
//               title="Pending Leaves"
//               value={stats.pendingLeaves || 0}
//               icon={<CalendarOff className="w-5 h-5" />}
//               colorClass="bg-rose-500/20 text-rose-500 dark:text-rose-400"
//             />
//           )}
//         </div>
//       )}

//       {isBranchAdmin && (
//         <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
//           <StatCard
//             title="Employees"
//             value={stats.totalEmployees || 0}
//             icon={<Users className="w-5 h-5" />}
//             colorClass="bg-blue-500/20 text-blue-500 dark:text-blue-400"
//           />
//           <StatCard
//             title="Active Employees"
//             value={stats.activeEmployees || 0}
//             icon={<UserCheck className="w-5 h-5" />}
//             colorClass="bg-green-500/20 text-green-500 dark:text-green-400"
//           />
//           <StatCard
//             title="Present Today"
//             value={stats.todayAttendance?.present || 0}
//             icon={<UserCheck className="w-5 h-5" />}
//             colorClass="bg-teal-500/20 text-teal-500 dark:text-teal-400"
//           />
//           <StatCard
//             title="Absent Today"
//             value={stats.todayAttendance?.absent || 0}
//             icon={<CalendarOff className="w-5 h-5" />}
//             colorClass="bg-rose-500/20 text-rose-500 dark:text-rose-400"
//           />
//           <StatCard
//             title="Pending Leaves"
//             value={stats.pendingLeaves || 0}
//             icon={<CalendarOff className="w-5 h-5" />}
//             colorClass="bg-orange-500/20 text-orange-500 dark:text-orange-400"
//           />
//         </div>
//       )}

//       {isBranchAdmin && Array.isArray(data.todayAttendanceDetails) && (
//         <Card>
//           <div className="flex items-center justify-between mb-4">
//             <div>
//               <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
//                 Today’s Attendance
//               </h3>
//               <p className="text-xs text-slate-500">
//                 Check-in and check-out details for branch employees
//               </p>
//             </div>
//           </div>
//           {data.todayAttendanceDetails.length === 0 ? (
//             <p className="text-sm text-slate-500">
//               No attendance records for today.
//             </p>
//           ) : (
//             <div className="space-y-3">
//               {data.todayAttendanceDetails.map((att: AttendanceDetail) => (
//                 <Card
//                   key={att._id}
//                   variant="list-item"
//                   padding="sm"
//                   className="flex flex-col md:flex-row md:items-center md:justify-between gap-3"
//                 >
//                   <div>
//                     <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
//                       {att.employee?.firstName} {att.employee?.lastName}
//                     </p>
//                     <p className="text-xs text-slate-500">
//                       {att.employee?.employeeId || "—"}
//                     </p>
//                   </div>
//                   <div className="flex flex-wrap items-center gap-4 text-sm">
//                     <div>
//                       <p className="text-xs text-slate-500 uppercase tracking-wider">
//                         Check In
//                       </p>
//                       <p className="font-semibold text-emerald-600">
//                         {formatTime(att.checkIn)}
//                       </p>
//                     </div>
//                     <div>
//                       <p className="text-xs text-slate-500 uppercase tracking-wider">
//                         Check Out
//                       </p>
//                       <p className="font-semibold text-rose-500">
//                         {formatTime(att.checkOut)}
//                       </p>
//                     </div>
//                     <div>
//                       <p className="text-xs text-slate-500 uppercase tracking-wider">
//                         Status
//                       </p>
//                       {getStatusBadge(att.status)}
//                     </div>
//                   </div>
//                 </Card>
//               ))}
//             </div>
//           )}
//         </Card>
//       )}

//       {isHR && (
//         <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
//           <StatCard
//             title="Employees"
//             value={stats.totalEmployees || 0}
//             icon={<Users className="w-5 h-5" />}
//             colorClass="bg-blue-500/20 text-blue-500 dark:text-blue-400"
//           />
//           <StatCard
//             title="Active Employees"
//             value={stats.activeEmployees || 0}
//             icon={<UserCheck className="w-5 h-5" />}
//             colorClass="bg-green-500/20 text-green-500 dark:text-green-400"
//           />
//           <StatCard
//             title="Present Today"
//             value={stats.todayAttendance?.present || 0}
//             icon={<UserCheck className="w-5 h-5" />}
//             colorClass="bg-teal-500/20 text-teal-500 dark:text-teal-400"
//           />
//           <StatCard
//             title="Absent Today"
//             value={stats.todayAttendance?.absent || 0}
//             icon={<CalendarOff className="w-5 h-5" />}
//             colorClass="bg-rose-500/20 text-rose-500 dark:text-rose-400"
//           />
//           <StatCard
//             title="Pending Leaves"
//             value={stats.pendingLeaves || 0}
//             icon={<CalendarOff className="w-5 h-5" />}
//             colorClass="bg-orange-500/20 text-orange-500 dark:text-orange-400"
//           />
//         </div>
//       )}

//       <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
//         {isSuperAdmin && Array.isArray(data.recentCompanyAdmins) && (
//           <Card className="rounded-2xl">
//             <div className="flex items-center justify-between mb-4">
//               <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
//                 Recent Company Admins
//               </h3>
//               <span className="text-xs text-slate-500">
//                 {data.recentCompanyAdmins.length} records
//               </span>
//             </div>
//             <div className="space-y-3">
//               {data.recentCompanyAdmins.length === 0 && (
//                 <p className="text-sm text-slate-500">No records</p>
//               )}
//               {data.recentCompanyAdmins.map((admin: DashboardAdminUser) => (
//                 <Card
//                   key={admin._id}
//                   variant="list-item"
//                   padding="sm"
//                   className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/40"
//                 >
//                   <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
//                     <div className="flex items-center gap-3 min-w-0">
//                       <div className="relative w-24 h-16 sm:w-28 sm:h-18 shrink-0">
//                         <div className="w-full h-full rounded-xl bg-slate-100 dark:bg-slate-800 overflow-hidden border border-slate-200 dark:border-slate-700">
//                           {getCompanyImageUrl(admin) ? (
//                             <img
//                               src={getCompanyImageUrl(admin)}
//                               alt={
//                                 typeof admin.company === "object"
//                                   ? admin.company?.name || "Company"
//                                   : "Company"
//                               }
//                               className="w-full h-full object-cover"
//                             />
//                           ) : (
//                             <div className="w-full h-full flex items-center justify-center">
//                               <Building2 className="w-6 h-6 text-slate-500" />
//                             </div>
//                           )}
//                         </div>
//                         <div className="absolute -top-1 -right-1 w-8 h-8 rounded-full bg-white dark:bg-slate-900 border-2 border-white dark:border-slate-900 overflow-hidden flex items-center justify-center shadow-sm z-10">
//                           {getAdminAvatarUrl(admin) ? (
//                             <img
//                               src={getAdminAvatarUrl(admin)}
//                               alt={admin.name}
//                               className="w-full h-full object-cover"
//                             />
//                           ) : (
//                             <Users className="w-4 h-4 text-slate-500" />
//                           )}
//                         </div>
//                       </div>
//                       <div className="min-w-0">
//                         <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
//                           {admin.name}
//                         </p>
//                         <p className="text-xs sm:text-sm text-slate-500 truncate">
//                           {admin.email}
//                         </p>
//                         {typeof admin.company === "object" && admin.company?.name && (
//                           <p className="text-[11px] text-slate-400 mt-0.5 truncate">
//                             {admin.company.name}
//                           </p>
//                         )}
//                       </div>
//                     </div>
//                     <div className="flex justify-start sm:justify-end">
//                       <Badge
//                         variant={admin.isActive ? "success" : "danger"}
//                         size="sm"
//                       >
//                         {admin.isActive ? "Active" : "Inactive"}
//                       </Badge>
//                     </div>
//                   </div>
//                 </Card>
//               ))}
//             </div>
//           </Card>
//         )}

//         {(isSuperAdmin || canShowAdminBranchAdmins) &&
//           Array.isArray(data.recentBranchAdmins) && (
//             <Card className="rounded-2xl">
//               <div className="flex items-center justify-between mb-4">
//                 <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
//                   Recent Branch Admins
//                 </h3>
//                 <span className="text-xs text-slate-500">
//                   {data.recentBranchAdmins.length} records
//                 </span>
//               </div>
//               <div className="space-y-3">
//                 {data.recentBranchAdmins.length === 0 && (
//                   <p className="text-sm text-slate-500">No records</p>
//                 )}
//                 {data.recentBranchAdmins.map((admin: DashboardAdminUser) => (
//                   <Card
//                     key={admin._id}
//                     variant="list-item"
//                     padding="sm"
//                     className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/40"
//                   >
//                     <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
//                       <div className="flex items-center gap-3 min-w-0">
//                         <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex items-center justify-center shrink-0">
//                           etAdminAvatarUrl(admin) ? (
//                           mg
//                           c={getAdminAvatarUrl(admin)}
//                           t={admin.name}
//                           assName="w-full h-full object-cover"

//                           : (
//                           sers className="w-4 h-4 text-slate-500" />

//                         </div>
//                         <div className="min-w-0">
//                           <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
//                             {admin.name}
//                           </p>
//                           <p className="text-xs sm:text-sm text-slate-500 truncate">
//                             {admin.email}
//                           </p>
//                           {typeof admin.branch === "object" && admin.branch?.name ? (
//                             <p className="text-[11px] text-slate-400 mt-0.5 truncate">
//                               Branch: {admin.branch.name}
//                               {admin.branch.code ? ` (${admin.branch.code})` : ""}
//                             </p>
//                           ) : (
//                             <p className="text-[11px] text-slate-400 mt-0.5 truncate">
//                               Branch: -
//                             </p>
//                           )}
//                         </div>
//                       </div>
//                       <div className="flex justify-start sm:justify-end">
//                         <Badge
//                           variant={admin.isActive ? "success" : "danger"}
//                           size="sm"
//                         >
//                           {admin.isActive ? "Active" : "Inactive"}
//                         </Badge>
//                       </div>
//                     </div>
//                   </Card>
//                 ))}
//               </div>
//             </Card>
//           )}
//       </div>

//       {/* stats.monthlyPayroll && (
//         <Card>
//           <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-3">Monthly Payroll</h3>
//           <p className="text-slate-500 flex items-center gap-2">
//             <IndianRupee className="w-4 h-4" />
//             Total: <span className="font-bold text-slate-900 dark:text-slate-100">₹{stats.monthlyPayroll.totalAmount || 0}</span> | Employees: <span className="font-bold text-slate-900 dark:text-slate-100">{stats.monthlyPayroll.employeesCount || 0}</span>
//           </p>
//         </Card>
//       ) */}
//     </div>
//   );
// };

// export default Dashboard;
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  GitBranch,
  ShieldCheck,
  Users,
  UserCheck,
  CalendarOff,
  Briefcase,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";
import { Card, Badge } from "../../components/ui";
import { useAuthStore } from "../../store/authStore";
import { useApiClient } from "../../hooks/useApiClient";
import EmployeeSelfDashboard from "../employees/EmployeeSelfDashboard";
import { format } from "date-fns";
import type {
  AttendanceDetail,
  DashboardAdminUser,
  DashboardPayload,
} from "../../types/dashboard";

const StatCard = ({
  title,
  value,
  icon,
  colorClass = "bg-primary/20 text-primary",
}: {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  colorClass?: string;
}) => (
  <Card padding="sm" variant="stat">
    <div className="flex items-center gap-3">
      <div
        className={`w-10 h-10 rounded-lg flex items-center justify-center ${colorClass}`}
      >
        {icon}
      </div>
      <div>
        <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
          {title}
        </p>
        <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          {value}
        </p>
      </div>
    </div>
  </Card>
);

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
  return (
    <Badge variant={variants[status] || "default"} size="sm">
      {status}
    </Badge>
  );
};

const formatTime = (value?: string | Date | null) =>
  value ? format(new Date(value), "hh:mm a") : "-";

const getAdminAvatarUrl = (admin: DashboardAdminUser): string | undefined => {
  const candidates = [
    admin.avatarUrl,
    admin.avatar,
    admin.profileImage,
    admin.image,
  ];
  return candidates.find(
    (value) => typeof value === "string" && value.trim().length > 0,
  );
};

const getCompanyImageUrl = (admin: DashboardAdminUser): string | undefined => {
  if (!admin.company || typeof admin.company === "string") return undefined;
  const candidates = [
    admin.company.logoUrl,
    admin.company.logo,
    admin.company.image,
  ];
  return candidates.find(
    (value) => typeof value === "string" && value.trim().length > 0,
  );
};

const normalizeRole = (role?: string | null) => {
  const normalized = (role || "").toUpperCase().replace(/[\s-]+/g, "_");

  const roleAliases: Record<string, string> = {
    SUPERADMIN: "SUPER_ADMIN",
    SUPER_ADMIN: "SUPER_ADMIN",
    COMPANY_ADMIN: "ADMIN",
    BRANCHADMIN: "BRANCH_ADMIN",
    BRANCH_ADMIN: "BRANCH_ADMIN",
    JUNIORADMIN: "JUNIOR_ADMIN",
    JUNIOR_ADMIN: "JUNIOR_ADMIN",
  };

  return roleAliases[normalized] ?? normalized;
};

const Dashboard = () => {
  const api = useApiClient();
  const navigate = useNavigate();
  const { user, hasPermission, isInitializing, isSwitching } = useAuthStore();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [complianceAlert, setComplianceAlert] = useState<{
    status: "pending" | "urgent" | "overdue" | "none";
    daysLeft: number;
    month: number;
    monthName: string;
    year: number;
    pendingTypes: string[];
  } | null>(null);

  const userRole = normalizeRole(user?.role);
  const hasCustomAdminRole = !!user?.adminRole;

  const isSuperAdmin = userRole === "SUPER_ADMIN";
  const isAdmin = userRole === "ADMIN";
  const isBranchAdmin =
    userRole === "JUNIOR_ADMIN" || userRole === "BRANCH_ADMIN";
  const isHR = userRole === "HR";
  const isEmployee = userRole === "EMPLOYEE";

  useEffect(() => {
    if (isInitializing || isSwitching || isEmployee) {
      return;
    }

    const fetchComplianceAlerts = async () => {
      try {
        const response = await api.get("/payroll/compliance/alerts");
        if (response.data?.success && response.data?.data?.status !== "none") {
          setComplianceAlert(response.data.data);
        } else {
          setComplianceAlert(null);
        }
      } catch (error) {
        console.error("Error fetching compliance alerts:", error);
      }
    };

    fetchComplianceAlerts();
  }, [api, isInitializing, isSwitching, isEmployee]);
  const canShowAdminEmployees =
    !hasCustomAdminRole || hasPermission("EMPLOYEE_VIEW");
  const canShowAdminBranches =
    !hasCustomAdminRole || hasPermission("BRANCH_MANAGE");
  const canShowAdminDepartments =
    !hasCustomAdminRole || hasPermission("DEPARTMENT_MANAGE");
  const canShowAdminLeaves = !hasCustomAdminRole || hasPermission("LEAVE_VIEW");
  const canShowAdminBranchAdmins =
    !hasCustomAdminRole || hasPermission("USER_MANAGE");

  const endpoint = useMemo(() => {
    if (!userRole) return null;

    switch (userRole) {
      case "SUPER_ADMIN":
        return "/dashboard/super-admin";
      case "ADMIN":
        return "/dashboard/admin";
      case "JUNIOR_ADMIN":
      case "BRANCH_ADMIN":
        return "/dashboard/branch-admin";
      case "HR":
      case "MANAGER":
        return "/dashboard/hr";
      case "EMPLOYEE":
        return "/dashboard/employee";
      default:
        return null;
    }
  }, [userRole]);

  useEffect(() => {
    if (isInitializing || isSwitching) {
      return;
    }

    if (!endpoint) {
      Promise.resolve().then(() => {
        setData(null);
        setLoading(false);
      });
      return;
    }

    const fetchDashboard = async () => {
      setData(null);
      setLoading(true);
      try {
        const response = await api.get(endpoint);
        setData(response.data?.data ?? null);
      } catch {
        setData(null);
      }
      setLoading(false);
    };

    fetchDashboard();
  }, [api, endpoint, isInitializing, isSwitching]);

  const stats = useMemo(() => data?.stats || {}, [data]);

  if (loading) {
    return (
      <div className="h-[60vh] flex flex-col items-center justify-center space-y-4">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-slate-500 animate-pulse">
          Loading dashboard components...
        </p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="h-[60vh] flex items-center justify-center">
        <Card className="max-w-md w-full text-center border-danger/50 bg-danger/10">
          <p className="text-red-500 dark:text-red-400 font-bold">
            Failed to load dashboard data. Please refresh the page.
          </p>
        </Card>
      </div>
    );
  }

  if (isEmployee) {
    return <EmployeeSelfDashboard />;
  }

  return (
    <div className="space-y-6">
      {/* Compliance Filing Alerts */}
      {complianceAlert && (
        <div className={`p-4 rounded-xl border flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm transition-all ${
          complianceAlert.status === 'overdue' 
            ? 'bg-rose-50 border-rose-200 dark:bg-rose-950/20 dark:border-rose-900/50 text-rose-800 dark:text-rose-400' 
            : complianceAlert.status === 'urgent'
              ? 'bg-amber-50 border-amber-200 dark:bg-amber-950/20 dark:border-amber-900/50 text-amber-800 dark:text-amber-400 animate-pulse'
              : 'bg-blue-50 border-blue-200 dark:bg-blue-950/20 dark:border-blue-900/50 text-blue-800 dark:text-blue-400'
        }`}>
          <div className="flex items-start gap-3">
            <div className={`p-2 rounded-lg shrink-0 ${
              complianceAlert.status === 'overdue'
                ? 'bg-rose-100 text-rose-600 dark:bg-rose-900/40 dark:text-rose-400'
                : complianceAlert.status === 'urgent'
                  ? 'bg-amber-100 text-amber-600 dark:bg-amber-900/40 dark:text-amber-400'
                  : 'bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-400'
            }`}>
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-sm">
                {complianceAlert.status === 'overdue' && `Overdue: PF & ESIC filing for ${complianceAlert.monthName} ${complianceAlert.year} is past the due date!`}
                {complianceAlert.status === 'urgent' && `Urgent: Only ${complianceAlert.daysLeft} days left to file ${complianceAlert.pendingTypes.join(' & ')} for ${complianceAlert.monthName} ${complianceAlert.year}!`}
                {complianceAlert.status === 'pending' && `Action Required: ${complianceAlert.pendingTypes.join(' & ')} filing for ${complianceAlert.monthName} ${complianceAlert.year} is pending. Due Date: 15th of this month.`}
              </p>
              <p className="text-xs opacity-90 mt-0.5">
                Ensure compliance files are uploaded to the EPFO/ESIC government portal to avoid penalties.
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate('/payroll/compliance-reports')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all border shrink-0 ${
              complianceAlert.status === 'overdue'
                ? 'bg-rose-600 text-white border-rose-500 hover:bg-rose-700'
                : complianceAlert.status === 'urgent'
                  ? 'bg-amber-600 text-white border-amber-500 hover:bg-amber-700'
                  : 'bg-blue-600 text-white border-blue-500 hover:bg-blue-700'
            }`}
          >
            File Now
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Create staff button removed from here */}

      {isSuperAdmin && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          <StatCard
            title="Companies"
            value={stats.totalCompanies || 0}
            icon={<Building2 className="w-5 h-5" />}
            colorClass="bg-blue-500/20 text-blue-500 dark:text-blue-400"
          />
          <StatCard
            title="Active Companies"
            value={stats.activeCompanies || 0}
            icon={<ShieldCheck className="w-5 h-5" />}
            colorClass="bg-green-500/20 text-green-500 dark:text-green-400"
          />
          <StatCard
            title="Branches"
            value={stats.totalBranches || 0}
            icon={<GitBranch className="w-5 h-5" />}
            colorClass="bg-purple-500/20 text-purple-500 dark:text-purple-400"
          />
          <StatCard
            title="Employees"
            value={stats.totalEmployees || 0}
            icon={<Users className="w-5 h-5" />}
            colorClass="bg-orange-500/20 text-orange-500 dark:text-orange-400"
          />
          <StatCard
            title="Company Admins"
            value={stats.totalCompanyAdmins || 0}
            icon={<ShieldCheck className="w-5 h-5" />}
            colorClass="bg-pink-500/20 text-pink-500 dark:text-pink-400"
          />
          <StatCard
            title="Branch Admins"
            value={stats.totalBranchAdmins || 0}
            icon={<ShieldCheck className="w-5 h-5" />}
            colorClass="bg-indigo-500/20 text-indigo-500 dark:text-indigo-400"
          />
        </div>
      )}

      {isAdmin && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {canShowAdminEmployees && (
            <>
              <StatCard
                title="Employees"
                value={stats.totalEmployees || 0}
                icon={<Users className="w-5 h-5" />}
                colorClass="bg-blue-500/20 text-blue-500 dark:text-blue-400"
              />
              <StatCard
                title="Active Employees"
                value={stats.activeEmployees || 0}
                icon={<UserCheck className="w-5 h-5" />}
                colorClass="bg-green-500/20 text-green-500 dark:text-green-400"
              />
            </>
          )}
          {canShowAdminBranches && (
            <StatCard
              title="Branches"
              value={stats.totalBranches || 0}
              icon={<GitBranch className="w-5 h-5" />}
              colorClass="bg-purple-500/20 text-purple-500 dark:text-purple-400"
            />
          )}
          {canShowAdminDepartments && (
            <StatCard
              title="Departments"
              value={stats.totalDepartments || 0}
              icon={<Briefcase className="w-5 h-5" />}
              colorClass="bg-orange-500/20 text-orange-500 dark:text-orange-400"
            />
          )}
          {canShowAdminBranchAdmins && (
            <StatCard
              title="Branch Admins"
              value={stats.totalBranchAdmins || 0}
              icon={<ShieldCheck className="w-5 h-5" />}
              colorClass="bg-indigo-500/20 text-indigo-500 dark:text-indigo-400"
            />
          )}
          {canShowAdminLeaves && (
            <StatCard
              title="Pending Leaves"
              value={stats.pendingLeaves || 0}
              icon={<CalendarOff className="w-5 h-5" />}
              colorClass="bg-rose-500/20 text-rose-500 dark:text-rose-400"
            />
          )}
        </div>
      )}

      {isBranchAdmin && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          <StatCard
            title="Employees"
            value={stats.totalEmployees || 0}
            icon={<Users className="w-5 h-5" />}
            colorClass="bg-blue-500/20 text-blue-500 dark:text-blue-400"
          />
          <StatCard
            title="Active Employees"
            value={stats.activeEmployees || 0}
            icon={<UserCheck className="w-5 h-5" />}
            colorClass="bg-green-500/20 text-green-500 dark:text-green-400"
          />
          <StatCard
            title="Present Today"
            value={stats.todayAttendance?.present || 0}
            icon={<UserCheck className="w-5 h-5" />}
            colorClass="bg-teal-500/20 text-teal-500 dark:text-teal-400"
          />
          <StatCard
            title="Absent Today"
            value={stats.todayAttendance?.absent || 0}
            icon={<CalendarOff className="w-5 h-5" />}
            colorClass="bg-rose-500/20 text-rose-500 dark:text-rose-400"
          />
          <StatCard
            title="Pending Leaves"
            value={stats.pendingLeaves || 0}
            icon={<CalendarOff className="w-5 h-5" />}
            colorClass="bg-orange-500/20 text-orange-500 dark:text-orange-400"
          />
        </div>
      )}

      {isBranchAdmin && Array.isArray(data.todayAttendanceDetails) && (
        <Card>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Today’s Attendance
              </h3>
              <p className="text-xs text-slate-500">
                Check-in and check-out details for branch employees
              </p>
            </div>
          </div>
          {data.todayAttendanceDetails.length === 0 ? (
            <p className="text-sm text-slate-500">
              No attendance records for today.
            </p>
          ) : (
            <div className="space-y-3">
              {data.todayAttendanceDetails.map((att: AttendanceDetail) => (
                <Card
                  key={att._id}
                  variant="list-item"
                  padding="sm"
                  className="flex flex-col md:flex-row md:items-center md:justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {att.employee?.firstName} {att.employee?.lastName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {att.employee?.employeeId || "—"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-sm">
                    <div>
                      <p className="text-xs text-slate-500 uppercase tracking-wider">
                        Check In
                      </p>
                      <p className="font-semibold text-emerald-600">
                        {formatTime(att.checkIn)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 uppercase tracking-wider">
                        Check Out
                      </p>
                      <p className="font-semibold text-rose-500">
                        {formatTime(att.checkOut)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 uppercase tracking-wider">
                        Status
                      </p>
                      {getStatusBadge(att.status)}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </Card>
      )}

      {isHR && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          <StatCard
            title="Employees"
            value={stats.totalEmployees || 0}
            icon={<Users className="w-5 h-5" />}
            colorClass="bg-blue-500/20 text-blue-500 dark:text-blue-400"
          />
          <StatCard
            title="Active Employees"
            value={stats.activeEmployees || 0}
            icon={<UserCheck className="w-5 h-5" />}
            colorClass="bg-green-500/20 text-green-500 dark:text-green-400"
          />
          <StatCard
            title="Present Today"
            value={stats.todayAttendance?.present || 0}
            icon={<UserCheck className="w-5 h-5" />}
            colorClass="bg-teal-500/20 text-teal-500 dark:text-teal-400"
          />
          <StatCard
            title="Absent Today"
            value={stats.todayAttendance?.absent || 0}
            icon={<CalendarOff className="w-5 h-5" />}
            colorClass="bg-rose-500/20 text-rose-500 dark:text-rose-400"
          />
          <StatCard
            title="Pending Leaves"
            value={stats.pendingLeaves || 0}
            icon={<CalendarOff className="w-5 h-5" />}
            colorClass="bg-orange-500/20 text-orange-500 dark:text-orange-400"
          />
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {isSuperAdmin && Array.isArray(data.recentCompanyAdmins) && (
          <Card className="rounded-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                Recent Company Admins
              </h3>
              <span className="text-xs text-slate-500">
                {data.recentCompanyAdmins.length} records
              </span>
            </div>
            <div className="space-y-3">
              {data.recentCompanyAdmins.length === 0 && (
                <p className="text-sm text-slate-500">No records</p>
              )}
              {data.recentCompanyAdmins.map((admin: DashboardAdminUser) => (
                <Card
                  key={admin._id}
                  variant="list-item"
                  padding="sm"
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/40"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-24 h-16 sm:w-28 sm:h-18 shrink-0">
                        <div className="w-full h-full rounded-xl bg-slate-100 dark:bg-slate-800 overflow-hidden border border-slate-200 dark:border-slate-700">
                          {getCompanyImageUrl(admin) ? (
                            <img
                              src={getCompanyImageUrl(admin)}
                              alt={
                                typeof admin.company === "object"
                                  ? admin.company?.name || "Company"
                                  : "Company"
                              }
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Building2 className="w-6 h-6 text-slate-500" />
                            </div>
                          )}
                        </div>
                        <div className="absolute -top-1 -right-1 w-8 h-8 rounded-full bg-white dark:bg-slate-900 border-2 border-white dark:border-slate-900 overflow-hidden flex items-center justify-center shadow-sm z-10">
                          {getAdminAvatarUrl(admin) ? (
                            <img
                              src={getAdminAvatarUrl(admin)}
                              alt={admin.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Users className="w-4 h-4 text-slate-500" />
                          )}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {admin.name}
                        </p>
                        <p className="text-xs sm:text-sm text-slate-500 truncate">
                          {admin.email}
                        </p>
                        {typeof admin.company === "object" && admin.company?.name && (
                          <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                            {admin.company.name}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex justify-start sm:justify-end">
                      <Badge
                        variant={admin.isActive ? "success" : "danger"}
                        size="sm"
                      >
                        {admin.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </Card>
        )}

        {(isSuperAdmin || canShowAdminBranchAdmins) &&
          Array.isArray(data.recentBranchAdmins) && (
            <Card className="rounded-2xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                  Recent Branch Admins
                </h3>
                <span className="text-xs text-slate-500">
                  {data.recentBranchAdmins.length} records
                </span>
              </div>
              <div className="space-y-3">
                {data.recentBranchAdmins.length === 0 && (
                  <p className="text-sm text-slate-500">No records</p>
                )}
                {data.recentBranchAdmins.map((admin: DashboardAdminUser) => (
                  <Card
                    key={admin._id}
                    variant="list-item"
                    padding="sm"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/40"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex items-center justify-center shrink-0">
                          {getAdminAvatarUrl(admin) ? (
                            <img
                              src={getAdminAvatarUrl(admin)}
                              alt={admin.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Users className="w-4 h-4 text-slate-500" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {admin.name}
                          </p>
                          <p className="text-xs sm:text-sm text-slate-500 truncate">
                            {admin.email}
                          </p>
                          {typeof admin.branch === "object" && admin.branch?.name ? (
                            <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                              Branch: {admin.branch.name}
                              {admin.branch.code ? ` (${admin.branch.code})` : ""}
                            </p>
                          ) : (
                            <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                              Branch: -
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex justify-start sm:justify-end">
                        <Badge
                          variant={admin.isActive ? "success" : "danger"}
                          size="sm"
                        >
                          {admin.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </Card>
          )}
      </div>

      {/* stats.monthlyPayroll && (
        <Card>
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-3">Monthly Payroll</h3>
          <p className="text-slate-500 flex items-center gap-2">
            <IndianRupee className="w-4 h-4" />
            Total: <span className="font-bold text-slate-900 dark:text-slate-100">₹{stats.monthlyPayroll.totalAmount || 0}</span> | Employees: <span className="font-bold text-slate-900 dark:text-slate-100">{stats.monthlyPayroll.employeesCount || 0}</span>
          </p>
        </Card>
      ) */}
    </div>
  );
};

export default Dashboard;