// Fills a real room with simulated friends: node test/join.js ROOMCODE 6 [create]
import { Room } from '../js/room.js';
import { connect } from '../js/net.js';
import * as E from '../js/engine.js';
const [code, n = 6, create] = process.argv.slice(2);
const names = ['Mo', 'Priya', 'Jonas', 'Bea', 'Maximiliana', 'Tuan', 'Kit'];
for (let i = 0; i < +n; i++) {
  const r = new Room({ me: { id: `sim${i}`, name: names[i], av: i }, create: !!create && i === 0, connect: (m, s) => connect(code, m, s) });
  let busy = '';
  setInterval(() => {
    const s = r.state;
    if (!s || !r.player) return;
    const at = E.roundKey(s) + s.phase;
    if (at === busy) return;
    busy = at;
    const wait = 300 + Math.random() * 1500;
    if (s.phase === 'pick') {
      setTimeout(() => r.round({ claim: Math.floor(Math.random() * s.vaults.length) }), wait / 2);
      setTimeout(() => r.round({ lock: E.botPick(r.state, r.player) }), wait + 800);
      if (Math.random() < 0.3) setTimeout(() => r.say(Math.floor(Math.random() * 10)), wait);
    }
    if (s.phase === 'reveal') setTimeout(() => r.round({ ready: true }), wait);
    if (s.phase === 'end' && i === 0) console.log('END', JSON.stringify(E.ranking(s).map((p) => [p.name, p.cash])));
  }, 100);
}
setTimeout(() => process.exit(0), 170000);
