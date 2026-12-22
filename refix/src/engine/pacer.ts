/** How far the picture may be eased when the machine can't keep up. */
export const EASE = [{ scale: 1, effects: true }, { scale: 0.82, effects: true }, { scale: 0.68, effects: true }, { scale: 0.68, effects: false }];

/**
 * Watches frame times and says which EASE step to use. It only ever steps down, one at a time,
 * and takes the step back for good if it didn't help (a browser held at 30 fps, say).
 */
export class Pacer {
  level = 0;
  private times: number[] = [];
  private before = 0;
  private settled = false;

  reset() { this.level = 0; this.times = []; this.before = 0; this.settled = false; }

  /** Feed one frame. Returns true when `level` changed. */
  feed(ms: number): boolean {
    if (this.settled || ms <= 0 || ms >= 100) return false; // a pause or a hidden tab
    this.times.push(ms);
    if (this.times.length < 100) return false;
    const typical = this.times.slice(20).sort((a, b) => a - b)[40]; // the first few carry the switch itself
    this.times = [];
    if (this.before && typical > this.before * 0.93) { this.level--; this.settled = true; return true; }
    if (typical < 20.5) { this.settled = this.before > 0; this.before = 0; return false; }
    if (this.level === EASE.length - 1) { this.settled = true; return false; }
    this.before = typical; this.level++;
    return true;
  }
}
