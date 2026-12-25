import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  UserCheck,
  CalendarOff,
  Wallet,
  Building2,
  GitBranch,
  Briefcase,
  Award,
  UserCircle2,
  Clock,
  CalendarDays,
  Tag,
  FileText,
  LayoutDashboardIcon,
  Layers,
  Zap,
  History,
  Receipt,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { useState } from "react";
import { useAuthStore } from "../../store/authStore";
import { APP_ROUTES } from "../../constants/routes";
import { ROLES } from "../../constants/roles";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "../ui/sidebar";

const AppSidebar = () => {
  const location = useLocation();
  const { hasRole, hasPermission } = useAuthStore();
  const isSuperAdmin = hasRole(ROLES.SUPER_ADMIN);
  const [payrollOpen, setPayrollOpen] = useState(
    location.pathname.startsWith('/payroll') || location.pathname.startsWith('/expenses')
  );
  const [reportsOpen, setReportsOpen] = useState(
    location.pathname.startsWith('/reports')
  );
  const [leaveOpen, setLeaveOpen] = useState(
    location.pathname.startsWith('/leave') || location.pathname.startsWith('/leave-types')
  );

  const menuSections = isSuperAdmin
    ? [
      {
        title: "Main",
        items: [
          {
            icon: LayoutDashboard,
            label: "Dashboard",
            path: APP_ROUTES.DASHBOARD,
          },
        ],
      },
      {
        title: "Organization",
        items: [
          { icon: Building2, label: "Companies", path: APP_ROUTES.COMPANIES },
          { icon: GitBranch, label: "Branches", path: "/branches" },
        ],
      },
      {
        title: "Administration",
        items: [
          { icon: Users, label: "Users", path: "/users" },
          // { icon: Settings, label: "Settings", path: "/settings" },
        ],
      },
    ]
    : [
      {
        title: "Main",
        items: [
          {
            icon: LayoutDashboard,
            label: "Dashboard",
            path: APP_ROUTES.DASHBOARD,
          },
        ],
      },
      {
        title: "Workforce",
        items: [
          ...(hasPermission("EMPLOYEE_VIEW")
            ? [{ icon: Users, label: "Onboard Employees", path: "/employees" }]
            : []),
          ...(hasRole(ROLES.EMPLOYEE)
            ? [
              {
                icon: UserCircle2,
                label: "My Profile",
                path: "/my-profile",
              },
              { icon: UserCheck, label: "Attendance", path: "/attendance" },
              {
                icon: CalendarDays,
                label: "My Roster",
                path: "/my-roster",
              },
              { icon: Receipt, label: "My Expenses", path: "/my-expenses" },
              { icon: FileText, label: "My Payslips", path: "/payroll/payslips" },
            ]
            : []),
          ...(hasPermission("ATTENDANCE_VIEW")
            ? [{ icon: UserCheck, label: "Attendance", path: "/attendance" }]
            : []),
        ],
      },
      {
        title: "__LEAVE__",
        items: [] as any[],
      },
      ...(hasRole(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.JUNIOR_ADMIN, ROLES.BRANCH_ADMIN, ROLES.HR) ? [{
        title: "__PAYROLL__",
        items: [] as any[],
      }] : []),
      {
        title: "Scheduling",
        items: [
          ...(hasPermission("SHIFT_MANAGE")
            ? [
              { icon: Clock, label: "Shifts", path: "/shifts" },
              // { icon: Coffee, label: 'Break Shift', path: '/break-shift' },
              {
                icon: CalendarDays,
                label: "Company Roster",
                path: "/roster",
              },
            ]
            : []),
        ],
      },
      {
        title: "Organization",
        items: [
          ...(hasRole(ROLES.SUPER_ADMIN)
            ? [
              {
                icon: Building2,
                label: "Companies",
                path: APP_ROUTES.COMPANIES,
              },
            ]
            : []),
          ...(!hasRole(ROLES.BRANCH_ADMIN, ROLES.JUNIOR_ADMIN) &&
            hasPermission("BRANCH_MANAGE")
            ? [{ icon: GitBranch, label: "Branches", path: "/branches" }]
            : []),
          ...(hasPermission("DEPARTMENT_MANAGE")
            ? [
              {
                icon: Briefcase,
                label: "Departments",
                path: "/departments",
              },
            ]
            : []),
          ...(hasPermission("DESIGNATION_MANAGE")
            ? [{ icon: Award, label: "Designations", path: "/designations" }]
            : []),
        ],
      },
      {
        title: "Administration",
        items: [
          ...(!hasRole(ROLES.BRANCH_ADMIN, ROLES.JUNIOR_ADMIN) &&
            hasPermission("USER_MANAGE")
            ? [{ icon: Users, label: "Users", path: "/users" }]
            : []),
          // ...(!hasRole(ROLES.SUPER_ADMIN) && hasPermission("ROLE_MANAGE")
          //   ? [{ icon: Users, label: "Admin Access", path: "/admin-access" }]
          //   : []),
          // ...(hasRole(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.EMPLOYEE)
          //   ? [{ icon: Settings, label: "Settings", path: "/settings" }]
          //   : []),
        ],
      },
      ...(hasPermission("ATTENDANCE_VIEW") ? [{
        title: "__REPORTS__",
        items: [] as any[],
      }] : []),
    ];

  return (
    <Sidebar variant="inset">
      <SidebarHeader className="border-b border-sidebar-border/60 px-3 py-3">
        <div className="flex w-full min-h-10 items-center justify-start group-data-[collapsible=icon]:justify-center">
          <img
            src="/adihr-logo.svg"
            alt="AdiHR"
            draggable={false}
            className="h-10 w-full max-h-10 max-w-full object-contain object-left select-none group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:h-8 group-data-[collapsible=icon]:max-h-8 group-data-[collapsible=icon]:max-w-8"
          />
        </div>
      </SidebarHeader>

      <SidebarContent>
        {menuSections.map((section, idx) => {
          // Leave collapsible section
          if (section.title === "__LEAVE__") {
            const leaveSubItems = [
              ...(hasRole(ROLES.EMPLOYEE)
                ? [{ icon: CalendarOff, label: "Apply Leave", path: "/leave" }]
                : []),
              ...(!hasRole(ROLES.EMPLOYEE) && hasPermission("LEAVE_VIEW")
                ? [{ icon: CalendarOff, label: "Leave", path: "/leave" }]
                : []),
              ...(hasRole(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.BRANCH_ADMIN, ROLES.JUNIOR_ADMIN, ROLES.HR)
                ? [{ icon: Tag, label: "Leave Types", path: "/leave-types" }]
                : []),
            ];

            if (leaveSubItems.length === 0) return null;

            return (
              <SidebarGroup key={idx}>
                <SidebarGroupLabel>Leave Management</SidebarGroupLabel>
                <SidebarMenu>
                  {/* Collapsible Leave Parent */}
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      onClick={() => setLeaveOpen(o => !o)}
                      tooltip="Leave Management"
                      className="cursor-pointer"
                    >
                      <CalendarOff className="w-4 h-4" />
                      <span>Leave Management</span>
                      <span className="ml-auto">
                        {leaveOpen
                          ? <ChevronDown className="w-3.5 h-3.5 opacity-60" />
                          : <ChevronRight className="w-3.5 h-3.5 opacity-60" />}
                      </span>
                    </SidebarMenuButton>
                    {leaveOpen && (
                      <div className="ml-4 mt-1 border-l border-sidebar-border/40 pl-3 space-y-0.5">
                        {leaveSubItems.map(item => (
                          <NavLink to={item.path} key={item.path}>
                            {({ isActive }) => (
                              <SidebarMenuButton isActive={isActive} tooltip={item.label} className="text-sm">
                                <item.icon className="w-3.5 h-3.5" />
                                <span>{item.label}</span>
                              </SidebarMenuButton>
                            )}
                          </NavLink>
                        ))}
                      </div>
                    )}
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroup>
            );
          }

          // Payroll collapsible section
          if (section.title === "__PAYROLL__") {
            const payrollSubItems = [
              ...(hasRole(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.JUNIOR_ADMIN, ROLES.HR)
                ? [
                  { icon: LayoutDashboardIcon, label: "Payroll Dashboard", path: "/payroll/dashboard" },
                  { icon: Layers, label: "Salary Structure", path: "/payroll/salary-structure" },
                  { icon: Zap, label: "Generate Payroll", path: "/payroll/generate" },
                  { icon: History, label: "Payroll History", path: "/payroll/history" },
                  { icon: FileText, label: "Compliance Reports", path: "/payroll/compliance-reports" },
                  // { icon: Receipt, label: "Payslips", path: "/payroll/payslips" },
                ]
                : []),
              ...(hasRole(ROLES.EMPLOYEE)
                ? [{ icon: Receipt, label: "My Payslips", path: "/payroll/payslips" }]
                : []),
              ...(hasRole(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.BRANCH_ADMIN, ROLES.JUNIOR_ADMIN, ROLES.HR)
                ? [{ icon: Receipt, label: "Expense Management", path: "/expenses" }]
                : []),
            ];
            return (
              <SidebarGroup key={idx}>
                <SidebarGroupLabel>Payroll</SidebarGroupLabel>
                <SidebarMenu>
                  {/* Collapsible Payroll Parent */}
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      onClick={() => setPayrollOpen(o => !o)}
                      tooltip="Payroll"
                      className="cursor-pointer"
                    >
                      <Wallet className="w-4 h-4" />
                      <span>Payroll</span>
                      <span className="ml-auto">
                        {payrollOpen
                          ? <ChevronDown className="w-3.5 h-3.5 opacity-60" />
                          : <ChevronRight className="w-3.5 h-3.5 opacity-60" />}
                      </span>
                    </SidebarMenuButton>
                    {payrollOpen && (
                      <div className="ml-4 mt-1 border-l border-sidebar-border/40 pl-3 space-y-0.5">
                        {payrollSubItems.map(item => (
                          <NavLink to={item.path} key={item.path}>
                            {({ isActive }) => (
                              <SidebarMenuButton isActive={isActive} tooltip={item.label} className="text-sm">
                                <item.icon className="w-3.5 h-3.5" />
                                <span>{item.label}</span>
                              </SidebarMenuButton>
                            )}
                          </NavLink>
                        ))}
                      </div>
                    )}
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroup>
            );
          }

          if (section.title === "__REPORTS__") {
            const reportsSubItems = [
              { icon: FileText, label: "Monthly Work Summary", path: "/reports/attendance" },
              { icon: FileText, label: "Master Attendance Report", path: "/reports/master-attendance" },
              { icon: FileText, label: "Attendance Summary Report", path: "/reports/muster-roll" },
              { icon: FileText, label: "Punch State Report", path: "/reports/punch-state" },
            ];
            return (
              <SidebarGroup key={idx}>
                <SidebarGroupLabel>Reports</SidebarGroupLabel>
                <SidebarMenu>
                  {/* Collapsible Reports Parent */}
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      onClick={() => setReportsOpen(o => !o)}
                      tooltip="Reports"
                      className="cursor-pointer"
                    >
                      <FileText className="w-4 h-4" />
                      <span>Reports</span>
                      <span className="ml-auto">
                        {reportsOpen
                          ? <ChevronDown className="w-3.5 h-3.5 opacity-60" />
                          : <ChevronRight className="w-3.5 h-3.5 opacity-60" />}
                      </span>
                    </SidebarMenuButton>
                    {reportsOpen && (
                      <div className="ml-4 mt-1 border-l border-sidebar-border/40 pl-3 space-y-0.5">
                        {reportsSubItems.map(item => (
                          <NavLink to={item.path} key={item.path}>
                            {({ isActive }) => (
                              <SidebarMenuButton isActive={isActive} tooltip={item.label} className="text-sm">
                                <item.icon className="w-3.5 h-3.5" />
                                <span>{item.label}</span>
                              </SidebarMenuButton>
                            )}
                          </NavLink>
                        ))}
                      </div>
                    )}
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroup>
            );
          }

          return section.items.length > 0 ? (
            <SidebarGroup key={idx}>
              <SidebarGroupLabel>{section.title}</SidebarGroupLabel>
              <SidebarMenu>
                {section.items.map((item) => (
                  <SidebarMenuItem key={item.path}>
                    <NavLink to={item.path}>
                      {({ isActive }) => (
                        <SidebarMenuButton
                          isActive={isActive}
                          tooltip={item.label}
                        >
                          <item.icon />
                          <span>{item.label}</span>
                        </SidebarMenuButton>
                      )}
                    </NavLink>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroup>
          ) : null;
        })}
      </SidebarContent>

      <SidebarFooter />
    </Sidebar>
  );
};

export default AppSidebar;
