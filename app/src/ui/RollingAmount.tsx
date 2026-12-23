import { useState, type CSSProperties } from 'react';
import { formatAmount, formatGBP } from '@/lib/currency';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

/**
 * A figure on taxi-meter drums: each digit is a strip of 0 to 9 that CSS slides
 * to its place. Characters are keyed from the right, so the pence drum stays the
 * pence drum when the total gains a digit. Screen readers get the plain amount.
 */
export function RollingAmount({ amount }: { amount: number }) {
  const characters = [...formatAmount(amount)].reverse();
  // Drums added later roll up from 0. Those present at mount show at once.
  const [initialLength] = useState(characters.length);

  return (
    <>
      <span className="sr-only">{formatGBP(amount)}</span>
      <span className="drums mono" aria-hidden="true">
        <span className="drum-pound drum-small">£</span>
        {characters
          .map((character, place) => {
            const size = place < 3 ? 'drum-small' : undefined;
            const digit = DIGITS.indexOf(character);
            if (digit === -1) {
              const kind = character === '.' ? 'drum-point' : 'drum-comma';
              return (
                <span key={`${String(place)}${character}`} className={`${kind} ${size ?? ''}`}>
                  {character}
                </span>
              );
            }
            return (
              <span key={place} className={`drum ${size ?? ''}`}>
                <span
                  className={place < initialLength ? 'drum-strip' : 'drum-strip is-new'}
                  data-digit={digit}
                  style={{ '--digit': digit, '--place': place } as CSSProperties}
                >
                  {DIGITS.map((value) => (
                    <span key={value}>{value}</span>
                  ))}
                </span>
              </span>
            );
          })
          .reverse()}
      </span>
    </>
  );
}
