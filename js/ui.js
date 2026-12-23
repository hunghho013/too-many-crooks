import * as E from './engine.js?v=3';
import { Room, T } from './room.js';
import { connect } from './net.js';
import { crook, place, tool, gift, lights } from './art.js?v=2';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (n) => n.toLocaleString('en-US');
const gifts = (n) => `${gift}${num(n)}`;
const count = (n) => `${num(n)} presents`;
const and = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
const the = (v) => `the ${E.VAULTS[v][0].toLowerCase()}${E.VAULTS[v].slice(1)}`;
const cap = (s) => s[0].toUpperCase() + s.slice(1);

const GEAR = {
  crowbar: { name: 'Candy cane', does: 'If you clash, hook the presents anyway. Two candy canes cancel out.' },
  duffel: { name: 'Sack', does: 'If you’re the only one there, your haul is doubled.' },
  ambush: { name: 'Snowman', does: 'Hide outside as a snowman. If someone gets away with presents here, you steal them.' },
};
const LINES = ['Stay away from mine', 'Trust me', 'Liar!', 'You’re on the naughty list', 'Let’s split up', 'Ho ho no', 'Get the leader', 'Santa’s watching', 'Hurry up', 'Sorry. Not sorry'];
const ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ';

// ---- Saved on this phone. ?p=2 gives a second identity, for testing in one browser. ----
const slot = new URLSearchParams(location.search).get('p') || '';
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(`tmc${slot}:${k}`)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(`tmc${slot}:${k}`, JSON.stringify(v)); } catch { /* private mode */ } },
};
const random = (n, from) => Array.from(crypto.getRandomValues(new Uint32Array(n)), (x) => from[x % from.length]).join('');
let me = store.get('me') || { id: random(12, 'abcdefghijklmnopqrstuvwxyz0123456789'), name: '', av: Math.floor(Math.random() * 8) };
store.set('me', me);

const cleanCode = (s) => s.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
let code = cleanCode(decodeURIComponent(location.hash.slice(1)));
let room = null;
let sel = { key: '', v: null, g: null };
let talk = null;
let shown = '';
let offlineSince = 0;

// ---- Small rendering helpers ----
const cache = new WeakMap();
function put(el, html) {
  if (cache.get(el) === html) return;
  const k = document.activeElement?.closest?.('[data-k]')?.dataset.k;
  const inside = el.contains(document.activeElement);
  cache.set(el, html);
  el.innerHTML = html;
  if (k && inside) el.querySelector(`[data-k="${k}"]`)?.focus({ preventScroll: true });
}
const btn = (act, text, { cls = '', arg = '', off = false } = {}) =>
  `<button type="button" class="btn ${cls}" data-act="${act}" data-arg="${arg}" data-k="${act}${arg}" ${off ? 'disabled' : ''}>${text}</button>`;
const announce = (t) => { $('live').textContent = t; };
function screen(name) {
  if (shown === name) return false;
  shown = name;
  document.body.dataset.scene = name.replace(/[^a-z].*/, '');
  scrollTo(0, 0);
  return true;
}

