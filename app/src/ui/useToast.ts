import { useCallback, useEffect, useRef, useState } from 'react';

interface ToastState {
  message: string;
  visible: boolean;
}

const VISIBLE_MS = 1400;

/** Manages a single transient toast: call `show(message)` to flash it. */
export function useToast() {
  const [toast, setToast] = useState<ToastState>({ message: '', visible: false });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((message: string) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ message, visible: true });
    timer.current = setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, VISIBLE_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  return { toast, show };
}
