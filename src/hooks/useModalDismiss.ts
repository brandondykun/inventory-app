import { useRouter } from "expo-router";
import { useCallback } from "react";

/**
 * Dismiss behaviour shared by the modal close controls (the header
 * `ModalCloseButton` and the `FloatingCloseButton`): pop back when there's
 * history, otherwise replace to the root — the latter covers deep links that
 * open a modal with no screen behind it.
 */
export function useModalDismiss(): () => void {
  const router = useRouter();

  return useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, [router]);
}
