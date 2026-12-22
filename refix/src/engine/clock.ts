export type Pace = 0 | 1 | 4;
/** Game minutes per real second at normal pace: 8:00 to midnight takes about 40 minutes. */
export const RATE = 0.4;

/** The day only turns over when you sleep, so minutes can run past midnight. */
export class Clock {
  day = 1;
  minutes = 8 * 60;
  pace: Pace = 1;
  tick(dt: number) { const m = dt * this.pace * RATE; this.minutes += m; return m; }
  get text() {
    const m = Math.floor(this.minutes) % 1440;
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }
}
