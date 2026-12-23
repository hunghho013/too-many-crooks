// Game rules only. No networking and no DOM, so it can be tested in Node.

export const MAX_PLAYERS = 8;
export const MIN_PLAYERS = 3;
export const ROUNDS = 8;
export const GEAR = ['crowbar', 'duffel', 'ambush'];
export const VAULTS = ['Workshop', 'Stables', 'Sweet shop', 'Post office', 'Bakery', 'Snow train', 'Sleigh'];
const BOT_NAMES = ['Jingle', 'Tinsel', 'Nutmeg', 'Figgy', 'Holly', 'Flurry', 'Humbug', 'Crumbs'];
const TIERS = [1, 2, 3, 4, 6, 7, 8];

export function newState() {
  return { phase: 'lobby', game: 0, round: 0, secs: 45, vaults: [], players: [], res: null };
}

export const roundKey = (s) => `${s.game}.${s.round}`;
export const vaultCount = (players) => Math.max(3, Math.min(VAULTS.length, players - 1));
export const find = (s, id) => s.players.find((p) => p.id === id);

const freshStats = () => ({ told: 0, lies: 0, clash: 0, solo: 0, amb: 0, best: 0 });

export function addPlayer(s, { id, name, av = 0, bot = false }) {
  if (find(s, id)) return find(s, id);
  if (s.players.length >= MAX_PLAYERS) return null;
  const base = (String(name || '').trim() || 'Santa').slice(0, 12);
  let unique = base;
  for (let n = 2; s.players.some((p) => p.name.toLowerCase() === unique.toLowerCase()); n++) unique = `${base} ${n}`;
  const taken = new Set(s.players.map((p) => p.av));
  let face = Number.isInteger(av) && av >= 0 && av < MAX_PLAYERS ? av : 0;
  while (taken.has(face)) face = (face + 1) % MAX_PLAYERS;
  // Anyone arriving mid-game starts level with whoever is in last place.
  const cash = s.phase === 'lobby' || !s.players.length ? 0 : Math.min(...s.players.map((p) => p.cash));
  const p = { id, name: unique, av: face, bot, cash, gear: [...GEAR], claim: null, locked: false, ready: bot, on: true, cmd: 0, st: freshStats() };
  s.players.push(p);
  return p;
}

export function addBot(s, rnd = Math.random) {
  const free = BOT_NAMES.filter((n) => !s.players.some((p) => p.name === n));
  return addPlayer(s, { id: `bot-${Math.floor(rnd() * 1e9).toString(36)}`, name: free[0], av: s.players.length, bot: true });
}

export function removePlayer(s, id) {
  s.players = s.players.filter((p) => p.id !== id);
}

function shuffle(a, rnd) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function startGame(s, rnd = Math.random) {
  s.players = s.players.filter((p) => p.on);
  if (s.players.length < MIN_PLAYERS) return false;
  s.game += 1;
  s.round = 0;
  for (const p of s.players) Object.assign(p, { cash: 0, gear: [...GEAR], st: freshStats() });
  s.vaults = Array.from({ length: vaultCount(s.players.length) }, () => ({ loot: 0, fresh: 0 }));
  nextRound(s, rnd);
  return true;
}

export function nextRound(s, rnd = Math.random) {
  if (s.round >= ROUNDS) {
    s.phase = 'end';
    s.res = null;
    return;
  }
  s.round += 1;
  s.phase = 'pick';
  s.res = null;
  const tiers = shuffle(TIERS.slice(0, s.vaults.length), rnd);
  const grow = (1 + (s.round - 1) * 0.12) * (s.round === ROUNDS ? 2 : 1);
  s.vaults.forEach((v, i) => {
    v.fresh = Math.round(tiers[i] * grow) * 100;
    v.loot += v.fresh;
  });
  for (const p of s.players) Object.assign(p, { claim: null, locked: false, ready: p.bot });
  for (const p of s.players) if (p.bot) botClaim(s, p, rnd);
}

