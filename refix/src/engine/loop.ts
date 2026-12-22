export const STEP = 1 / 60;

/** Fixed-step simulation with an interpolated render pass. */
export class Loop {
  private last = 0;
  private acc = 0;
  private raf = 0;
  fps = 60;
  private step: (dt: number) => void;
  private draw: (alpha: number, dt: number) => void;
  constructor(step: (dt: number) => void, draw: (alpha: number, dt: number) => void) { this.step = step; this.draw = draw; }

  start() {
    this.last = performance.now();
    const tick = (now: number) => {
      this.raf = requestAnimationFrame(tick);
      this.advance(Math.min(0.1, (now - this.last) / 1000));
      this.last = now;
    };
    this.raf = requestAnimationFrame(tick);
  }
  stop() { cancelAnimationFrame(this.raf); }

  advance(dt: number, draw = true) {
    if (dt > 0) this.fps += (1 / dt - this.fps) * 0.05;
    this.acc += dt;
    while (this.acc >= STEP - 1e-9) { this.step(STEP); this.acc -= STEP; }
    if (draw) this.draw(Math.max(0, this.acc) / STEP, dt);
  }
}
