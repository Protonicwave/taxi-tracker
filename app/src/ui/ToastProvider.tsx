import type { ReactNode } from 'react';
import { Toast } from './Toast';
import { ToastContext } from './toast-context';
import { useToast } from './useToast';

/**
 * Must sit inside the positioned app shell so the toast floats above the tab
 * bar without scrolling with the content.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const { toast, show } = useToast();
  return (
    <ToastContext.Provider value={show}>
      {children}
      <Toast message={toast.message} visible={toast.visible} />
    </ToastContext.Provider>
  );
}