export const validPick = (s, p, pick) =>
  !!pick && Number.isInteger(pick.v) && pick.v >= 0 && pick.v < s.vaults.length && (!pick.g || p.gear.includes(pick.g));

// picks: { playerId: { v: vaultIndex, g: gear or null } }
export function resolve(s, picks) {
  const before = Object.fromEntries(s.players.map((p) => [p.id, p.cash]));
  const rows = s.vaults.map((vault, v) => {
    const here = s.players.filter((p) => validPick(s, p, picks[p.id]) && picks[p.id].v === v);
    const ambushers = here.filter((p) => picks[p.id].g === 'ambush');
    const crooks = here.filter((p) => picks[p.id].g !== 'ambush');
    const bars = crooks.filter((p) => picks[p.id].g === 'crowbar');
    const loot = vault.loot;
    let winner = null;
    if (crooks.length === 1) winner = crooks[0];
    else if (crooks.length > 1 && bars.length === 1) winner = bars[0];
    let take = 0;
    if (winner) {
      take = loot * (picks[winner.id].g === 'duffel' ? 2 : 1);
      vault.loot = 0;
      if (ambushers.length) {
        const share = Math.floor(take / ambushers.length / 50) * 50;
        for (const a of ambushers) {
          a.cash += share;
          a.st.amb += 1;
          a.st.best = Math.max(a.st.best, share);
        }
      } else {
        winner.cash += take;
        winner.st.solo += 1;
        winner.st.best = Math.max(winner.st.best, take);
      }
    }
    if (crooks.length > 1) for (const p of crooks) if (p !== winner) p.st.clash += 1;
    return {
      v, loot, take, win: winner?.id ?? null,
      crooks: crooks.map((p) => ({ id: p.id, g: picks[p.id].g || null })),
      amb: ambushers.map((p) => p.id),
    };
  });
  const lied = [];
  for (const p of s.players) {
    const pick = validPick(s, p, picks[p.id]) ? picks[p.id] : null;
    if (pick?.g) p.gear = p.gear.filter((g) => g !== pick.g);
    if (p.claim !== null && pick) {
      p.st.told += 1;
      if (p.claim !== pick.v) {
        p.st.lies += 1;
        lied.push(p.id);
      }
    }
    p.ready = p.bot;
  }
  s.res = {
    rows, lied,
    slept: s.players.filter((p) => !validPick(s, { gear: GEAR }, picks[p.id])).map((p) => p.id),
    gain: Object.fromEntries(s.players.map((p) => [p.id, p.cash - before[p.id]])),
  };
  s.phase = 'reveal';
}

export const ranking = (s) => [...s.players].sort((a, b) => b.cash - a.cash);

export function awards(s) {
  const top = (key) => {
    const best = Math.max(0, ...s.players.map((p) => p.st[key]));
    return best ? { who: s.players.filter((p) => p.st[key] === best).map((p) => p.id), n: best } : null;
  };
  return { liar: top('lies'), clash: top('clash'), haul: top('best'), ambush: top('amb') };
}

// ---- Bots: stand-ins for missing friends, and opponents for solo practice ----

function weighted(weights, rnd) {
  let r = rnd() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < weights.length; i++) if ((r -= weights[i]) <= 0) return i;
  return weights.length - 1;
}

export function botClaim(s, p, rnd = Math.random) {
  p.claim = rnd() < 0.75 ? weighted(s.vaults.map((v) => v.loot), rnd) : null;
}

export function botPick(s, p, rnd = Math.random) {
  const claims = s.vaults.map((_, v) => s.players.filter((q) => q !== p && q.claim === v).length);
  const v = p.claim !== null && rnd() < 0.45
    ? p.claim
    : weighted(s.vaults.map((x, i) => x.loot / (1 + claims[i] * 0.6)), rnd);
  let g = null;
  if (p.gear.length && rnd() < p.gear.length / (ROUNDS - s.round + 1)) g = p.gear[Math.floor(rnd() * p.gear.length)];
  return { v, g };
}