// ---- Home ----
function home(error = '') {
  document.body.dataset.mode = 'night';
  screen(`home${code}`);
  const spots = [[-3, 2], [22, 5], [50, 7], [77, 1], [9, 3], [36, 0], [64, 4]];
  const gang = spots.map(([x, i], n) => `<span style="left:${x}%;bottom:${n < 4 ? 26 : -6}px">${crook(i)}</span>`).join('');
  put($('top'), '');
  put($('tray'), '');
  put($('main'), `
    <div class="hero"><h1>Too<br>many<br>santas</h1><div class="gang">${gang}</div></div>
    <form class="form stack" id="join">
      <p>${code ? `You’re invited to room <strong>${code}</strong>.` : 'Rob Santa’s village on Christmas Eve. For 3 to 8 friends, each on their own phone.'}</p>
      <div><label for="name">Your name</label><input id="name" maxlength="12" autocomplete="off" autocapitalize="words" enterkeyhint="go" value="${esc(me.name)}"></div>
      <div><span class="label" id="fl">Your face</span><div class="faces" role="group" aria-labelledby="fl">${
        Array.from({ length: 8 }, (_, i) => `<button type="button" data-act="face" data-arg="${i}" data-k="face${i}" aria-pressed="${i === me.av}" aria-label="Face ${i + 1}">${crook(i)}</button>`).join('')}</div></div>
      <p class="err" role="alert">${error}</p>
      <button class="btn" type="submit">${code ? 'Join the room' : 'Start a room'}</button>
      ${code ? '<button type="button" class="link" data-act="nocode">Start my own room instead</button>' : `
      <div><label for="code">Got a room code?</label>
        <div class="row" style="align-items:flex-end"><input class="code-in" id="code" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" style="flex:1.4">${btn('usecode', 'Join', { cls: 'second' })}</div></div>`}
    </form>`);
}

function enter(create) {
  const name = $('name').value.trim();
  if (!name) {
    home('Add your name so friends know who you are.');
    $('name').focus();
    return;
  }
  me = { ...me, name };
  store.set('me', me);
  if (create) code = random(5, ALPHABET);
  history.replaceState(null, '', `${location.pathname}${location.search}#${code}`);
  open(create);
}

function open(create = false) {
  const past = store.get(`room:${code}`);
  store.set('last', { code, at: Date.now() });
  room = new Room({
    me, create, saved: past?.snap || null, resume: past?.r || null,
    connect: (m, s) => connect(code, m, s),
    onChange: render,
    onSay: (id, k) => {
      if (!LINES[k]) return;
      talk = { id, k, until: Date.now() + 4500 };
      render();
    },
    onSave: (snap) => store.set(`room:${code}`, { snap, r: room?.intent.r || past?.r || null }),
  });
  window.room = room;
  keepAwake();
  render();
  if (!store.get('rules')) {
    store.set('rules', true);
    help();
  }
}

function leave() {
  room?.leave();
  room = null;
  code = '';
  store.set('last', null);
  history.replaceState(null, '', location.pathname + location.search);
  home();
}

// ---- Shared pieces ----
const nameOf = (id) => esc(E.find(room.state, id)?.name || 'Someone');
const you = (id) => (id === me.id ? 'You' : nameOf(id));
const face = (id) => { const p = E.find(room.state, id); return p ? crook(p.av) : ''; };

function seats(s, { cash = true } = {}) {
  return s.players.map((p) => `<div class="seat ${p.locked && s.phase === 'pick' ? 'locked' : ''} ${p.on ? '' : 'away'} ${p.id === me.id ? 'me' : ''}">
    ${crook(p.av)}${p.locked && s.phase === 'pick' ? '<span class="tick" aria-label="locked in">✓</span>' : ''}
    <span class="nm">${esc(p.name)}</span>${cash ? `<b>${p.cash < 10000 ? num(p.cash) : (p.cash / 1000).toFixed(1) + 'k'}</b>` : ''}</div>`).join('');
}
const offline = () => (offlineSince && Date.now() - offlineSince > 3500 ? '<div class="offline" role="status">Lost connection. Trying to reconnect…</div>' : '');

function talkRow() {
  const live = talk && talk.until > Date.now();
  return `<div class="talk"><div class="line">${live ? `${face(talk.id)}<span>${LINES[talk.k]}</span>` : ''}</div>
    <button type="button" class="link" data-act="talk" data-k="talk">Say something</button></div>`;
}

// ---- Screens ----
function render() {
  if (!room) return;
  const s = room.state;
  if (!s) {
    document.body.dataset.mode = 'night';
    screen('wait');
    put($('top'), '');
    put($('tray'), btn('leave', 'Go back', { cls: 'second' }));
    put($('main'), `<div class="stack" style="padding-top:28vh"><h2>Looking for room ${code}</h2><p class="soft">This usually takes a few seconds.</p>${offline()}</div>`);
    return;
  }
  document.body.dataset.mode = s.phase === 'reveal' || s.phase === 'end' ? 'lights' : 'night';
  document.querySelector('meta[name=theme-color]').content = document.body.dataset.mode === 'lights' ? '#ffc83d' : '#0d4034';
  ({ lobby, pick, reveal, end })[s.phase](s);
}

function lobby(s) {
  screen('lobby');
  const on = s.players.filter((p) => p.on);
  const need = E.MIN_PLAYERS - on.length;
  const bots = s.players.filter((p) => p.bot).length;
  const empty = Math.max(0, 4 - s.players.length % 4) % 4 || (s.players.length < 4 ? 4 - s.players.length : 0);
  put($('top'), `${offline()}<div class="bar"><button class="link" type="button" data-act="leave" data-k="leave">Leave</button><button class="link" type="button" data-act="help" data-k="help">How to play</button></div>`);
  put($('main'), `<div class="stack">
    <div class="ticket"><p class="label">Room code</p><div class="num">${code}</div>${btn('share', 'Send the link to friends')}</div>
    <div><h2>${s.players.length === 1 ? 'Just you so far' : `${s.players.length} Santas are in`}</h2>
      <div class="crew">${seats(s, { cash: false })}${'<div class="empty"></div>'.repeat(empty)}</div></div>
    ${room.player ? '' : '<p>This room is full, so you’re watching.</p>'}
    <div class="opts"><span><strong>Computer players</strong><br><span class="soft">Fill empty seats</span></span>
      <div class="seg"><button type="button" data-act="unbot" data-k="unbot" aria-label="Remove a computer player" ${bots ? '' : 'disabled'}>−</button><button type="button" data-act="bot" data-k="bot" aria-label="Add a computer player" ${s.players.length >= E.MAX_PLAYERS ? 'disabled' : ''}>+</button></div></div>
    <div class="opts"><strong id="sl">Seconds to choose</strong><div class="seg" role="group" aria-labelledby="sl">${
      [30, 45, 60].map((n) => `<button type="button" data-act="secs" data-arg="${n}" data-k="secs${n}" aria-pressed="${s.secs === n}">${n}</button>`).join('')}</div></div>
  </div>`);
  put($('tray'), btn('start', need > 0 ? `Need ${need} more to start` : 'Start the heist', { cls: 'go', off: need > 0 || !room.player }));
}

function pick(s) {
  const key = E.roundKey(s);
  const p = room.player;
  const mine = room.intent.r?.key === key ? room.intent.r : null;
  if (sel.key !== key) sel = { key, v: mine?.lock?.v ?? null, g: mine?.lock?.g ?? null };
  const last = s.round === E.ROUNDS;
  if (screen(`pick${key}`)) announce(last ? 'Last job. All new presents are doubled.' : `Job ${s.round} of ${E.ROUNDS}. Pick a place to rob.`);
  const lock = mine?.lock;
  const claim = mine ? mine.claim : null;

  put($('top'), `${offline()}<div class="bar"><span class="num">${last ? 'Last job' : `Job ${s.round} of ${E.ROUNDS}`}</span>
    <span class="row"><button type="button" class="link" data-act="help" data-k="help">Rules</button><span class="num clock" id="clock"></span></span></div>
    <div class="gangbar">${seats(s)}</div>${talkRow()}`);
  put($('main'), `<div class="vaults">${s.vaults.map((x, v) => {
    const told = s.players.filter((q) => (q.id === me.id && p ? claim : q.claim) === v);
    const kept = x.loot - x.fresh;
    return `<button type="button" class="vault" data-act="vault" data-arg="${v}" data-k="vault${v}" aria-pressed="${sel.v === v}" ${lock || !p ? 'disabled' : ''}>
      ${place(v)}<span class="vn">${E.VAULTS[v]}</span><span class="num">${gifts(x.loot)}</span>
      ${kept ? `<span class="left">${num(kept)} left from before</span>` : ''}
      <span class="say">${told.map((q) => crook(q.av, `${esc(q.name)} says they’re going here`)).join('')}</span></button>`;
  }).join('')}</div>${last ? '<p style="margin-top:12px"><strong>All new presents are doubled this time.</strong></p>' : ''}`);

  if (!p) put($('tray'), '<p>This room is full, so you’re watching.</p>');
  else if (lock) {
    const waiting = s.players.filter((q) => q.on && !q.bot && !q.locked && q.id !== me.id).map((q) => esc(q.name));
    put($('tray'), `<p class="hint"><strong>Locked in: ${the(lock.v)}${lock.g ? `, using your ${GEAR[lock.g].name.toLowerCase()}` : ''}.</strong><br>${waiting.length ? `Waiting for ${and(waiting)}.` : 'Everyone’s in.'}</p>${btn('unlock', 'Change my mind', { cls: 'second' })}`);
  } else {
    const hint = sel.g ? GEAR[sel.g].does
      : sel.v === null ? 'Tap a place to rob. Alone, you take it all. If you clash, nobody gets anything.'
        : 'Faces show where people say they’re going. They can lie, and so can you.';
    put($('tray'), `<div class="gear" role="group" aria-label="Gadgets, one use each">${E.GEAR.map((g) =>
      `<button type="button" data-act="gear" data-arg="${g}" data-k="gear${g}" aria-pressed="${sel.g === g}" ${p.gear.includes(g) ? '' : 'disabled aria-label="' + GEAR[g].name + ', used"'}>${tool(g)}${GEAR[g].name}</button>`).join('')}</div>
      <p class="hint">${hint}</p>
      <div class="row">${btn('claim', claim !== null && claim === sel.v ? 'Take it back' : 'Tell everyone', { cls: 'second', off: sel.v === null })}${btn('lock', 'Lock in', { cls: 'go', off: sel.v === null })}</div>`);
  }
  clock();
}

function clock() {
  const el = $('clock');
  if (!el) return;
  const n = Math.ceil(room.left / 1000);
  el.textContent = n;
  el.classList.toggle('low', n <= 10);
}

// What happened at one vault, in one sentence.
function outcome(r) {
  const names = (ids) => and(ids.map(you));
  const ids = r.crooks.map((c) => c.id);
  if (!ids.length) return `${names(r.amb)} hid as ${r.amb.length > 1 ? 'snowmen' : 'a snowman'}, but nobody came.`;
  if (!r.win) {
    const bars = r.crooks.filter((c) => c.g === 'crowbar').length;
    return `${bars > 1 ? 'Candy canes cancel out. ' : ''}<span class="clash">Clash!</span> ${count(r.loot)} stay put.`;
  }
  const g = r.crooks.find((c) => c.id === r.win).g;
  const how = ids.length > 1 ? ' with a candy cane' : g === 'duffel' ? ' in a sack, doubled' : '';
  if (r.amb.length) return `${you(r.win)} got in, but ${names(r.amb).replace(/\bYou\b/, 'you')} stole ${count(r.take)}${r.amb.length > 1 ? ' and split it' : ''}.`;
  return `${you(r.win)} took ${count(r.take)}${how}.`;
}

function board(s, gain) {
  return `<ol class="board">${E.ranking(s).map((p) => {
    const rank = 1 + s.players.filter((q) => q.cash > p.cash).length;
    return `<li class="${p.id === me.id ? 'me' : ''}"><span class="num">${rank}</span>${crook(p.av)}<span class="nm">${esc(p.name)}</span><span class="gain">${gain?.[p.id] ? `+${num(gain[p.id])}` : ''}</span><span class="num">${gifts(p.cash)}</span></li>`;
  }).join('')}</ol>`;
}

let show = null;
function reveal(s) {
  const key = E.roundKey(s);
  const { rows, lied, slept, gain } = s.res;
  const busy = rows.filter((r) => r.crooks.length || r.amb.length).sort((a, b) => a.loot - b.loot);
  if (screen(`reveal${key}`)) {
    // Work out how far in we are, so a late or reloaded phone matches the others.
    const elapsed = Math.max(0, revealLength(s) - room.left);
    show = { key, start: Date.now() - elapsed, step: -1, busy: busy.length };
    talk = null;
    put($('top'), `${lights}<div class="bar"><h2>Lights on!</h2></div>`);
    put($('main'), `${busy.map((r) => `<section class="scene">${place(r.v)}<div class="what"><div class="title">${E.VAULTS[r.v]} <span class="amt">${gifts(r.loot)}</span></div>
      <div class="who">${[...r.crooks, ...r.amb.map((id) => ({ id, g: 'ambush' }))].map((c, i) =>
        `<span style="--i:${i}" class="${(r.amb.length && r.win ? r.amb.includes(c.id) : c.id === r.win) ? '' : 'out'}">${face(c.id)}<span class="nm">${you(c.id)}</span>${c.g ? tool(c.g) : ''}</span>`).join('')}</div>
      <p class="out-line">${outcome(r)}</p></div></section>`).join('') || '<h2>Nobody turned up</h2>'}<div class="after" id="after" hidden></div>`);
  }
  const step = Math.floor((Date.now() - show.start - 500) / T.revealStep);
  if (step !== show.step) {
    const nodes = document.querySelectorAll('.scene');
    nodes.forEach((n, i) => {
      if (i <= step && !n.classList.contains('on')) {
        n.classList.add('on');
        if (i === step) {
          announce(n.querySelector('.out-line').textContent);
          n.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
      }
    });
    show.step = step;
  }
  const done = step >= busy.length;
  const after = $('after');
  let settle = false;
  if (done && after.hidden) {
    after.hidden = false;
    const got = gain[me.id];
    const quiet = [];
    if (lied.length) quiet.push(`${and(lied.map(you))} lied about where ${lied.length === 1 && lied[0] === me.id ? 'you were' : 'they were'} going.`);
    if (slept.length) quiet.push(`${and(slept.map(you))} didn’t pick in time.`);
    after.innerHTML = `${room.player ? `<div class="num mine">${got ? `You got ${gifts(got)}` : 'You got coal'}</div>` : ''}
      ${quiet.map((q) => `<p><strong>${q}</strong></p>`).join('')}${board(s, gain)}`;
    settle = true;
  }
  const mine = room.intent.r?.key === key && room.intent.r.ready;
  const waiting = s.players.filter((q) => q.on && !q.bot && !q.ready && q.id !== me.id).map((q) => esc(q.name));
  const next = s.round === E.ROUNDS ? 'See who won' : s.round === E.ROUNDS - 1 ? 'Ready for the last job' : 'Ready for the next job';
  put($('tray'), !done || !room.player ? '' : mine
    ? `<p class="hint"><strong>${waiting.length ? `Waiting for ${and(waiting)}.` : 'Here we go.'}</strong></p>` : btn('ready', next));
  if (settle) scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
}
const revealLength = (s) => 1200 + s.vaults.length * T.revealStep + T.revealRead;

function end(s) {
  const first = screen(`end${s.game}`);
  const rank = E.ranking(s);
  const champs = rank.filter((p) => p.cash === rank[0].cash);
  if (first) announce(`${and(champs.map((p) => p.name))} won with ${count(rank[0].cash)}`);
  const a = E.awards(s);
  const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
  const list = [
    [a.liar, 'Top of the naughty list', (n) => `lied ${times(n)}`],
    [a.clash, 'Worst timing', (n) => `clashed ${times(n)}`],
    [a.haul, 'Biggest haul', (n) => `took ${count(n)} in one go`],
    [a.ambush, 'Sneakiest snowman', (n) => `struck ${times(n)}`],
  ].filter(([x]) => x && x.who.length <= 3);
  put($('top'), offline() + lights);
  put($('main'), `<div class="champ"><div class="faces2">${champs.slice(0, 3).map((p) => crook(p.av)).join('')}</div>
      <h2>${and(champs.map((p) => esc(p.name)))} got away with it</h2><div class="num">${gifts(rank[0].cash)}</div></div>
    <div class="awards">${list.map(([x, t, f]) => `<div><div class="row" style="gap:2px">${x.who.map(face).join('')}</div><strong>${t}</strong>${and(x.who.map(nameOf))} ${f(x.n)}</div>`).join('')}</div>
    ${board(s)}`);
  put($('tray'), `<div class="row">${btn('lobby', 'Back to lobby', { cls: 'second' })}${btn('start', 'Play again', { off: s.players.filter((p) => p.on).length < E.MIN_PLAYERS })}</div>`);
}

// ---- Sheets ----
function sheet(html) {
  $('sheet').innerHTML = html;
  if (!$('sheet').open) $('sheet').showModal();
}
const help = () => sheet(`<div class="stack"><h2>How to play</h2>
  <p><strong>Eight jobs. Most presents at the end wins.</strong></p>
  <p>Each job, everyone secretly picks a place in Santa’s village to rob. If you’re the only one there, you take all the presents. If anyone else shows up, you clash and nobody gets anything.</p>
  <p>Presents nobody takes stay put, and more are added next time.</p>
  <p>Before you lock in, you can tell everyone where you’re going. You’re allowed to lie.</p>
  <div><strong>You have three gadgets. Each works once per game, one per job.</strong>
  <ul>${E.GEAR.map((g) => `<li>${tool(g)}<span><strong>${GEAR[g].name}.</strong> ${GEAR[g].does}</span></li>`).join('')}</ul></div>
  <p>New presents are doubled on the last job.</p>${btn('close', 'Got it')}</div>`);
const talkSheet = () => sheet(`<h2>Say something</h2><div class="lines">${LINES.map((l, i) => `<button type="button" data-act="say" data-arg="${i}">${l}</button>`).join('')}</div>${btn('close', 'Never mind', { cls: 'second' })}`);

async function share() {
  const url = `${location.origin}${location.pathname}#${code}`;
  const text = 'We’re robbing Santa’s village. Join on your phone:';
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title: 'Too Many Santas', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try {
    await navigator.clipboard.writeText(url);
    const b = document.querySelector('[data-act=share]');
    if (b) { b.textContent = 'Link copied'; setTimeout(() => (b.textContent = 'Send the link to friends'), 2000); }
  } catch {
    sheet(`<div class="stack"><h2>Copy this link</h2><p style="user-select:all;overflow-wrap:anywhere"><strong>${esc(url)}</strong></p>${btn('close', 'Done')}</div>`);
  }
}

// ---- Input ----
const actions = {
  face: (i) => { me = { ...me, name: $('name').value, av: +i }; store.set('me', me); home(); },
  nocode: () => { me.name = $('name').value; code = ''; history.replaceState(null, '', location.pathname + location.search); home(); },
  usecode: () => {
    const c = cleanCode($('code').value);
    if (c.length !== 5) { me.name = $('name').value; home('Room codes are 5 letters.'); $('code').focus(); return; }
    code = c;
    if (!$('name').value.trim()) { home('Add your name, then join.'); $('name').focus(); } else enter(false);
  },
  leave, share, help,
  talk: talkSheet,
  say: (k) => { room.say(+k); $('sheet').close(); },
  close: () => $('sheet').close(),
  bot: () => room.command('bot'),
  unbot: () => room.command('unbot'),
  secs: (n) => room.command('secs', +n),
  start: () => room.command('start'),
  lobby: () => room.command('lobby'),
  vault: (v) => { sel.v = +v; render(); },
  gear: (g) => { sel.g = sel.g === g ? null : g; render(); },
  claim: () => { const c = room.intent.r?.key === sel.key ? room.intent.r.claim : null; room.round({ claim: c === sel.v ? null : sel.v }); render(); },
  lock: () => { room.round({ lock: { v: sel.v, g: sel.g } }); render(); },
  unlock: () => { room.round({ lock: null }); render(); },
  ready: () => { room.round({ ready: true }); render(); },
};
document.addEventListener('click', (e) => {
  if (e.target === $('sheet')) return $('sheet').close();
  const b = e.target.closest('[data-act]');
  if (b && !b.disabled) actions[b.dataset.act]?.(b.dataset.arg);
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!code && $('code')?.value.trim()) actions.usecode();
  else enter(!code);
});
addEventListener('hashchange', () => {
  const c = cleanCode(decodeURIComponent(location.hash.slice(1)));
  if (c && c !== code) location.reload();
});

let awake = null;
async function keepAwake() {
  try { awake = await navigator.wakeLock?.request('screen'); } catch { awake = null; }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !room) return;
  room.wake();
  keepAwake();
});
addEventListener('online', () => room?.wake());

setInterval(() => {
  if (!room) return;
  if (room.links) offlineSince = 0;
  else offlineSince ||= Date.now();
  const s = room.state;
  if (s?.phase === 'pick') {
    clock();
    const locked = room.intent.r?.key === sel.key && room.intent.r.lock;
    // Out of time with a vault highlighted: go with it rather than waste the turn.
    if (room.player && sel.key === E.roundKey(s) && sel.v !== null && !locked && room.left < 900) actions.lock();
  }
  if (talk && talk.until < Date.now()) { talk = null; render(); }
  else if (s?.phase === 'reveal' || offlineSince) render();
}, 150);

// Reopening the link drops you straight back into a game you were already in.
const recent = store.get(`room:${code}`);
if (code.length === 5 && me.name && recent && Date.now() - recent.snap.at < 3 * 3600e3) open();
else {
  if (code.length !== 5) code = '';
  home();
}
