// Plays a full 7-phone game through the real public relays. Needs internet.
import { Room, T } from '../js/room.js';
import { connect } from '../js/net.js';
import * as E from '../js/engine.js';

T.revealStep = 50;
T.revealRead = 3000;
const code = 'TEST' + Math.random().toString(36).slice(2, 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rooms = Array.from({ length: 7 }, (_, i) => new Room({
  me: { id: `p${i}`, name: `Tester ${i}`, av: i }, create: i === 0,
  connect: (m, s) => connect(code, m, s),
}));
const t0 = Date.now();
const log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a);
while (!rooms.every((r) => r.state?.players.length === 7)) {
  if (Date.now() - t0 > 40000) { log('FAILED to join', rooms.map((r) => [r.links, r.state?.players.length])); process.exit(1); }
  await sleep(50);
}
log('7 joined');
await sleep(3000);
for (const x of rooms[0].net.relays) log('relay', x.url, x.up ? 'up' : 'DOWN');
rooms[3].command('start');
let seen = '';
while (!rooms.every((r) => r.state.phase === 'end')) {
  for (const r of rooms) {
    const s = r.state;
    const mine = r.intent.r?.key === E.roundKey(s) ? r.intent.r : null;
    if (s.phase === 'pick' && !mine?.lock) r.round({ lock: { v: Math.floor(Math.random() * s.vaults.length), g: null } });
    if (s.phase === 'reveal' && !mine?.ready) r.round({ ready: true });
  }
  const now = rooms[6].state.round + rooms[6].state.phase;
  if (now !== seen) log((seen = now));
  if (Date.now() - t0 > 120000) { log('FAILED to finish'); process.exit(1); }
  await sleep(40);
}
const same = new Set(rooms.map((r) => JSON.stringify(r.state.players.map((p) => p.cash)))).size === 1;
log(same ? 'PASS: all 7 phones agree on the final scores' : 'FAIL: scores differ');
process.exit(same ? 0 : 1);
