import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';

function table(n = 5) {
  const s = E.newState();
  for (let i = 0; i < n; i++) E.addPlayer(s, { id: 'abcdefgh'[i], name: `P${i}`, av: i });
  E.startGame(s);
  s.vaults.forEach((v, i) => (v.loot = (i + 1) * 100));
  return s;
}
const cash = (s, id) => E.find(s, id).cash;

test('alone takes the loot and empties the vault', () => {
  const s = table();
  E.resolve(s, { a: { v: 2 } });
  assert.equal(cash(s, 'a'), 300);
  assert.equal(s.vaults[2].loot, 0);
  assert.deepEqual(s.res.slept, ['b', 'c', 'd', 'e']);
});
test('a clash pays nobody and the loot stays', () => {
  const s = table();
  E.resolve(s, { a: { v: 3 }, b: { v: 3 } });
  assert.equal(cash(s, 'a') + cash(s, 'b'), 0);
  assert.equal(s.vaults[3].loot, 400);
});
test('one crowbar wins a clash, two cancel out', () => {
  let s = table();
  E.resolve(s, { a: { v: 3, g: 'crowbar' }, b: { v: 3 }, c: { v: 3, g: 'duffel' } });
  assert.equal(cash(s, 'a'), 400);
  assert.ok(!E.find(s, 'a').gear.includes('crowbar'));
  assert.ok(!E.find(s, 'c').gear.includes('duffel'));
  s = table();
  E.resolve(s, { a: { v: 3, g: 'crowbar' }, b: { v: 3, g: 'crowbar' } });
  assert.equal(cash(s, 'a') + cash(s, 'b'), 0);
});
test('duffel doubles a solo haul', () => {
  const s = table();
  E.resolve(s, { a: { v: 3, g: 'duffel' } });
  assert.equal(cash(s, 'a'), 800);
});
test('ambush steals the haul, splits it, and does not cause a clash', () => {
  let s = table();
  E.resolve(s, { a: { v: 3 }, b: { v: 3, g: 'ambush' } });
  assert.deepEqual([cash(s, 'a'), cash(s, 'b')], [0, 400]);
  s = table();
  E.resolve(s, { a: { v: 3, g: 'duffel' }, b: { v: 3, g: 'ambush' }, c: { v: 3, g: 'ambush' } });
  assert.deepEqual([cash(s, 'a'), cash(s, 'b'), cash(s, 'c')], [0, 400, 400]);
  s = table();
  E.resolve(s, { b: { v: 3, g: 'ambush' } });
  assert.equal(cash(s, 'b'), 0);
  assert.equal(s.vaults[3].loot, 400);
});
test('used gear cannot be used again', () => {
  const s = table();
  E.resolve(s, { a: { v: 0, g: 'crowbar' } });
  E.nextRound(s);
  assert.equal(E.validPick(s, E.find(s, 'a'), { v: 0, g: 'crowbar' }), false);
});
test('lies are recorded', () => {
  const s = table();
  E.find(s, 'a').claim = 1;
  E.find(s, 'b').claim = 2;
  E.resolve(s, { a: { v: 0 }, b: { v: 2 } });
  assert.deepEqual(s.res.lied, ['a']);
});
test('names and faces stay unique, table caps at 8, latecomers match last place', () => {
  const s = E.newState();
  const a = E.addPlayer(s, { id: '1', name: 'Sam', av: 3 });
  const b = E.addPlayer(s, { id: '2', name: 'sam', av: 3 });
  assert.notEqual(a.name.toLowerCase(), b.name.toLowerCase());
  assert.notEqual(a.av, b.av);
  E.addPlayer(s, { id: '3', name: 'Z' });
  E.startGame(s);
  s.players.forEach((p, i) => (p.cash = 500 + i * 100));
  assert.equal(E.addPlayer(s, { id: '4', name: 'Late' }).cash, 500);
  for (let i = 5; i <= 8; i++) E.addPlayer(s, { id: `${i}`, name: 'x' });
  assert.equal(E.addPlayer(s, { id: '9', name: 'x' }), null);
});
test('full bot games finish for every table size', () => {
  for (let n = 3; n <= 8; n++) {
    const s = E.newState();
    for (let i = 0; i < n; i++) E.addBot(s);
    assert.ok(E.startGame(s));
    let rounds = 0;
    while (s.phase !== 'end') {
      E.resolve(s, Object.fromEntries(s.players.map((p) => [p.id, E.botPick(s, p)])));
      rounds++;
      E.nextRound(s);
    }
    assert.equal(rounds, E.ROUNDS);
  }
});
