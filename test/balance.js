import * as E from '../js/engine.js';
const N = 4000;
for (const n of [3, 5, 6, 7, 8]) {
  let win = 0, second = 0, last = 0, taken = 0, clash = 0, rounds = 0, maxJack = 0, lead = 0, scoreless = 0;
  const gear = { none: [0, 0], crowbar: [0, 0], duffel: [0, 0], ambush: [0, 0] };
  for (let i = 0; i < N; i++) {
    const s = E.newState();
    for (let k = 0; k < n; k++) E.addBot(s);
    E.startGame(s);
    let leader;
    while (s.phase !== 'end') {
      const picks = Object.fromEntries(s.players.map((p) => [p.id, E.botPick(s, p)]));
      const avg = s.vaults.reduce((a, v) => a + v.loot, 0) / s.vaults.length;
      E.resolve(s, picks);
      for (const p of s.players) { const g = gear[picks[p.id].g || 'none']; g[0] += s.res.gain[p.id] / avg; g[1]++; }
      rounds++;
      taken += s.res.rows.filter((r) => r.win).length;
      clash += s.res.rows.filter((r) => r.crooks.length > 1).length;
      maxJack = Math.max(maxJack, ...s.res.rows.map((r) => r.loot));
      if (s.round === E.ROUNDS - 1) leader = E.ranking(s)[0].id;
      E.nextRound(s);
    }
    const r = E.ranking(s);
    win += r[0].cash; second += r[1].cash; last += r[n - 1].cash;
    lead += r[0].id === leader; scoreless += r.filter((p) => !p.cash).length;
  }
  console.log(`${n}p winner $${Math.round(win / N)} second $${Math.round(second / N)} last $${Math.round(last / N)} | vaults cracked/round ${(taken / rounds).toFixed(2)} clashes ${(clash / rounds).toFixed(2)} | leader before last job wins ${(100 * lead / N).toFixed(0)}% | players ending on $0 per game ${(scoreless / N).toFixed(2)} | biggest vault $${maxJack}`);
  console.log('   value per use vs average vault:', Object.entries(gear).map(([k, [a, b]]) => `${k} ${(a / b).toFixed(2)}`).join('  '));
}
