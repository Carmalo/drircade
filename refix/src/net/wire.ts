// The line to the other players: the arcade's own realtime service, spoken to directly.
// Its address is read from the arcade's leaderboard script, so it is written down in one place only.
import type { Msg, Wire } from './coop.ts';

async function address(): Promise<string> {
  const src = await (await fetch('../lb.js')).text(), url = src.match(/https:\/\/[a-z0-9]+\.supabase\.co/)?.[0], key = src.match(/sb_publishable_[\w-]+/)?.[0];
  if (!url || !key) throw new Error('no address');
  return `${url.replace('https', 'wss')}/realtime/v1/websocket?apikey=${key}&vsn=1.0.0`;
}

export interface Line extends Wire { readonly up: boolean }
/** Joins the room for a code. Reconnects by itself if the network drops. */
export async function dial(code: string, hear: (m: Msg) => void, state: (up: boolean) => void): Promise<Line> {
  const to = await address(), topic = `realtime:refix-${code}`; let ws: WebSocket, ref = 0, up = false, shut = false, beat = 0, tries = 0, queue: Msg[] = [];
  const push = (event: string, payload: unknown, at = topic) => { if (ws.readyState === 1) ws.send(JSON.stringify({ topic: at, event, payload, ref: String(++ref), join_ref: '1' })); };
  const connect = (first?: (e: Error | null) => void) => {
    ws = new WebSocket(to);
    ws.onopen = () => { push('phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: '' }, postgres_changes: [], private: false } }); clearInterval(beat); beat = window.setInterval(() => push('heartbeat', {}, 'phoenix'), 25000); };
    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.event === 'broadcast' && m.payload?.event === 'm') hear(m.payload.payload as Msg);
      else if (m.event === 'phx_reply' && m.topic === topic && !up) { if (m.payload?.status !== 'ok') { ws.close(); return; } up = true; tries = 0; state(true); first?.(null); first = undefined; for (const q of queue.splice(0)) line.send(q); }
    };
    ws.onclose = () => { const was = up; up = false; clearInterval(beat); if (shut) return; if (was) state(false); if (first) { first(new Error('no line')); return; } setTimeout(() => { if (!shut) connect(); }, Math.min(8000, 500 * 2 ** tries++)); };
  };
  const line: Line = {
    get up() { return up; },
    send(m) { if (up) push('broadcast', { type: 'broadcast', event: 'm', payload: m }); else if (m.t !== 'm' && queue.length < 40) queue.push(m); },
    close() { if (shut) return; shut = true; const end = () => { clearInterval(beat); try { ws.close(); } catch { /* already gone */ } }; setTimeout(end, 150); },
  };
  await new Promise<void>((ok, no) => { const t = setTimeout(() => no(new Error('slow')), 9000); connect(e => { clearTimeout(t); e ? no(e) : ok(); }); }).catch(e => { line.close(); throw e; });
  return line;
}
