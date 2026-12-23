// What runs on the phone, and what can go wrong with it. Rules only, no rendering.

export type SoftFault = 'virus' | 'full' | 'drain' | 'bootloop' | 'outdated' | 'locked' | 'silent' | 'airplane' | 'dim' | 'jailbreak';
export const SOFT_FAULTS: SoftFault[] = ['virus', 'full', 'drain', 'bootloop', 'outdated', 'locked', 'silent', 'airplane', 'dim', 'jailbreak'];
export type Pile = 'photos' | 'videos' | 'apps' | 'downloads' | 'cache' | 'system';
export interface App { name: string; size: number; /** Percent of battery an hour. */ use: number; bad?: boolean; hog?: boolean }

export interface Soft {
  ver: number; latest: number;
  /** The version is so old that things stopped working. */
  old: boolean;
  /** Restarts at the logo for ever. */
  loop: boolean;
  bugs: number;
  cap: number; files: Record<Pile, number>;
  apps: App[];
  silent: boolean; air: boolean; dim: boolean; locked: boolean;
  /** Reported stolen. You only find out by checking the receipt. */
  stolen: boolean; checked: boolean;
  backup: boolean;
  /** Reinstalled, and the owner's things are not back on it. */
  wiped: boolean;
  jail: boolean; wantJail: boolean;
  shield: boolean; snooped: boolean;
  theme: number;
}

const HOGS = ['Torch Ultra', 'Step Counter 24/7', 'Weather Everywhere', 'Ringtone Factory'], BAD = ['Free Coins 4000', 'Battery Doctor X', 'Prize Wheel', 'PDF Reader Pro Free'];
const gb = (n: number) => Math.round(n * 10) / 10;

export function newSoft(faults: string[] = [], stolen = false, r: () => number = Math.random): Soft {
  const has = (f: SoftFault) => faults.includes(f), full = has('full'), pick = <T>(a: T[]) => a[Math.min(a.length - 1, Math.floor(r() * a.length))];
  const apps: App[] = [{ name: 'Chatter', size: 1.4, use: 3 }, { name: 'Banco Norte', size: 0.3, use: 1 }, { name: 'Tram Times', size: 0.2, use: 1 }, { name: 'Loop Music', size: 2.6, use: 4 }];
  if (has('drain')) apps.push({ name: pick(HOGS), size: 0.4, use: 27 + Math.floor(r() * 9), hog: true });
  if (has('virus')) apps.push({ name: pick(BAD), size: 0.1, use: 9, bad: true });
  const old = has('outdated');
  const f: Soft = {
    ver: old ? 9 : 12, latest: 14, old, loop: has('bootloop'), bugs: has('virus') ? 2 + Math.floor(r() * 5) : 0, cap: 64,
    files: { photos: gb(11 + r() * 4), videos: gb(8 + r() * 3), apps: gb(6 + r() * 2), downloads: full ? gb(9 + r() * 2) : gb(1 + r()), cache: full ? 0 : gb(1.5 + r() * 2), system: 12 }, apps,
    silent: has('silent'), air: has('airplane'), dim: has('dim'), locked: has('locked'), stolen: has('locked') && stolen, checked: false,
    backup: false, wiped: false, jail: false, wantJail: has('jailbreak'), shield: false, snooped: false, theme: 0,
  };
  if (full) f.files.cache = gb(f.cap - 0.4 - used(f)); // junk, right up to the edge
  return f;
}

export const used = (f: Soft) => gb(Object.values(f.files).reduce((a, b) => a + b, 0));
export const free = (f: Soft) => gb(f.cap - used(f));

export interface Todo { id: SoftFault | 'restore'; /** What a bench test says. */ sign: string; /** What to do about it. */ fix: string }
/** Everything still wrong with the software, worst first. */
export function todo(f: Soft): Todo[] {
  const out: Todo[] = [], add = (id: Todo['id'], sign: string, fix: string) => out.push({ id, sign, fix });
  if (f.loop) add('bootloop', 'Stuck on the logo, restarts over and over', 'Device link on the computer: back it up, reinstall the system, then restore the backup.');
  if (f.locked) add('locked', 'Asks for a passcode', 'Device link on the computer: check the receipt, then remove the lock.');
  if (f.wiped && f.backup) add('restore', 'Empty. Their things are still in your backup', 'Device link on the computer: restore the backup.');
  if (f.bugs) add('virus', 'Pop-ups everywhere', 'Scan it with Device link on the computer, or use the phone and install Shield.');
  if (free(f) < 3) add('full', `${Math.round((used(f) / f.cap) * 100)}% full, very slow`, 'Clean the disk with Device link, or use the phone and empty the cache and downloads.');
  if (f.apps.some(a => a.hog)) add('drain', 'Something eats the battery in the background', 'Use the phone: open Apps and look at what uses the battery.');
  if (f.old) add('outdated', `System ${f.ver} is too old, apps won't open`, 'Update the system, on the phone or with Device link. It needs 5 GB free.');
  if (f.silent) add('silent', 'Silent mode is on', 'Use the phone: turn silent mode off in Settings.');
  if (f.air) add('airplane', 'No signal, airplane mode is on', 'Use the phone: turn airplane mode off in Settings.');
  if (f.dim) add('dim', 'So dark you can barely see it', 'Use the phone: turn the brightness up in Settings.');
  if (f.wantJail && !f.jail) add('jailbreak', 'Fine. They want it jailbroken', 'Device link on the computer: back it up, then jailbreak it.');
  return out;
}

