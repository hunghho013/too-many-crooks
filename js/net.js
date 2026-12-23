// Phones talk through free public MQTT relays, because GitHub Pages can only
// serve files. Every message goes through all relays at once, so the game keeps
// running if one is down. Messages are encrypted with a key made from the room code.

const RELAYS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://test.mosquitto.org:8081/mqtt',
];

const enc = new TextEncoder();
const dec = new TextDecoder();

// ---- Minimal MQTT 3.1.1 client (QoS 0 only) ----

const str = (s) => {
  const b = enc.encode(s);
  return [b.length >> 8, b.length & 255, ...b];
};

export function packet(type, body) {
  const len = [];
  let n = body.length;
  do {
    let b = n % 128;
    n = Math.floor(n / 128);
    if (n) b |= 128;
    len.push(b);
  } while (n);
  const out = new Uint8Array(1 + len.length + body.length);
  out[0] = type;
  out.set(len, 1);
  out.set(body, 1 + len.length);
  return out;
}

// Returns the first complete packet in buf, or null if more bytes are needed.
export function parse(buf) {
  let len = 0, mul = 1, i = 1;
  for (;;) {
    if (i >= buf.length) return null;
    const b = buf[i++];
    len += (b & 127) * mul;
    if (!(b & 128)) break;
    mul *= 128;
    if (i > 4) throw new Error('bad packet length');
  }
  if (buf.length < i + len) return null;
  return { type: buf[0], body: buf.subarray(i, i + len), size: i + len };
}

class Relay {
  constructor(url, topic, onMessage, onStatus) {
    Object.assign(this, { url, topic, onMessage, onStatus, up: false, tries: 0, closed: false, lastIn: 0 });
    this.open();
    this.timer = setInterval(() => this.check(), 3000);
  }

  open() {
    clearTimeout(this.retry);
    this.up = false;
    this.lastIn = Date.now();
    this.lastPing = Date.now();
    this.buf = new Uint8Array(0);
    let ws;
    try {
      ws = new WebSocket(this.url, 'mqtt');
    } catch {
      return this.lost();
    }
    this.ws = ws;
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => {
      const id = 'tmc' + Math.random().toString(36).slice(2, 14);
      ws.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 30, ...str(id)]));
    };
    ws.onmessage = (e) => {
      if (ws !== this.ws) return;
      this.lastIn = Date.now();
      this.feed(new Uint8Array(e.data));
    };
    ws.onclose = () => ws === this.ws && this.lost();
    ws.onerror = () => {};
  }

  feed(chunk) {
    const buf = new Uint8Array(this.buf.length + chunk.length);
    buf.set(this.buf);
    buf.set(chunk, this.buf.length);
    this.buf = buf;
    for (;;) {
      let p;
      try {
        p = parse(this.buf);
      } catch {
        return this.drop();
      }
      if (!p) return;
      this.buf = this.buf.slice(p.size);
      const kind = p.type >> 4;
      if (kind === 2) {
        if (p.body[1] !== 0) return this.drop();
        this.ws.send(packet(0x82, [0, 1, ...str(this.topic), 0]));
      } else if (kind === 9) {
        this.up = true;
        this.tries = 0;
        this.onStatus();
      } else if (kind === 3) {
        const at = 2 + (p.body[0] << 8) + p.body[1];
        this.onMessage(p.body.slice(at));
      }
    }
  }

  send(payload) {
    if (this.up && this.ws.readyState === 1) this.ws.send(packet(0x30, [...str(this.topic), ...payload]));
  }

  check() {
    if (this.closed) return;
    const now = Date.now();
    if (this.ws && now - this.lastIn > 12000) return this.drop();
    if (this.up && now - this.lastPing > 10000) {
      this.lastPing = now;
      this.ws.send(packet(0xc0, []));
    }
  }

  drop() {
    const ws = this.ws;
    this.ws = null;
    try { ws?.close(); } catch { /* already closed */ }
    this.lost();
  }

  lost() {
    this.ws = null;
    this.up = false;
    this.onStatus();
    if (this.closed) return;
    clearTimeout(this.retry);
    this.retry = setTimeout(() => this.open(), Math.min(8000, 600 * 2 ** this.tries++));
  }

  wake() {
    if (!this.closed && !this.up) {
      this.tries = 0;
      const ws = this.ws;
      this.ws = null;
      try { ws?.close(); } catch { /* already closed */ }
      this.open();
    }
  }

  close() {
    this.closed = true;
    clearInterval(this.timer);
    clearTimeout(this.retry);
    this.drop();
  }
}

// ---- Encryption ----

export async function roomKeys(code) {
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('too-many-crooks/1'), iterations: 100000 }, base, 384));
  const key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const topic = 'tmc1/' + [...bits.slice(32)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return { key, topic };
}

export async function seal(key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj))));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv);
  out.set(ct, 12);
  return out;
}

export async function unseal(key, bytes) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12));
  return JSON.parse(dec.decode(pt));
}

export async function connect(code, onMessage, onStatus = () => {}, urls = RELAYS) {
  const { key, topic } = await roomKeys(code);
  const got = async (bytes) => {
    let msg;
    try {
      msg = await unseal(key, bytes);
    } catch {
      return; // Not from this room.
    }
    onMessage(msg);
  };
  const relays = urls.map((u) => new Relay(u, topic, got, () => onStatus(relays?.filter((r) => r.up).length || 0)));
  return {
    async send(obj) {
      const bytes = await seal(key, obj);
      for (const r of relays) r.send(bytes);
    },
    wake: () => relays.forEach((r) => r.wake()),
    close: () => relays.forEach((r) => r.close()),
    relays,
  };
}
