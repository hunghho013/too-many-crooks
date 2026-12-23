// Runs whole tables of simulated phones over an in-memory relay with delay and packet loss.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Room, T } from '../js/room.js';
import * as E from '../js/engine.js';

T.beat = 500;
T.revealStep = 20;
T.revealRead = 3000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms, what) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (fn()) return; await sleep(20); }
  assert.fail(`timed out: ${what}`);
}

function hub(loss = 0) {
  const subs = new Set();
  return {
    connect: async (onMessage, onStatus) => {
      const link = { on: true, onMessage };
      subs.add(link);
      setTimeout(() => onStatus(2), 5);
      return {
        link,
        send: async (o) => {
          if (!link.on) return;
          const raw = JSON.stringify(o);
          for (const s of subs) if (s.on && Math.random() >= loss) setTimeout(() => s.on && s.onMessage(JSON.parse(raw)), 5 + Math.random() * 60);
        },
        wake() {}, close() { subs.delete(link); },
      };
    },
  };
}
const phone = (h, id, opt = {}) => new Room({ me: { id, name: id, av: 0 }, connect: h.connect, wait: 1500, ...opt });
const autoplay = (r) => setInterval(() => {
  const s = r.state;
  if (!s || !r.player) return;
  const mine = r.intent.r?.key === E.roundKey(s) ? r.intent.r : null;
  if (s.phase === 'pick' && !mine?.lock) r.round({ claim: 0, lock: { v: Math.floor(Math.random() * s.vaults.length), g: null } });
  if (s.phase === 'reveal' && !mine?.ready) r.round({ ready: true });
}, 60);
// What a phone going dark looks like to everyone else.
const kill = (r) => { r.net.link.on = false; clearInterval(r.timer); r.stopped = true; };

// Each test has its own relay, so they can all run at once.
describe('rooms', { concurrency: true }, () => {
test('7 phones finish a game together despite 10% message loss', async () => {
  const h = hub(0.1);
  const rooms = [phone(h, 'p1', { create: true })];
  for (let i = 2; i <= 7; i++) rooms.push(phone(h, `p${i}`));
  await until(() => rooms.every((r) => r.state?.players.length === 7), 9000, 'everyone joins');
  rooms[4].command('start');
  const timers = rooms.map(autoplay);
  await until(() => rooms.every((r) => r.state.phase === 'end'), 60000, 'game ends');
  const totals = rooms.map((r) => JSON.stringify(r.state.players.map((p) => [p.id, p.cash])));
  assert.equal(new Set(totals).size, 1);
  timers.forEach(clearInterval);
  rooms.forEach((r) => r.leave());
});

test('the game carries on when the dealer vanishes, and the dealer can come back', async () => {
  const h = hub();
  const rooms = ['p1', 'p2', 'p3', 'p4', 'p5'].map((id, i) => phone(h, id, { create: i === 0 }));
  await until(() => rooms.every((r) => r.state?.players.length === 5), 6000, 'join');
  rooms[1].command('start');
  await until(() => rooms.every((r) => r.state.phase === 'pick'), 3000, 'start');
  const saved = { state: structuredClone(rooms[0].state), epoch: rooms[0].epoch, at: Date.now() };
  rooms[1].round({ lock: { v: 0, g: null } });
  await sleep(200);
  kill(rooms[0]);
  const rest = rooms.slice(1);
  await until(() => rest.every((r) => r.host !== 'p1' && r.host === rest[0].host), 16000, 'takeover');
  assert.ok(rest[0].state.players.find((p) => p.id === 'p2').locked, 'locked pick survives');
  const back = phone(h, 'p1', { saved });
  await until(() => back.state && back.host === rest[0].host && back.player?.on, 9000, 'dealer returns as a player');
  const all = [...rest, back];
  const timers = all.map(autoplay);
  await until(() => all.every((r) => r.state.phase === 'end'), 40000, 'finish');
  timers.forEach(clearInterval);
  all.forEach((r) => r.leave());
});

test('friends can open the link while the creator is off sharing it', async () => {
  const h = hub();
  const creator = phone(h, 'zz', { create: true });
  await sleep(100);
  creator.net.link.on = false; // Phone switched to the messages app.
  const friends = ['a', 'b', 'c'].map((id) => phone(h, id));
  await until(() => friends.every((r) => r.state?.players.length === 3), 9000, 'friends get a lobby');
  creator.net.link.on = true;
  const all = [creator, ...friends];
  await until(() => all.every((r) => r.state.players.length === 4 && r.host === all[0].host), 9000, 'lobbies merge');
  all.forEach((r) => r.leave());
});

test('a stale lobby cannot wipe out a running game', async () => {
  const h = hub();
  const creator = phone(h, 'aa', { create: true });
  await sleep(100);
  creator.net.link.on = false;
  const friends = ['b', 'c', 'd'].map((id) => phone(h, id));
  await until(() => friends.every((r) => r.state?.players.length === 3), 9000, 'lobby');
  friends[0].command('start');
  await until(() => friends.every((r) => r.state.phase === 'pick'), 3000, 'start');
  creator.net.link.on = true;
  await until(() => creator.state.phase === 'pick' && creator.player, 6000, 'creator joins the running game');
  assert.ok(friends.every((r) => r.state.phase === 'pick' && r.state.game === 1));
  [creator, ...friends].forEach((r) => r.leave());
});
});
