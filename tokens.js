// The only code that opens transcripts. From inside them it keeps only, per message, its id, its day and four token counts,
// and per session the family and version of the model that answered last.
// File paths and session ids (from the file names) stay in memory and are never logged or sent. No other text from a file is kept, logged or returned. A line that will not parse is dropped in silence, because the parser's error quotes it.
const fs = require("fs").promises, path = require("path");

const CHUNK = 4 << 20, count = n => Number.isFinite(n) && n > 0 ? n : 0;
const four = u => [u?.input_tokens, u?.output_tokens, u?.cache_creation_input_tokens, u?.cache_read_input_tokens].map(count); // [input, output, cache write, cache read]
// The top-level numbers leave out advisor calls, and on some lines are all zero with the numbers only in the list of steps.
function used(u) {
  const steps = Array.isArray(u.iterations) ? u.iterations : [], add = type => steps.reduce((sum, i) => i?.type === type ? four(i).map((n, k) => n + sum[k]) : sum, [0, 0, 0, 0]);
  const own = add("message"), advisor = add("advisor_message"); return four(u).map((n, k) => Math.max(n, own[k]) + advisor[k]);
}
const dayOf = t => { const d = new Date(t); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate() }; // local time

// the family and version in a model id, "claude-sonnet-5-6" -> sonnet 5.6; anything else found in that field is ignored
const rank = id => { const m = /^claude-([a-z]+)-(\d{1,2})(?:-(\d{1,2}))?(?:-\d{8})?$/.exec(id); return m && { tier: m[1], ver: m[3] ? `${m[2]}.${m[3]}` : m[2] } };

// <dir>/<session>.jsonl and <dir>/<session>/subagents/**.jsonl. Nothing else: other folders hold saved tool output.
async function transcripts(dir) {
  const out = [], entries = d => fs.readdir(d, { withFileTypes: true }).catch(() => []);
  async function under(d, session) { for (const e of await entries(d)) { const p = path.join(d, e.name); if (e.isDirectory()) await under(p, session); else if (e.name.endsWith(".jsonl")) out.push([p, session, false]) } }
  for (const e of await entries(dir)) if (e.isDirectory()) await under(path.join(dir, e.name, "subagents"), e.name); else if (e.name.endsWith(".jsonl")) out.push([path.join(dir, e.name), e.name.slice(0, -6), true]); // true: the session's own transcript
  return out;
}

// ponytail: counts live in memory, so every start reads all files once; save them to disk if that gets slow
function meter(dir) {
  const done = new Map(), seen = new Map(), sessions = new Map(), models = new Map(); let changed = false; // file -> bytes read; message id -> what was counted; session -> {all, days}; session -> {tier, ver, at}
  function line(session, text, own) {
    if (!text.includes('"usage"')) return;
    let o; try { o = JSON.parse(text) } catch { return }
    const id = o?.message?.id, u = o?.message?.usage; if (typeof id !== "string" || !u) return;
    const r = own && rank(o.message.model); if (r) models.set(session, { ...r, at: Date.parse(o.timestamp) || 0 }); // subagents often run on another model
    let was = seen.get(id); if (!was) seen.set(id, was = { session, day: dayOf(o.timestamp), v: [0, 0, 0, 0] });
    // one message is written on several lines, and again in forked sessions: only what is higher than before is added
    const more = used(u).map((n, k) => Math.max(0, n - was.v[k])); if (!more.some(Boolean)) return;
    let s = sessions.get(was.session); if (!s) sessions.set(was.session, s = { all: [0, 0, 0, 0], days: new Map() });
    let day = s.days.get(was.day); if (!day) s.days.set(was.day, day = [0, 0, 0, 0]);
    more.forEach((n, k) => { was.v[k] += n; s.all[k] += n; day[k] += n }); changed = true;
  }
  // reads only what was added since last time, and stops after the last whole line
  async function read(file, session, size, own) {
    let at = done.get(file) || 0; if (size < at) at = 0; if (size === at) return;
    const h = await fs.open(file);
    try {
      const buf = Buffer.alloc(CHUNK); let rest = Buffer.alloc(0), pos = at;
      while (pos < size) {
        const { bytesRead } = await h.read(buf, 0, Math.min(CHUNK, size - pos), pos); if (!bytesRead) break; pos += bytesRead;
        const all = Buffer.concat([rest, buf.subarray(0, bytesRead)]), end = all.lastIndexOf(10) + 1;
        if (end) for (const l of all.toString("utf8", 0, end).split("\n")) line(session, l, own);
        rest = all.subarray(end);
      }
      done.set(file, pos - rest.length);
    } finally { await h.close() }
  }
  return {
    async scan() { // true when a number changed
      changed = false;
      const files = await Promise.all((await transcripts(dir)).map(async ([f, s, own]) => [f, s, await fs.stat(f).catch(() => null), own]));
      // oldest first, so a message copied into a forked session stays with the session that made it
      for (const [f, s, st, own] of files.filter(x => x[2]).sort((a, b) => a[2].birthtimeMs - b[2].birthtimeMs)) await read(f, s, st.size, own).catch(() => {}); // the error would name the file; try again next time
      return changed;
    },
    totals: day => new Map([...sessions].map(([id, s]) => [id, { today: [...s.days.get(day) || [0, 0, 0, 0]], all: [...s.all], ...models.has(id) && { model: models.get(id) } }])),
  };
}
module.exports = { meter, dayOf };
