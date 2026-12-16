import { useState } from 'react';
import { DayBoundaryProvider } from '@/data/DayBoundaryProvider';
import { QuickFaresProvider } from '@/data/QuickFaresProvider';
import { cn } from '@/lib/cn';
import { TransactionsProvider } from '@/data/TransactionsProvider';
import { CostsScreen } from '@/features/costs/CostsScreen';
import { StatsScreen } from '@/features/stats/StatsScreen';
import { TodayScreen } from '@/features/trips/TodayScreen';
import { RevealProvider } from '@/ui/RevealProvider';
import { ToastProvider } from '@/ui/ToastProvider';
import { TabBar, type Tab } from './TabBar';

/**
 * Lazily loaded by `App` after sign-in, keeping Firestore and both screens
 * off the sign-in critical path.
 */
export default function AuthedApp() {
  const [tab, setTab] = useState<Tab>('today');

  return (
    <main className="app-canvas relative mx-auto flex h-full w-full max-w-[440px] flex-col">
      <ToastProvider>
        <TransactionsProvider>
          <QuickFaresProvider>
            <DayBoundaryProvider>
              <RevealProvider>
                {/* `overflow-y-auto` is a short-viewport guard: the stack
                    normally fits exactly, but on a short screen the page
                    scrolls rather than crushing the keypad or calendar. */}
                <div
                  className={cn(
                    'min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-[18px] pt-1.5',
                    tab === 'today' ? 'today-frame' : 'stats-frame',
                  )}
                >
                  {tab === 'today' && <TodayScreen />}
                  {tab === 'stats' && <StatsScreen />}
                  {tab === 'costs' && <CostsScreen />}
                </div>
                <TabBar active={tab} onChange={setTab} />
              </RevealProvider>
            </DayBoundaryProvider>
          </QuickFaresProvider>
        </TransactionsProvider>
      </ToastProvider>
    </main>
  );
}
