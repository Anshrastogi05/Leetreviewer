import { useState, useCallback, useRef } from "react";
import type { ToastState, ToastType } from "./types";

interface UseToastReturn {
  toast:     ToastState;
  showToast: (message: string, type?: ToastType) => void;
}

export function useToast(): UseToastReturn {
  const [toast, setToast] = useState<ToastState>({
    message: "",
    type:    "error",
    visible: false,
  });

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string, type: ToastType = "error") => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast({ message, type, visible: true });
    timerRef.current = setTimeout(
      () => setToast((t) => ({ ...t, visible: false })),
      3500
    );
  }, []);

  return { toast, showToast };
}

