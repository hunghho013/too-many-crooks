// Keeps every phone in step.
//
// One phone is the dealer: it runs the rules and sends out the full game state.
// Every phone repeats its own latest choices, so a lost message fixes itself.
// If the dealer disappears (screen locked, tab closed), another phone that holds
// the same state takes over. Players never see or choose who the dealer is.

import * as E from './engine.js';

const AWAY = 9000;
const SILENT = 7000;
const GRACE = 1500;

export const T = {
  beat: 2000,
  revealStep: 1700,
  revealRead: 14000,
};

export const revealTime = (s) => 1200 + s.vaults.length * T.revealStep;

export class Room {
  constructor({ me, connect, create = false, saved = null, onChange = () => {}, onSay = () => {}, onSave = () => {}, wait = 6000, resume = null }) {
    Object.assign(this, { me, onChange, onSay, onSave, wait, saved, create });
    this.intent = { id: me.id, name: me.name, av: me.av, n: 0, ...(resume && { r: resume }) };
    this.peers = new Map();
    this.state = null;
    this.epoch = 0;
    this.v = 0;
    this.host = null;
    this.endsAt = 0;
    this.links = 0;
    this.stopped = false;
    const now = Date.now();
    this.lastTick = now;
    this.lastState = now;
    this.lastEcho = 0;
    this.lastBeat = 0;
    this.linkedSince = 0;
    this.holdUntil = 0;
    if (create) this.become(1, E.newState(), 0);
    this.ready = connect((m) => this.receive(m), (n) => {
      if (n && !this.links) this.beat();
      this.links = n;
      this.onChange();
    }).then((net) => {
      this.net = net;
      if (this.stopped) return net.close();
      this.beat();
    });
    this.timer = setInterval(() => this.tick(), 200);
  }

  get isHost() { return this.host === this.me.id; }
  get player() { return this.state && E.find(this.state, this.me.id); }
  get left() { return Math.max(0, this.endsAt - Date.now()); }

  // ---- What this player does ----

  act(change) {
    Object.assign(this.intent, change);
    this.beat();
  }

  round(change) {
    const key = E.roundKey(this.state);
    const prev = this.intent.r?.key === key ? this.intent.r : { key, claim: null, lock: null, ready: false };
    this.act({ r: { ...prev, ...change } });
  }

  command(type, arg) {
    this.act({ cmd: { n: Math.max(Date.now(), (this.intent.cmd?.n || 0) + 1), type, arg } });
  }

  say(k) {
    this.act({ say: { n: Date.now(), k } });
    this.onSay(this.me.id, k);
  }

  leave() {
    this.stopped = true;
    clearInterval(this.timer);
    this.intent.bye = true;
    this.beat();
    setTimeout(() => this.net?.close(), 400);
  }

  wake() { this.net?.wake(); }

  // ---- Messages ----

  beat() {
    this.lastBeat = Date.now();
    this.intent.n = Math.max(Date.now(), this.intent.n + 1);
    const copy = structuredClone(this.intent);
    this.net?.send({ p: copy });
    this.hear(copy);
  }

  receive(m) {
    if (this.stopped) return;
    if (m.p) {
      if (m.p.id === this.me.id) this.lastEcho = Date.now();
      else this.hear(m.p);
    } else if (m.s) this.follow(m);
  }

  hear(p) {
    const old = this.peers.get(p.id);
    if (old && old.p.n >= p.n) return;
    this.peers.set(p.id, { p, at: Date.now() });
    if (p.id !== this.me.id && p.say && p.say.n !== old?.p.say?.n && Date.now() - this.lastTick < 2000 && old) this.onSay(p.id, p.say.k);
    if (this.isHost && Date.now() >= this.holdUntil && this.apply(p)) this.publish();
  }

  follow(m) {
    if (m.h === this.me.id) return;
    const newer = m.e > this.epoch
      || (m.e === this.epoch && (this.host === null || m.h < this.host || (m.h === this.host && m.v > this.v)));
    if (!newer) return;
    const sameMoment = this.state && this.host === m.h && this.state.phase === m.s.phase && E.roundKey(this.state) === E.roundKey(m.s);
    const endsAt = Date.now() + m.left;
    // Messages arrive with varying delay, so keep the earliest estimate of the deadline.
    this.endsAt = sameMoment ? Math.min(this.endsAt, endsAt) : endsAt;
    if (sameMoment && endsAt - this.endsAt > 2500) this.endsAt = endsAt;
    Object.assign(this, { state: m.s, epoch: m.e, v: m.v, host: m.h, lastState: Date.now() });
    this.onSave({ state: m.s, epoch: m.e, at: Date.now() });
    this.onChange();
  }

  // ---- Dealer ----

  become(epoch, state, left) {
    Object.assign(this, { epoch, state, host: this.me.id });
    this.endsAt = Date.now() + left;
    this.dealerSince = Date.now();
    const now = Date.now();
    this.holdUntil = 0;
    for (const { p, at } of this.peers.values()) if (now - at < AWAY) this.apply(p);
    this.apply(this.intent);
    this.publish();
  }

  publish() {
    this.v = Math.max(Date.now(), this.v + 1);
    this.lastPub = Date.now();
    const m = { e: this.epoch, v: this.v, h: this.me.id, left: this.left, s: structuredClone(this.state) };
    this.net?.send(m);
    this.onSave({ state: m.s, epoch: this.epoch, at: Date.now() });
    this.onChange();
  }

