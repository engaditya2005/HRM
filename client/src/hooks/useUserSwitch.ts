import { useCallback, useMemo } from "react";
import { useAuthStore } from "../store/authStore";
import { ROLES } from "../constants/roles";

export const useUserSwitch = () => {
  const {
    user,
    originalUser,
    isSwitched,
    isSwitching,
    switchToUser,
    switchBack,
  } = useAuthStore();

  const canSwitchAccounts = useMemo(
    () => user?.role === ROLES.SUPER_ADMIN,
    [user?.role],
  );

  const switchTo = useCallback(
    async (targetUserId: string) => {
      if (!canSwitchAccounts || isSwitching) return false;
      await switchToUser(targetUserId);
      return true;
    },
    [canSwitchAccounts, isSwitching, switchToUser],
  );

  const switchToOriginal = useCallback(async () => {
    if (!isSwitched || isSwitching) return false;
    await switchBack();
    return true;
  }, [isSwitched, isSwitching, switchBack]);

  return {
    user,
    originalUser,
    isSwitched,
    isSwitching,
    canSwitchAccounts,
    switchTo,
    switchToOriginal,
  };
};
