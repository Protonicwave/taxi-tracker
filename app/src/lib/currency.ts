/** GBP formatting helpers. Pure and unit-tested. */

const GBP_2DP = new Intl.NumberFormat('en-GB', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const GBP_WHOLE = new Intl.NumberFormat('en-GB', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/** `1234.5` -> `"£1,234.50"`. Always two decimals, magnitude only. */
export function formatGBP(amount: number): string {
  return `£${GBP_2DP.format(Math.abs(amount))}`;
}

/** `1234.5` -> `"1,234.50"`. The figure without the symbol, for split layouts. */
export function formatAmount(amount: number): string {
  return GBP_2DP.format(Math.abs(amount));
}

/** `1234.5` -> `"£1,235"`. Rounded to whole pounds, for compact figures. */
export function formatGBPWhole(amount: number): string {
  return `£${GBP_WHOLE.format(Math.round(Math.abs(amount)))}`;
}