  // Merges one player's latest choices into the state. Returns true if anything changed.
  apply(p) {
    const s = this.state;
    let changed = false;
    let q = E.find(s, p.id);
    if (p.bye) {
      if (!q) return false;
      if (s.phase === 'lobby') E.removePlayer(s, p.id);
      else if (q.on) q.on = false;
      else return false;
      return true;
    }
    if (!q) {
      q = E.addPlayer(s, p);
      if (!q) return false;
      q.cmd = p.cmd?.n || 0;
      if (p.id === this.me.id) q.cmd = 0;
      changed = true;
    }
    if (!q.on) { q.on = true; changed = true; }
    const r = p.r?.key === E.roundKey(s) ? p.r : null;
    if (r && s.phase === 'pick') {
      const claim = Number.isInteger(r.claim) && r.claim >= 0 && r.claim < s.vaults.length ? r.claim : null;
      if (claim !== q.claim) { q.claim = claim; changed = true; }
      const locked = E.validPick(s, q, r.lock);
      if (locked !== q.locked) { q.locked = locked; changed = true; }
    }
    if (r && s.phase === 'reveal' && !!r.ready !== q.ready) { q.ready = !!r.ready; changed = true; }
    if (p.cmd && p.cmd.n > q.cmd) {
      q.cmd = p.cmd.n;
      changed = true;
      this.run(p.cmd);
    }
    return changed;
  }

  run({ type, arg }) {
    const s = this.state;
    const idle = s.phase === 'lobby' || s.phase === 'end';
    if (type === 'start' && idle) {
      this.markAway();
      if (E.startGame(s)) {
        // A running game must always outrank a lobby left open on someone's phone.
        this.epoch += 100;
        this.deal();
      }
    } else if (type === 'lobby' && s.phase === 'end') s.phase = 'lobby';
    else if (type === 'bot' && idle) E.addBot(s);
    else if (type === 'unbot' && idle) {
      const bot = s.players.findLast((p) => p.bot);
      if (bot) E.removePlayer(s, bot.id);
    } else if (type === 'secs' && idle && [30, 45, 60].includes(arg)) s.secs = arg;
  }

  deal() {
    this.endsAt = Date.now() + this.state.secs * 1000;
  }

  picks() {
    const s = this.state;
    const key = E.roundKey(s);
    const out = {};
    for (const q of s.players) {
      if (q.bot) out[q.id] = E.botPick(s, q);
      else {
        const r = this.peers.get(q.id)?.p.r;
        if (r?.key === key && r.lock) out[q.id] = r.lock;
      }
    }
    return out;
  }

  markAway() {
    const now = Date.now();
    let changed = false;
    for (const q of this.state.players) {
      if (q.bot || q.id === this.me.id || !q.on) continue;
      const at = this.peers.get(q.id)?.at ?? this.dealerSince;
      if (now - at > AWAY) { q.on = false; changed = true; }
    }
    return changed;
  }

  advance() {
    const s = this.state;
    const people = s.players.filter((p) => p.on && !p.bot);
    if (s.phase === 'pick') {
      const all = people.length > 0 && people.every((p) => p.locked);
      if (!all && Date.now() < this.endsAt + GRACE) return false;
      E.resolve(s, this.picks());
      this.endsAt = Date.now() + revealTime(s) + T.revealRead;
      return true;
    }
    if (s.phase === 'reveal') {
      const all = people.length > 0 && people.every((p) => p.ready);
      if (!all && Date.now() < this.endsAt) return false;
      E.nextRound(s);
      this.deal();
      return true;
    }
    return false;
  }

  // ---- Clock ----

  tick() {
    const now = Date.now();
    const gap = now - this.lastTick;
    this.lastTick = now;
    if (gap > 2500) {
      // This phone was asleep. Listen before acting, in case the game moved on.
      this.lastState = now;
      this.lastEcho = 0;
      this.linkedSince = 0;
      this.holdUntil = now + 3000;
      if (this.isHost) {
        this.endsAt += gap + 3000;
        for (const x of this.peers.values()) x.at = now + 3000;
      }
      this.wake();
    }
    if (now - this.lastBeat > T.beat) this.beat();
    const linked = now - this.lastEcho < 5000;
    if (!linked) this.linkedSince = 0;
    else if (!this.linkedSince) this.linkedSince = now;

    if (this.isHost) {
      if (now < this.holdUntil) return;
      let changed = this.markAway();
      changed = this.advance() || changed;
      if (changed || now - (this.lastPub || 0) > T.beat) this.publish();
      return;
    }
    if (!linked) { this.lastState = Math.max(this.lastState, now - 1000); return; }
    if (!this.state) {
      if (now - this.linkedSince < this.wait) return;
      if (this.saved && now - this.saved.at < 3 * 3600e3) this.become(this.saved.epoch + 1, this.saved.state, 20000);
      else this.become(0, E.newState(), 0);
      return;
    }
    if (now - this.lastState > SILENT) {
      const live = this.state.players.filter((p) => !p.bot && p.id !== this.host
        && (p.id === this.me.id || now - (this.peers.get(p.id)?.at || 0) < 5000));
      const rank = live.findIndex((p) => p.id === this.me.id);
      const turn = rank < 0 ? live.length : rank;
      if (now - this.lastState > SILENT + turn * 2500) this.become(this.epoch + 1, this.state, Math.max(this.left, 10000));
    }
  }
}