/** Things the customer won't be happy about. [line, share of the price, stars] */
export function grudges(f: Soft): [string, number, number][] {
  const out: [string, number, number][] = [];
  if (f.wiped) out.push(['All their photos are gone', 0.5, 2.5]);
  if (f.jail && !f.wantJail) out.push(['Jailbroken without asking', 0.25, 1.5]);
  if (f.snooped) out.push(['You went through their photos', 0.15, 1.5]);
  return out;
}

export type Op = 'backup' | 'scan' | 'clean' | 'update' | 'reinstall' | 'restore' | 'receipt' | 'unlock';
export const OPS: Record<Op, { name: string; busy: string; secs: number; /** Game minutes. */ takes: number; about: string }> = {
  backup: { name: 'Back up', busy: 'Copying everything to the computer', secs: 2.2, takes: 12, about: 'A copy of their photos, apps and messages. Do this before anything risky.' },
  scan: { name: 'Scan for viruses', busy: 'Checking every app and file', secs: 2.4, takes: 9, about: 'Finds malware and removes it.' },
  clean: { name: 'Clean the disk', busy: 'Clearing cache and old downloads', secs: 1.8, takes: 6, about: 'Empties the cache and old downloads. Photos and videos stay.' },
  update: { name: 'Update the system', busy: 'Installing the newest system', secs: 2.8, takes: 18, about: 'Needs 5 GB free. Removes a jailbreak.' },
  reinstall: { name: 'Reinstall the system', busy: 'Writing a clean system', secs: 3, takes: 22, about: 'Fixes almost any software problem, and deletes everything on the phone.' },
  restore: { name: 'Restore the backup', busy: 'Putting their things back', secs: 2.2, takes: 12, about: 'Puts photos, apps and messages back after a reinstall.' },
  receipt: { name: 'Check the receipt', busy: 'Looking up the serial number', secs: 1.4, takes: 4, about: 'Is this really their phone?' },
  unlock: { name: 'Remove the lock', busy: 'Clearing the passcode', secs: 2, takes: 8, about: 'Keeps everything on the phone.' },
};

/** Why an operation can't run right now, or null. */
export function opBlock(f: Soft, op: Op): string | null {
  if (op === 'receipt') return f.checked ? 'Already checked.' : null;
  if (op === 'unlock') return !f.locked ? 'It isn\'t locked.' : !f.checked ? 'Check the receipt first.' : f.stolen ? 'This phone was reported stolen.' : null;
  if (f.locked) return 'It\'s locked. Deal with the passcode first.';
  if (op === 'restore') return !f.backup ? 'There is no backup.' : !f.wiped ? 'Nothing is missing on the phone.' : null;
  if (op === 'backup') return f.wiped ? 'There is nothing left on it to copy.' : f.backup ? 'You already have a backup.' : null;
  if (op === 'reinstall') return null;
  if (f.loop) return 'It never gets past the logo.';
  if (op === 'update') return f.ver >= f.latest ? `Already on ${f.latest}, the newest.` : free(f) < 5 ? `Needs 5 GB free. There is ${free(f)} GB.` : null;
  return null;
}
/** Does the work and says what came of it. */
export function run(f: Soft, op: Op): string {
  if (op === 'backup') { f.backup = true; return 'Backup saved on the computer.'; }
  if (op === 'scan') { const n = f.bugs; purge(f); return n ? `${n} threats found and removed.` : 'No threats found.'; }
  if (op === 'clean') { const n = gb(f.files.cache + f.files.downloads - 0.4); f.files.cache = 0.2; f.files.downloads = 0.2; return n > 0.5 ? `${n} GB freed. ${free(f)} GB free now.` : 'Already clean.'; }
  if (op === 'update') { const j = f.jail; f.ver = f.latest; f.old = f.jail = false; return `Now on system ${f.latest}.${j ? ' The jailbreak is gone.' : ''}`; }
  if (op === 'reinstall') {
    f.ver = f.latest; f.old = f.loop = f.jail = f.silent = f.air = f.dim = f.shield = false; f.bugs = 0; f.theme = 0;
    f.apps = f.apps.filter(a => !a.bad && !a.hog); f.wiped = true; f.files.cache = f.files.downloads = 0.2;
    return f.backup ? 'Clean system installed. Now restore their backup.' : 'Clean system installed. There was no backup, so their photos and messages are gone.';
  }
  if (op === 'restore') { f.wiped = false; return 'Everything is back where it was.'; }
  if (op === 'receipt') { f.checked = true; return f.stolen ? 'The serial number is on the stolen list. The receipt is for another phone.' : 'Receipt and serial number match. It\'s theirs.'; }
  f.locked = false; return 'The passcode is gone. Nothing was deleted.';
}
export function purge(f: Soft) { f.bugs = 0; f.apps = f.apps.filter(a => !a.bad); }

/** Taking an app off by hand. */
export function uninstall(f: Soft, a: App): string {
  if (a.bad && f.bugs) return `${a.name} is gone. Two seconds later it's back. It needs a proper scan.`;
  if (!a.bad && !a.hog) return `They use ${a.name}. Leave it alone.`;
  f.apps = f.apps.filter(q => q !== a); return `${a.name} is gone.`;
}
export function jailbreak(f: Soft, ok: boolean): string {
  if (ok) { f.jail = true; return 'It\'s in. The phone is jailbroken, look for the Tweaks app.'; }
  f.loop = true; return 'Bad timing. The phone is stuck on the logo now. A reinstall will save it.';
}
