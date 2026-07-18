import { createContext, useContext } from 'react';

export type ShowToast = (message: string) => void;

export const ToastContext = createContext<ShowToast | null>(null);

/** Returns a `show(message)` function to flash the app toast. */
export function useShowToast(): ShowToast {
  const show = useContext(ToastContext);
  if (show === null) {
    throw new Error('useShowToast must be used within a ToastProvider');
  }
  return show;
}
