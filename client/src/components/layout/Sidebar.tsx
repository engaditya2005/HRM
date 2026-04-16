import { NavLink } from 'react-router-dom';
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
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { APP_ROUTES } from '../../constants/routes';
import { ROLES } from '../../constants/roles';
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
} from '../ui/sidebar';

const AppSidebar = () => {
  const { hasRole } = useAuthStore();

  const menuSections = [
    {
      title: 'Main',
      items: [{ icon: LayoutDashboard, label: 'Dashboard', path: APP_ROUTES.DASHBOARD }],
    },
    {
      title: 'Workforce',
      items: [
        // Employees: only for ADMIN and below (NOT SUPER_ADMIN)
        ...(hasRole(ROLES.ADMIN, ROLES.JUNIOR_ADMIN, ROLES.BRANCH_ADMIN, ROLES.HR)
          ? [{ icon: Users, label: 'Employees', path: '/employees' }]
          : []),
        ...(hasRole(ROLES.EMPLOYEE)
          ? [
            { icon: UserCircle2, label: 'My Profile', path: '/my-profile' },
            { icon: CalendarDays, label: 'My Roster', path: '/my-roster' },
          ]
          : []),
        // Attendance & Leave: only for ADMIN and below (NOT SUPER_ADMIN)
        ...(hasRole(ROLES.ADMIN, ROLES.JUNIOR_ADMIN, ROLES.BRANCH_ADMIN, ROLES.HR, ROLES.EMPLOYEE)
          ? [
            { icon: UserCheck, label: 'Attendance', path: '/attendance' },
            { icon: CalendarOff, label: 'Leave', path: '/leave' },
          ]
          : []),
        // Leave Types: only Company Admin can manage
        ...(hasRole(ROLES.ADMIN)
          ? [{ icon: Tag, label: 'Leave Types', path: '/leave-types' }]
          : []),
        // { icon: Wallet, label: 'Payroll', path: '/payroll' },
      ],
    },
    {
      title: 'Scheduling',
      // Shifts & Roster: only for ADMIN and below (NOT SUPER_ADMIN)
      items: [
        ...(hasRole(ROLES.ADMIN, ROLES.JUNIOR_ADMIN, ROLES.BRANCH_ADMIN, ROLES.HR)
          ? [
            { icon: Clock, label: 'Shifts', path: '/shifts' },
            // { icon: Coffee, label: 'Break Shift', path: '/break-shift' },
            { icon: CalendarDays, label: 'Company Roster', path: '/roster' },
          ]
          : []),
      ],
    },
    {
      title: 'Organization',
      items: [
        ...(hasRole(ROLES.SUPER_ADMIN) ? [{ icon: Building2, label: 'Companies', path: APP_ROUTES.COMPANIES }] : []),
        ...(hasRole(ROLES.SUPER_ADMIN, ROLES.ADMIN)
          ? [{ icon: GitBranch, label: 'Branches', path: '/branches' }]
          : []),
        // Departments & Designations: NOT for SUPER_ADMIN
        ...(hasRole(ROLES.ADMIN, ROLES.HR, ROLES.BRANCH_ADMIN, ROLES.JUNIOR_ADMIN)
          ? [
            { icon: Briefcase, label: 'Departments', path: '/departments' },
            { icon: Award, label: 'Designations', path: '/designations' },
          ]
          : []),
      ],
    },
    {
      title: 'Administration',
      items: [
        ...(hasRole(ROLES.SUPER_ADMIN, ROLES.ADMIN)
          ? [{ icon: Users, label: 'Users', path: '/users' }]
          : []),
        // Settings: only for SUPER_ADMIN and EMPLOYEE
        ...(hasRole(ROLES.SUPER_ADMIN, ROLES.EMPLOYEE)
          ? [{ icon: Settings, label: 'Settings', path: '/settings' }]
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
                        <SidebarMenuButton isActive={isActive} tooltip={item.label}>
                          <item.icon />
                          <span>{item.label}</span>
                        </SidebarMenuButton>
                      )}
                    </NavLink>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroup>
          ) : null
        )}
      </SidebarContent>

      <SidebarFooter />
    </Sidebar>
  );
};

export default AppSidebar;
