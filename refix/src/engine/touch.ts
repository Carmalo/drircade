// Fingers. On your feet: left side walks, right side looks, a tap uses what you tap.
// At the bench: one finger works or slides the view, two zoom and tilt.

export interface TouchHooks {
  /** What fingers do right now, or null while a menu is open. */
  mode(): 'walk' | 'bench' | null;
  look(dx: number, dy: number): void;
  tap(x: number, y: number): void;
  /** Returns true if the finger landed on something to work on. */
  grab(x: number, y: number): boolean;
  work(dx: number, dy: number, x: number, y: number): void;
  letGo(): void;
  /** Whether tapping what was just grabbed changes nothing, so a second tap can mean zoom. */
  still(): boolean;
  slide(dx: number, dy: number): void;
  zoom(ratio: number): void;
  tilt(dx: number, dy: number): void;
  closeUp(x: number, y: number): void;
}
interface Finger { id: number; job: 'stick' | 'look' | 'work' | 'view'; x: number; y: number; x0: number; y0: number; at: number; far: boolean }

const REACH = 52, TAP_PX = 12, TAP_MS = 280;

export class Touch {
  /** Walking stick, -1 to 1 each way. y points down the screen. */
  readonly stick = { x: 0, y: 0 };
  readonly el: HTMLElement;
  private knob: HTMLElement;
  private f: Finger[] = [];
  private on: TouchHooks;
  private pair: { d: number; cx: number; cy: number; kind: 'zoom' | 'tilt' | null } | null = null;
  /** Treat a mouse as a finger too. */
  mouse = false;
  private last = { x: 0, y: 0, at: -1e9 };

  constructor(stage: HTMLElement, root: HTMLElement, on: TouchHooks) {
    this.on = on;
    this.el = document.createElement('div'); this.el.id = 'stick'; this.knob = document.createElement('i'); this.el.append(this.knob); root.append(this.el);
    const mine = (e: PointerEvent) => e.pointerType !== 'mouse' || this.mouse;
    stage.addEventListener('pointerdown', e => { if (mine(e)) { e.preventDefault(); try { stage.setPointerCapture(e.pointerId); } catch { /* already gone */ } this.down(e); } });
    stage.addEventListener('pointermove', e => { if (mine(e)) this.move(e); });
    for (const n of ['pointerup', 'pointercancel'] as const) stage.addEventListener(n, e => { if (mine(e)) this.up(e, n === 'pointercancel'); });
    // Safari scrolls and zooms the page from touch events unless told not to
    for (const n of ['touchstart', 'touchmove', 'gesturestart']) stage.addEventListener(n, e => e.preventDefault(), { passive: false });
  }

  /** Forget every finger, when a menu opens or the page loses focus. */
  clear() { if (this.f.some(q => q.job === 'work')) this.on.letGo(); this.f = []; this.pair = null; this.rest(); }
  private rest() { this.stick.x = this.stick.y = 0; this.el.classList.remove('on'); }

  private down(e: PointerEvent) {
    const mode = this.on.mode(), x = e.clientX, y = e.clientY; if (!mode) return;
    this.f = this.f.filter(q => q.id !== e.pointerId);
    let job: Finger['job'];
    if (mode === 'walk') job = x < innerWidth * 0.42 && !this.f.some(q => q.job === 'stick') ? 'stick' : 'look';
    else if (this.f.length) { if (this.f.some(q => q.job === 'work')) return; job = 'view'; }
    else job = this.on.grab(x, y) ? 'work' : 'view';
    this.f.push({ id: e.pointerId, job, x, y, x0: x, y0: y, at: e.timeStamp, far: false });
    if (job === 'stick') { this.el.style.transform = `translate(${x}px, ${y}px)`; this.knob.style.transform = ''; this.el.classList.add('on'); }
    this.pair = null;
  }

  private move(e: PointerEvent) {
    const q = this.f.find(p => p.id === e.pointerId); if (!q) return;
    const dx = e.clientX - q.x, dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY;
    if (Math.hypot(q.x - q.x0, q.y - q.y0) > TAP_PX) q.far = true;
    if (q.job === 'stick') {
      let ox = q.x - q.x0, oy = q.y - q.y0; const d = Math.hypot(ox, oy);
      if (d > REACH) { ox *= REACH / d; oy *= REACH / d; }
      const k = d < 8 ? 0 : 1; this.stick.x = ox / REACH * k; this.stick.y = oy / REACH * k;
      this.knob.style.transform = `translate(${ox}px, ${oy}px)`;
    } else if (q.job === 'look') this.on.look(dx, dy);
    else if (q.job === 'work') this.on.work(dx, dy, q.x, q.y);
    else {
      const v = this.f.filter(p => p.job === 'view');
      if (v.length < 2) { if (q.far) this.on.slide(dx, dy); return; }
      const [a, b] = v, d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      const p = this.pair ??= { d, cx, cy, kind: null };
      // The first clear movement decides what two fingers mean until one lifts
      if (!p.kind) { const pinch = Math.abs(d - p.d), shift = Math.hypot(cx - p.cx, cy - p.cy); if (Math.max(pinch, shift) < 14) return; p.kind = pinch > shift ? 'zoom' : 'tilt'; p.d = d; p.cx = cx; p.cy = cy; return; }
      if (p.kind === 'zoom') { if (d > 10) this.on.zoom(p.d / d); } else this.on.tilt(cx - p.cx, cy - p.cy);
      p.d = d; p.cx = cx; p.cy = cy;
    }
  }

  private up(e: PointerEvent, lost: boolean) {
    const q = this.f.find(p => p.id === e.pointerId); if (!q) return;
    const alone = this.f.length === 1; this.f = this.f.filter(p => p !== q); this.pair = null;
    if (q.job === 'stick') this.rest();
    const still = q.job !== 'work' || this.on.still();
    if (q.job === 'work') this.on.letGo();
    if (!still) { this.last.at = -1e9; return; }
    if (lost || q.far || e.timeStamp - q.at > TAP_MS || !this.on.mode()) return;
    if (this.on.mode() === 'walk') { if (q.job !== 'stick' || !this.f.length) this.on.tap(q.x, q.y); return; }
    if (!alone) return;
    if (e.timeStamp - this.last.at < 320 && Math.hypot(q.x - this.last.x, q.y - this.last.y) < 26) { this.last.at = -1e9; this.on.closeUp(q.x, q.y); }
    else this.last = { x: q.x, y: q.y, at: e.timeStamp };
  }
}

/** The same advice, said for fingers. */
const WORDS: [RegExp, string][] = [
  [/Look at the bench, press R to pick the phone up and take it/, 'Look at the bench, tap Take phone, and carry it'],
  [/Look at the bench and press E to work on the phone\./, 'Tap the bench to work on the phone.'],
  [/ U switches the phone on in your hand\./, ' Tap Use phone to switch it on.'], [/ \(F\)/, ''], [/ R picks the phone up$/, ''], [/Work at the bench\.$/, 'Work at the bench'],
  [/Press Tab and have/, 'Open your bag and have'], [/ in your bag, press Tab\./, ' in your bag.'], [/ \(T\)/, ''],
  [/\. Click to pick up/, '. Tap to pick up'], [/Scroll, or press Q and E, to rotate it\./, 'Use the turn buttons to rotate it.'],
];
export const forFingers = (t: string) => WORDS.reduce((s, [a, b]) => s.replace(a, b), t);
