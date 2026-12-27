// Keyboard -> shared actions. Every key can be remapped in Settings.
const MENU = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  Enter: 'ok',
  NumpadEnter: 'ok',
  Escape: 'back',
};
export class Keyboard {
  constructor(input) {
    this.down = new Set();
    this.state = { steer: 0, gas: 0, brake: 0, drift: false, nitro: false };
    const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName);
    addEventListener('keydown', e => {
      if (input.capturing === 'key') {
        e.preventDefault();
        e.stopPropagation();
        input.captured(e.code);
        return;
      }
      if (typing(e) && e.code !== 'Escape') return;
      if (input.menu()) {
        const n = MENU[e.code];
        if (n && !(e.repeat && (n === 'ok' || n === 'back'))) {
          e.preventDefault();
          input.nav(n);
        }
        return;
      }
      const a = this.action(e.code);
      if (a) {
        e.preventDefault();
        if (!e.repeat) {
          this.down.add(e.code);
          input.source = 'keyboard';
          if (['camera', 'reset', 'pause'].includes(a)) input.press(a);
        }
      }
    });
    addEventListener('keyup', e => this.down.delete(e.code));
    addEventListener('blur', () => this.down.clear());
    this.keys = () => input.settings().keys;
  }
  action(code) {
    const k = this.keys();
    for (const a in k) if (k[a].includes(code)) return a;
    return null;
  }
  poll() {
    const k = this.keys(),
      on = a => k[a]?.some(c => this.down.has(c));
    const s = this.state;
    s.steer = (on('left') ? 1 : 0) - (on('right') ? 1 : 0);
    s.gas = on('gas') ? 1 : 0;
    s.brake = on('brake') ? 1 : 0;
    s.drift = !!on('drift');
    s.nitro = !!on('nitro');
    return s;
  }
}
