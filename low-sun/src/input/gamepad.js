// Gamepad -> shared actions: analogue stick and triggers, rumble where the browser supports it, and menu navigation.
import { clamp } from '../world/noise.js';
export class Pad {
  constructor(input) {
    this.input = input;
    this.prev = [];
    this.state = { steer: 0, gas: 0, brake: 0, drift: false, nitro: false };
    this.navT = 0;
    this.stick = null;
  }
  get() {
    try {
      return (
        [...(navigator.getGamepads?.() || [])].find(p => p && p.connected && p.buttons.length > 9) || null
      );
    } catch {
      return null;
    }
  }
  poll(dt) {
    const p = (this.pad = this.get()),
      s = this.state;
    if (!p) {
      s.steer = s.gas = s.brake = 0;
      s.drift = s.nitro = false;
      return s;
    }
    const v = i => p.buttons[i]?.value || 0,
      b = this.input.settings().pad,
      edge = i => p.buttons[i]?.pressed && !this.prev[i];
    if (this.input.capturing === 'pad') {
      const i = p.buttons.findIndex((x, i) => x.pressed && !this.prev[i]);
      this.prev = p.buttons.map(x => x.pressed);
      if (i >= 0) this.input.captured(i);
      return s;
    }
    const ax = p.axes[0] || 0,
      dz = 0.12,
      a = Math.abs(ax) < dz ? 0 : Math.sign(ax) * Math.pow((Math.abs(ax) - dz) / (1 - dz), 1.35);
    if (this.input.menu()) {
      const ay = p.axes[1] || 0,
        dir =
          edge(12) || ay < -0.6
            ? 'up'
            : edge(13) || ay > 0.6
              ? 'down'
              : edge(14) || ax < -0.6
                ? 'left'
                : edge(15) || ax > 0.6
                  ? 'right'
                  : null;
      this.navT -= dt;
      if (dir && (dir !== this.stick || this.navT <= 0)) {
        this.navT = dir !== this.stick ? 0.38 : 0.13;
        this.stick = dir;
        this.input.nav(dir);
      } else if (!dir) this.stick = null;
      if (edge(0)) this.input.nav('ok');
      if (edge(1)) this.input.nav('back');
      s.steer = s.gas = s.brake = 0;
      s.drift = s.nitro = false;
    } else {
      s.steer = -clamp(a + (v(15) - v(14)), -1, 1);
      s.gas = v(b.gas);
      s.brake = v(b.brake);
      s.drift = v(b.drift) > 0.5;
      s.nitro = v(b.nitro) > 0.5;
      for (const k of ['camera', 'reset', 'pause']) if (edge(b[k])) this.input.press(k);
      if (Math.abs(a) > 0.2 || s.gas > 0.1) this.input.source = 'pad';
    }
    this.prev = p.buttons.map(x => x.pressed);
    return s;
  }
  rumble(strong, weak, ms) {
    const a = this.pad?.vibrationActuator;
    try {
      a?.playEffect?.('dual-rumble', {
        duration: ms,
        strongMagnitude: clamp(strong, 0, 1),
        weakMagnitude: clamp(weak, 0, 1),
      })?.catch?.(() => {});
    } catch {}
  }
}
