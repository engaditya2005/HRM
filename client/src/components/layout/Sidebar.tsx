import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  UserCheck,
  CalendarOff,
  // Wallet,
  Building2,
  GitBranch,
  Briefcase,
  Award,
  Settings,
  UserCircle2,
  Clock,
  CalendarDays,
  Tag,
  Fingerprint,
  FileText,
} from "lucide-react";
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
  const { hasRole, hasPermission } = useAuthStore();
  const isSuperAdmin = hasRole(ROLES.SUPER_ADMIN);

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
            { icon: Settings, label: "Settings", path: "/settings" },
          ],
        },
        {
          title: "Reports",
          items: [
            { icon: FileText, label: "Attendance Report", path: "/reports/attendance" },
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
              ? [{ icon: Users, label: "Employees", path: "/employees" }]
              : []),
            ...(hasRole(ROLES.EMPLOYEE)
              ? [
                  {
                    icon: UserCircle2,
                    label: "My Profile",
                    path: "/my-profile",
                  },
                  { icon: UserCheck, label: "Attendance", path: "/attendance" },
                  { icon: CalendarOff, label: "Apply Leave", path: "/leave" },
                  {
                    icon: CalendarDays,
                    label: "My Roster",
                    path: "/my-roster",
                  },
                ]
              : []),
            ...(hasPermission("ATTENDANCE_VIEW")
              ? [{ icon: UserCheck, label: "Attendance", path: "/attendance" }]
              : []),
            ...(hasPermission("EMPLOYEE_VIEW")
              ? [
                  {
                    icon: Fingerprint,
                    label: "Biometric Enrollment",
                    path: APP_ROUTES.BIOMETRIC_ENROLLMENT,
                  },
                ]
              : []),
            ...(hasPermission("LEAVE_VIEW")
              ? [{ icon: CalendarOff, label: "Leave", path: "/leave" }]
              : []),
            ...(hasRole(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.BRANCH_ADMIN, ROLES.JUNIOR_ADMIN, ROLES.HR)
              ? [{ icon: Tag, label: "Leave Types", path: "/leave-types" }]
              : []),
            // { icon: Wallet, label: 'Payroll', path: '/payroll' },
          ],
        },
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
            ...(!hasRole(ROLES.SUPER_ADMIN) && hasPermission("ROLE_MANAGE")
              ? [{ icon: Users, label: "Admin Access", path: "/admin-access" }]
              : []),
            ...(hasRole(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.EMPLOYEE)
              ? [{ icon: Settings, label: "Settings", path: "/settings" }]
              : []),
          ],
        },
        {
          title: "Reports",
          items: [
            ...(hasPermission("ATTENDANCE_VIEW")
              ? [{ icon: FileText, label: "Attendance Report", path: "/reports/attendance" }]
              : []),
          ],
        },
      ];

  return (
    <Sidebar variant="inset">
      <SidebarHeader className="border-b border-sidebar-border/60 px-3 py-3">
        <div className="flex w-full min-h-10 items-center justify-start group-data-[collapsible=icon]:justify-center">
          <img
            src="/logo01.PNG"
            alt="FligoHR"
            draggable={false}
            className="h-10 w-full max-h-10 max-w-full object-contain object-left select-none group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:h-8 group-data-[collapsible=icon]:max-h-8 group-data-[collapsible=icon]:max-w-8"
          />
        </div>
      </SidebarHeader>

      <SidebarContent>
        {menuSections.map((section, idx) =>
          section.items.length > 0 ? (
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
          ) : null,
        )}
      </SidebarContent>

      <SidebarFooter />
    </Sidebar>
  );
};

export default AppSidebar;
