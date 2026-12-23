import type { ReactNode } from 'react';
import { PAYMENT_META } from '@/domain/payment';
import type { PaymentMethod } from '@/domain/transaction';

/** One 24px grid and stroke for every line icon. Size comes from CSS. */
function LineIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const PaymentIcon = ({ method }: { method: PaymentMethod }) => (
  <LineIcon>
    <path d={PAYMENT_META[method].icon} />
  </LineIcon>
);

export const PreviousIcon = () => (
  <LineIcon>
    <path d="M15 5l-7 7 7 7" />
  </LineIcon>
);

export const NextIcon = () => (
  <LineIcon>
    <path d="M9 5l7 7-7 7" />
  </LineIcon>
);

export const CloseIcon = () => (
  <LineIcon>
    <path d="M6 6l12 12M18 6L6 18" />
  </LineIcon>
);

export const TickIcon = () => (
  <LineIcon>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </LineIcon>
);
