import { useState } from 'react';
import { QuickFaresProvider } from '@/data/QuickFaresProvider';
import { TransactionsProvider } from '@/data/TransactionsProvider';
import { StatsScreen } from '@/features/stats/StatsScreen';
import { TodayScreen } from '@/features/trips/TodayScreen';
import { RevealProvider } from '@/ui/RevealProvider';
import { ToastProvider } from '@/ui/ToastProvider';
import { TabBar, type Tab } from './TabBar';

/**
 * The authenticated app: the two tabs. Sign-out lives inside the Settings
 * sheet behind each screen header's gear, not as a separate strip.
 *
 * This module is loaded lazily by `App` once the user is signed in. Because it
 * pulls in the Firestore-backed data layer and both screens, splitting it out
 * keeps that heavy chunk off the critical path — the sign-in shell paints from
 * a small bundle, and Firestore streams in only when it is actually needed.
 */
export default function AuthedApp() {
  const [tab, setTab] = useState<Tab>('today');

  return (
    <main className="app-canvas relative mx-auto flex h-full w-full max-w-[440px] flex-col">
      <ToastProvider>
        <TransactionsProvider>
          <QuickFaresProvider>
            <RevealProvider>
              <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-[18px] pt-1.5 pb-[96px]">
                {tab === 'today' ? <TodayScreen /> : <StatsScreen />}
              </div>
              <TabBar active={tab} onChange={setTab} />
            </RevealProvider>
          </QuickFaresProvider>
        </TransactionsProvider>
      </ToastProvider>
    </main>
  );
}
