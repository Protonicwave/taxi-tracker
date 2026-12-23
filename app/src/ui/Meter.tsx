import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { NextIcon, PreviousIcon } from './icons';
import { RollingAmount } from './RollingAmount';
import { useReveal } from './useReveal';

export interface MeterStep {
  readonly label: string;
  readonly disabled: boolean;
  readonly onStep: () => void;
}

interface MeterBase {
  /** The lit sign's words: which takings these are. */
  label: string;
  /** In GBP. */
  amount: number;
  /** The supporting line under the figure. */
  sub: ReactNode;
  /** Which figure this is, so its opening plays once per app open. */
  revealKey: string;
  /** Leaves the sign unlit until the figures land. */
  loading?: boolean;
}

/** Either the whole panel is a button, or it has arrows either side. */
type MeterProps = MeterBase &
  (
    | { onOpen: () => void }
    | {
        steps: { readonly previous: MeterStep; readonly next: MeterStep };
        /** Shown below the supporting line. */
        children: ReactNode;
      }
  );

/**
 * The takings panel: a black cab with its sign lit. When the app opens the sign
 * flickers on and the digits roll up to the total, and they roll again on every
 * change.
 */
export function Meter(props: MeterProps) {
  const { label, amount, sub, revealKey, loading = false } = props;
  const opening = useReveal(revealKey, !loading);
  const className = cn('meter', loading && 'is-loading', opening && 'is-opening');

  // Spans only, so the markup is valid inside the <button> variant.
  const sign = (
    <>
      <span className="meter-beam" aria-hidden="true" />
      <span className="meter-sign">{label}</span>
    </>
  );

  if ('onOpen' in props) {
    return (
      <button type="button" onClick={props.onOpen} className={cn(className, 'meter-tap')}>
        {sign}
        <span className="meter-row">
          <RollingAmount amount={amount} />
        </span>
        <span className="meter-sub">{sub}</span>
      </button>
    );
  }

  return (
    <section className={className} aria-label="Period total">
      {sign}
      <div className="meter-row">
        <StepButton step={props.steps.previous} icon={<PreviousIcon />} />
        <RollingAmount amount={amount} />
        <StepButton step={props.steps.next} icon={<NextIcon />} />
      </div>
      <p className="meter-sub">{sub}</p>
      {props.children}
    </section>
  );
}

function StepButton({ step, icon }: { step: MeterStep; icon: ReactNode }) {
  return (
    <button
      type="button"
      className="meter-step"
      aria-label={step.label}
      disabled={step.disabled}
      onClick={step.onStep}
    >
      <span>{icon}</span>
    </button>
  );
}
