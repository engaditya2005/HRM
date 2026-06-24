import { Users, ArrowLeft, Settings2, LogOut, Fingerprint } from 'lucide-react';
import { useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { APP_ROUTES } from '../../constants/routes';
import { ROLES } from '../../constants/roles';
import UserSwitchModal from '../UserSwitchModal';
import { useUserSwitch } from '../../hooks/useUserSwitch';
import { SidebarTrigger } from '../ui/sidebar';
import { Separator } from '../ui/separator';
import { Avatar, AvatarFallback } from '../ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';

const AppHeader = () => {
  const { logout, hasPermission } = useAuthStore();
  const {
    user,
    isSwitched,
    originalUser,
    canSwitchAccounts,
    switchToOriginal,
  } = useUserSwitch();
  const navigate = useNavigate();
  const [showSwitchModal, setShowSwitchModal] = useState(false);
  const roleLabel =
    user?.roleLabel ||
    (user?.role === ROLES.JUNIOR_ADMIN ? 'BRANCH ADMIN' : user?.role?.replace(/_/g, ' '));
  const companyName = typeof user?.company === 'string' ? '' : user?.company?.name;
  const branchName = typeof user?.branch === 'string' ? '' : user?.branch?.name;
  const dashboardTitle =
    user?.role === ROLES.SUPER_ADMIN
      ? 'Super Admin Dashboard'
      : user?.role === ROLES.ADMIN
        ? companyName || 'Company Admin Dashboard'
        : user?.role === ROLES.JUNIOR_ADMIN || user?.role === ROLES.BRANCH_ADMIN
          ? user?.roleLabel || branchName || 'Branch Admin Dashboard'
          : user?.role === ROLES.HR
            ? 'HR Dashboard'
            : user?.role === ROLES.EMPLOYEE
              ? 'Employee Dashboard'
              : '';

  const handleLogout = async () => {
    await logout();
    navigate(APP_ROUTES.LOGIN);
  };

  const handleSwitchBack = async () => {
    try {
      const switched = await switchToOriginal();
      if (!switched) return;
      navigate('/');
      toast.success('Switched back to your account', { duration: 500 });
    } catch {
      toast.error('Failed to switch back');
    }
  };

  return (
    <header className="supports-backdrop-filter:bg-background/60 sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background/95 px-4 backdrop-blur">
      {/* Left */}
      <div className="flex items-center gap-2 flex-1">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-2 h-4" />

        {dashboardTitle && (
          <div className="flex flex-col min-w-0 max-w-[260px] leading-tight">
            <div className="flex items-center gap-2 min-w-0">
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{dashboardTitle}</p>
              {roleLabel && (
                <Badge variant="secondary" className="mt-0.5 text-[10px] px-1.5 py-0 h-4 shrink-0">
                  {roleLabel}
                </Badge>
              )}
            </div>
            <p className="text-xs text-slate-500 truncate">
              {user?.name}
              {user?.email ? ` • ${user.email}` : ''}
            </p>
          </div>
        )}

        {/* Switched indicator */}
        {isSwitched && (
          <div className="flex items-center gap-2 px-2.5 py-1 bg-amber-500/10 border border-amber-500/20 rounded-md">
            <ArrowLeft className="w-3.5 h-3.5 text-amber-400" />
            <button
              onClick={handleSwitchBack}
              className="text-xs font-medium text-amber-400 hover:text-amber-300 transition-colors"
            >
              Switch Back to {originalUser?.name}
            </button>
          </div>
        )}
      </div>

      {/* Right */}
      <div className="flex items-center gap-2">
        {/* Notifications */}
        {/*
        <Button variant="ghost" size="icon" className="relative h-9 w-9">
          <Bell className="h-4 w-4" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full ring-2 ring-background animate-pulse" />
        </Button>
        */}

        <Separator orientation="vertical" className="h-6" />

        {/* User dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="rounded-full h-9 w-9 p-0 hover:scale-105 transition-transform">
              <Avatar className="h-9 w-9 rounded-full">
                <AvatarFallback className="rounded-full bg-linear-to-br from-teal-400 via-emerald-500 to-green-500 text-white font-bold text-sm">
                  {user?.name.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col gap-1">
                {isSwitched && (
                  <div className="mb-1 p-1.5 bg-amber-500/10 border border-amber-500/20 rounded text-xs text-amber-400 flex items-center gap-1">
                    <Users className="w-3 h-3" />
                    Switched to {user?.name}
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <Avatar className="h-10 w-10 rounded-lg">
                    <AvatarFallback className="rounded-lg bg-linear-to-br from-teal-400 via-emerald-500 to-green-500 text-white font-bold">
                      {user?.name.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">{user?.name}</p>
                    <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
                    <Badge variant="secondary" className="mt-0.5 text-[10px] px-1.5 py-0 h-4">
                      {roleLabel}
                      {isSwitched && ' (Switched)'}
                    </Badge>
                  </div>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {canSwitchAccounts && (
              <DropdownMenuItem onClick={() => setShowSwitchModal(true)}>
                <Users className="w-4 h-4" />
                Switch Account
              </DropdownMenuItem>
            )}
            {isSwitched && (
              <DropdownMenuItem
                onClick={handleSwitchBack}
                className="text-amber-500"
              >
                <ArrowLeft className="w-4 h-4" />
                Switch Back to {originalUser?.name}
              </DropdownMenuItem>
            )}
            {user?.role !== ROLES.SUPER_ADMIN && hasPermission("ROLE_MANAGE") ? (
              <DropdownMenuItem onClick={() => navigate(APP_ROUTES.ADMIN_ACCESS)}>
                <Users className="w-4 h-4" />
                Admin Access
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem onClick={() => navigate(APP_ROUTES.SETTINGS)}>
              <Settings2 className="w-4 h-4" />
              Profile Settings
            </DropdownMenuItem>
            {user?.role !== ROLES.SUPER_ADMIN && hasPermission("EMPLOYEE_VIEW") && (
              <DropdownMenuItem onClick={() => navigate(APP_ROUTES.BIOMETRIC_ENROLLMENT)}>
                <Fingerprint className="w-4 h-4" />
                Biometric Enrollment
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:text-destructive">
              <LogOut className="w-4 h-4" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <UserSwitchModal isOpen={showSwitchModal} onClose={() => setShowSwitchModal(false)} />
    </header>
  );
};

export default AppHeader;
