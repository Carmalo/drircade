// The one place every control scheme meets. The game only ever reads `input.state`.
import { Keyboard } from './keyboard.js';
import { Pad } from './gamepad.js';
import { Touch } from './touch.js';
import { clamp } from '../world/noise.js';
export class Input {
  constructor({ settings, save, menu, nav, press }) {
    this.settings = settings;
    this.save = save;
    this.menu = menu;
    this.nav = nav;
    this.press = press;
    this.capturing = null;
    this.source = 'keyboard';
    this.state = { steer: 0, gas: 0, brake: 0, drift: false, nitro: false };
    this.kb = new Keyboard(this);
    this.gp = new Pad(this);
    this.touch = new Touch(this);
    this.touchOn = false;
  }
  get pad() {
    return !!this.gp.get();
  }
  capture(cb) {
    this.capturing = 'key';
    this.cb = cb;
  }
  capturePad(cb) {
    this.capturing = 'pad';
    this.cb = cb;
  }
  cancelCapture() {
    this.capturing = null;
    this.cb = null;
  }
  captured(v) {
    const f = this.cb;
    this.cancelCapture();
    f?.(v);
  }
  showTouch(on) {
    if (this.touchOn !== on) {
      this.touchOn = on;
      this.touch.show(on);
    }
  }
  poll(dt) {
    const s = this.state,
      a = this.kb.poll(),
      b = this.gp.poll(dt),
      c = this.touchOn ? this.touch.poll() : null;
    s.steer = clamp(a.steer + b.steer + (c?.steer || 0), -1, 1);
    s.brake = Math.max(a.brake, b.brake, c?.brake || 0);
    s.gas = Math.max(a.gas, b.gas, c?.gas || 0);
    s.drift = a.drift || b.drift || !!c?.drift;
    s.nitro = a.nitro || b.nitro || !!c?.nitro;
    return s;
  }
  rumble(v) {
    if (this.source === 'pad') this.gp.rumble(v, v * 0.7, 90 + v * 160);
    else if (this.touchOn && this.settings().touch.haptics)
      try {
        navigator.vibrate?.(Math.round(12 + v * 45));
      } catch {}
  }
}
