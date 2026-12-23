import { useCallback, useRef } from 'react';
import { useQuickFares } from '@/data/quick-fares';
import { Keypad, type KeypadKey } from '@/ui/Keypad';
import { QuickFares } from './QuickFares';

interface AmountPadProps {
  /** The in-progress pennies string, for lighting the matching quick fare. */
  value: string;
  /** Pressed-key colour: the active category's accent. */
  accent: string;
  /** Must be stable, so the memoised keypad does not re-render per digit. */
  onKey: (key: KeypadKey) => void;
  /** Called with the picked quick fare's amount in GBP. */
  onPick: (amount: number) => void;
}

/**
 * The keypad and quick fares on one tray: the only way a fare's amount is
 * entered, whether adding it or editing it.
 */
export function AmountPad({ value, accent, onKey, onPick }: AmountPadProps) {
  // Defaults arrive at once while the stored presets load, so there is no
  // layout shift.
  const { amounts } = useQuickFares();

  // A press dims the tray behind it. The flag is toggled on the node directly
  // rather than held in state, which would re-render the tray twice per digit.
  const trayRef = useRef<HTMLDivElement | null>(null);
  const setBusy = useCallback((busy: boolean) => {
    trayRef.current?.classList.toggle('is-busy', busy);
  }, []);

  return (
    // className must stay constant or a render will wipe `is-busy` mid-press.
    <div ref={trayRef} className="keypad-tray console-tray">
      <Keypad onKey={onKey} accent={accent} onBusyChange={setBusy} />
      <QuickFares
        amounts={amounts}
        value={value}
        accent={accent}
        onPick={onPick}
        onBusyChange={setBusy}
      />
    </div>
  );
}
