import '@testing-library/jest-dom/vitest';

// The working-day rule (`lib/date`) is calendar arithmetic so that it survives
// the British Summer Time changeovers, and the tests proving that only mean
// anything in Europe/London. `vite.config.ts` pins `TZ` for the run; this is
// the guard that it actually took, so a run in another zone fails here with an
// explanation instead of quietly passing meaningless assertions.
const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
if (timeZone !== 'Europe/London') {
  throw new Error(
    `Tests must run in Europe/London, not ${timeZone}. ` +
      'It is set by `test.env.TZ` in vite.config.ts — check that it survived.',
  );
}
