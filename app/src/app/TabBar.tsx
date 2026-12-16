import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type Tab = 'today' | 'stats' | 'costs';

interface TabDef {
  id: Tab;
  label: string;
  icon: ReactNode;
}

const TABS: readonly TabDef[] = [
  {
    id: 'today',
    label: 'Today',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1}>
        <rect x="3" y="11" width="18" height="7" rx="2" />
        <path d="M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11" />
        <circle cx="7.5" cy="14.5" r="1" />
        <circle cx="16.5" cy="14.5" r="1" />
      </svg>
    ),
  },
  {
    id: 'stats',
    label: 'Stats',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1}>
        <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
      </svg>
    ),
  },
  {
    id: 'costs',
    label: 'Costs',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1}>
        <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
        <path d="M9 8h6M9 12h6M9 16h3" />
      </svg>
    ),
  },
];

interface TabBarProps {
  active: Tab;
  onChange: (tab: Tab) => void;
}

export function TabBar({ active, onChange }: TabBarProps) {
  return (
    <nav
      aria-label="Primary"
      className="tab-bar absolute inset-x-0 bottom-0 z-30 flex pt-[9px] pb-[max(24px,env(safe-area-inset-bottom))]"
    >
      {TABS.map((tab) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            aria-current={isActive ? 'page' : undefined}
            onClick={() => onChange(tab.id)}
            className={cn(
              'relative flex flex-1 flex-col items-center gap-1 p-0.5 text-[11px] font-[650]',
              isActive ? 'text-amber' : 'text-muted',
            )}
          >
            {isActive && (
              <span
                aria-hidden="true"
                className="absolute -top-[9px] h-[3px] w-[26px] rounded-full bg-amber"
              />
            )}
            <span className="[&>svg]:h-[23px] [&>svg]:w-[23px]">{tab.icon}</span>
            {tab.label}
          </button>
        );
      })}
    </nav>
  );
}
