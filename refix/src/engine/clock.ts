export type Pace = 0 | 1 | 4;
/** Workshop time. At normal pace one real second is one minute. */
export class Clock {
  day = 1;
  minutes = 8 * 60;
  pace: Pace = 1;
  tick(dt: number) {
    this.minutes += dt * this.pace;
    while (this.minutes >= 1440) { this.minutes -= 1440; this.day++; }
  }
  get text() {
    const m = Math.floor(this.minutes);
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }
}
