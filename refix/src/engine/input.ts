/** Raw keyboard and mouse state. Meaning is decided by whoever listens. */
export class Input {
  private down = new Set<string>();
  onKey: (code: string, e: KeyboardEvent) => void = () => {};
  onMove: (dx: number, dy: number, x: number, y: number) => void = () => {};
  onButton: (button: number, pressed: boolean) => void = () => {};
  onWheel: (dir: number) => void = () => {};
  onLock: (locked: boolean) => void = () => {};
  buttons = new Set<number>();
  /** Walking stick on a touch screen, y down. */
  stick = { x: 0, y: 0 };
  /** Called with true when a finger is used, false for a real mouse or keyboard. */
  onKind: (touch: boolean) => void = () => {};
  /** On a phone a mouse (screen mirroring, a paired trackpad) counts as a finger. */
  phone = false;
  private el: HTMLElement;

  constructor(el: HTMLElement) {
    this.el = el;
    addEventListener('keydown', e => {
      if (/^(Key|Arrow|Digit)/.test(e.code)) this.onKind(false);
      if ((e.target as HTMLElement)?.matches?.('input, select')) return;
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code) && !document.body.classList.contains('menu')) e.preventDefault();
      if (!e.repeat) this.onKey(e.code, e);
      this.down.add(e.code);
    });
    addEventListener('keyup', e => this.down.delete(e.code));
    addEventListener('blur', () => { this.down.clear(); for (const b of [...this.buttons]) { this.buttons.delete(b); this.onButton(b, false); } });
    addEventListener('pointerdown', e => this.onKind(e.pointerType !== 'mouse'), { capture: true });
    addEventListener('pointermove', e => e.pointerType === 'mouse' && !this.phone && this.onMove(e.movementX, e.movementY, e.clientX, e.clientY));
    el.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || this.phone) return; this.buttons.add(e.button); this.onMove(0, 0, e.clientX, e.clientY); this.onButton(e.button, true); });
    addEventListener('pointerup', e => { if (e.pointerType === 'mouse' && this.buttons.delete(e.button)) this.onButton(e.button, false); });
    addEventListener('contextmenu', e => { if (!(e.target as HTMLElement)?.closest?.('a')) e.preventDefault(); });
    let acc = 0;
    el.addEventListener('wheel', e => { // trackpads send many small deltas, so count up to a notch
      e.preventDefault();
      acc += e.deltaMode ? e.deltaY * 30 : e.deltaY;
      while (Math.abs(acc) >= 40) { this.onWheel(Math.sign(acc)); acc -= Math.sign(acc) * 40; }
    }, { passive: false });
    document.addEventListener('pointerlockchange', () => this.onLock(this.locked));
  }
  get locked() { return document.pointerLockElement === this.el; }
  held(...codes: string[]) { return codes.some(c => this.down.has(c)); }
  axis(neg: string[], pos: string[]) { return (this.held(...pos) ? 1 : 0) - (this.held(...neg) ? 1 : 0); }
  async lock() {
    try { await (this.el.requestPointerLock() as unknown as Promise<void> | undefined); return true; } catch { return false; }
  }
  unlock() { if (this.locked) document.exitPointerLock(); }
}
