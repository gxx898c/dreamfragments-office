// Agent office. Start: node office/server.js   then open http://127.0.0.1:8877
// Reads the names and last-modified times of transcripts and of the top level of working episode folders. tokens.js also opens the transcripts, and keeps
// only token counts, message ids, days and each session's model family and version. File paths and session ids (from the file names) are held in memory to do the counting, and are never logged or sent.
// No chat text or tool data is kept, logged or sent. Local only, no commands accepted.
const crypto = require("crypto"), http = require("http"), fs = require("fs"), fsp = fs.promises, os = require("os"), path = require("path");
const { meter, dayOf } = require("./tokens.js");
const ROOT = path.join(__dirname, ".."), PUBLIC = path.join(__dirname, "public");

// The only files outside office/public that can be served: fixed address -> fixed file
const ART = Object.fromEntries(Object.entries({
  "/art/mali.png": "show-manee/images/mali-lantern-parts.png", "/art/mali-arm.png": "show-manee/images/mali-arms-front-parts.png",
  "/art/malai.png": "show-manee/images/malai-garland-parts.png",
  "/art/itim.ttf": "style/fonts/Itim-Regular.ttf",
}).map(([url, file]) => [url, path.join(ROOT, file)]));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".png": "image/png", ".ttf": "font/ttf", ".glb": "model/gltf-binary" };

// address -> file on disk, or null when it is not allowed
function resolveUrl(rawUrl, dir = PUBLIC) {
  let p; try { p = decodeURIComponent(rawUrl.split("?")[0]) } catch { return null }
  if (Object.hasOwn(ART, p)) return ART[p];
  if (p === "/") p = "/index.html";
  if (!/^(\/[\w-][\w.-]*)+$/.test(p) || p.includes("..")) return null; // no "..", "\", ":", empty or dot-first parts
  const f = path.join(dir, p);
  return f.startsWith(dir + path.sep) && TYPES[path.extname(f)] ? f : null;
}

const mtime = f => fsp.stat(f).then(s => s.mtimeMs, () => 0);
const newest = async files => Math.max(0, ...await Promise.all(files.map(mtime)));

// the robot id of a session with no desk: a short hash, never the session id itself
const guestId = s => "guest-" + crypto.createHash("sha1").update(s).digest("hex").slice(0, 8);

// {session id: last change in ms}. A session's subagents write in <id>/subagents/, and count as the session.
async function sessionTimes(dir) {
  const out = {}, names = await fsp.readdir(dir).catch(() => []);
  await Promise.all(names.filter(n => n.endsWith(".jsonl")).map(async n => {
    const id = n.slice(0, -6), sub = path.join(dir, id, "subagents");
    const kids = (await fsp.readdir(sub).catch(() => [])).filter(k => k.endsWith(".jsonl")).map(k => path.join(sub, k));
    out[id] = await newest([path.join(dir, n), ...kids]);
  }));
  return out;
}

// The working/idle rule; "here" stays true for leaveSeconds after the work stopped, then the robot goes home. times = sessionTimes(), watched = {desk id: newest change of its render folders}
function deskStates(cfg, times, watched, now) {
  const fresh = (t, more = 0) => now - t < (cfg.workingSeconds + more) * 1000, stay = cfg.leaveSeconds ?? 300, known = new Set(cfg.desks.flatMap(d => d.sessions));
  const desks = cfg.desks.map(({ id, name, sign, label, sessions }) => { const t = Math.max(watched[id] || 0, ...sessions.map(s => times[s] || 0)); return { id, name, sign, label, working: fresh(t), here: fresh(t, stay) } });
  // every session without a desk gets its own robot
  const guests = Object.keys(times).filter(s => !known.has(s) && fresh(times[s], stay)).map(s => ({ id: guestId(s), sign: "แขก", label: "งานอื่น ๆ", working: fresh(times[s]), here: true }));
  return [...desks, ...guests];
}

// Adds token numbers: desk.tok for each robot (and desk.rank, the model its newest session last answered with), and the board (everybody's total today, and who used most). totals = meter.totals(today)
function usage(cfg, desks, totals) {
  const owner = new Map(cfg.desks.flatMap(d => d.sessions.map(s => [s, d]))), rows = new Map(), none = () => ({ today: [0, 0, 0, 0], all: [0, 0, 0, 0] });
  for (const [s, t] of totals) {
    const d = owner.get(s), id = d ? d.id : guestId(s), row = rows.get(id) || { id, sign: d?.sign || "แขก", name: d?.name, tok: none() }; rows.set(id, row);
    if (t.model && !(row.model?.at >= t.model.at)) row.model = t.model;
    for (const k of ["today", "all"]) t[k].forEach((n, i) => { row.tok[k][i] += n });
  }
  for (const d of desks) { const r = rows.get(d.id); d.tok = r?.tok || none(); if (r?.model) d.rank = { tier: r.model.tier, ver: r.model.ver }; }
  const all = [...rows.values()];
  return { today: all.reduce((sum, r) => sum.map((n, i) => n + r.tok.today[i]), [0, 0, 0, 0]),
    top: all.map(({ id, sign, name, tok: { today: v } }) => ({ id, sign, name, n: v[0] + v[1] + v[2] })).filter(r => r.n).sort((a, b) => b.n - a.n).slice(0, 5) }; // cache reads are left out: they would swamp the rest
}

// What a working desk seems to be doing: a guess from the newest thing at the top of its episode folder (not walked: that was slow).
// Only these fixed words reach the browser, never a file name. First match wins; anything not listed (logs, notes, backups) is ignored.
const DOING = [[/^(final|frames|cut|video|hi)\/$/, "เรนเดอร์ภาพ"], [/^audio\/$/, "ทำเสียง"], [/^subs\.ass$/, "ใส่ซับไทย"], [/^cover/, "ทำปก"], [/^(final|picture|animatic).*\.mp4$/, "ประกอบวิดีโอ"], [/^look\/$/, "ตรวจภาพ"], [/^images\/$/, "ทำภาพ"], [/^anim\/$|\.py$|^cut\.js$/, "จัดฉาก"], [/^(direction|STORY)\.md$/, "เขียนบท"], [/^package\.md$/, "เขียนแคปชัน"]], WORKING = "กำลังทำงาน", RECENT = 10 * 60e3;
async function doing(dir, now) {
  let best = WORKING, at = now - RECENT;
  await Promise.all((await fsp.readdir(dir, { withFileTypes: true }).catch(() => [])).map(async e => {
    const w = DOING.find(([r]) => r.test(e.name + (e.isDirectory() ? "/" : "")))?.[1]; if (!w) return;
    const t = await mtime(path.join(dir, e.name)); if (t > at) { at = t; best = w }
  }));
  return best;
}

// One table row's long status text -> a short word. Whichever is written first wins: approved, or waiting for the owner.
function shortStatus(s) {
  const at = r => { const i = s.search(r); return i < 0 ? Infinity : i }, ok = at(/ผ่านแล้ว|ดูแล้ว\s*ผ่าน|โอเคแล้ว/), wait = at(/รอเจ้าของ/);
  if (/เสร็จแล้ว|ผ่านแล้ว|มีวิดีโอตอนเต็ม/.test(s)) return ok < wait ? "พร้อมโพสต์" : wait < Infinity ? "รอตรวจ" : "เสร็จแล้ว";
  return /อนุมัติ/.test(s) ? "รออนุมัติ" : "กำลังทำ";
}
function parseBoard(md, show) {
  const rows = md.split("\n").filter(l => l.startsWith("|")).map(l => l.split("|").slice(1, -1).map(c => c.replace(/\*\*/g, "").trim()));
  const col = r => (rows[0] || []).findIndex(h => r.test(h)), ep = col(/^ตอนที่/), name = col(/^(ชื่อตอน|เรื่อง)$/), st = col(/^สถานะ/);
  if (ep < 0 || name < 0 || st < 0) return [];
  return rows.slice(2).filter(r => /^EP\d+$/.test(r[ep])).map(r => ({ show, ep: r[ep], name: (/ยังไม่มีชื่อไทย/.test(r[name]) ? "ยังไม่มีชื่อไทย" : r[name].replace(/\s*\(.*\)/, "")).slice(0, 40), status: shortStatus(r[st] || "") }));
}

const okHost = (h, port) => h === `127.0.0.1:${port}` || h === `localhost:${port}`; // blocks other web pages that point a name at this machine
function start({ port = 8877, transcripts, configFile = path.join(__dirname, "desks.json"), pollMs = 2000 } = {}) {
  const clients = new Set(); let last = "", board = [], ticks = 0, closed = false, counted = false;
  // counting runs on its own: the first pass reads every transcript, and the robots must not wait for it
  const tokens = meter(transcripts);
  async function tally() { await tokens.scan().then(() => { counted = true }, () => console.error("นับ token ไม่ได้")); if (!closed) counting = setTimeout(tally, pollMs) }
  const readBoard = async () => (await Promise.all([["README.md", "เศษฝัน"], ["show-manee/README.md", "มานี่"]].map(async ([f, show]) => parseBoard(await fsp.readFile(path.join(ROOT, f), "utf8").catch(() => ""), show)))).flat();
  async function poll() {
    try {
      const cfg = JSON.parse(await fsp.readFile(configFile, "utf8")); // read every time, so edits show without a restart
      if (ticks++ % 15 === 0) board = await readBoard();
      const watched = Object.fromEntries(await Promise.all(cfg.desks.map(async d => [d.id, await newest((d.watch || []).map(w => path.join(ROOT, w)))])));
      const desks = deskStates(cfg, await sessionTimes(transcripts), watched, Date.now());
      await Promise.all(desks.filter(d => d.working).map(async d => { const f = cfg.desks.find(c => c.id === d.id)?.folder; d.doing = f ? await doing(path.join(ROOT, f), Date.now()) : WORKING }));
      const msg = JSON.stringify({ desks, board, tokens: counted ? usage(cfg, desks, tokens.totals(dayOf(Date.now()))) : null });
      if (msg !== last) { last = msg; for (const c of clients) c.write(`data: ${msg}\n\n`) }
    } catch (e) { console.error("อ่านข้อมูลไม่ได้:", e.message) }
    if (!closed) timer = setTimeout(poll, pollMs); // the next poll starts only after this one ends: the disk can be slow
  }
  const srv = http.createServer((q, s) => {
    const end = c => { s.writeHead(c); s.end() };
    if (!okHost(q.headers.host, srv.address().port)) return end(403);
    if (q.method !== "GET") return end(405);
    s.setHeader("X-Content-Type-Options", "nosniff"); s.setHeader("Cache-Control", "no-cache");
    s.setHeader("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self' blob:");
    if (q.url === "/events") {
      s.writeHead(200, { "Content-Type": "text/event-stream" }); s.write(last ? `data: ${last}\n\n` : ": hello\n\n");
      clients.add(s); return q.on("close", () => clients.delete(s));
    }
    const f = resolveUrl(q.url); if (!f) return end(404);
    fs.createReadStream(f).on("open", () => s.setHeader("Content-Type", TYPES[path.extname(f)])).on("error", () => end(404)).pipe(s);
  });
  let timer, counting; poll(); tally();
  srv.on("close", () => { closed = true; clearTimeout(timer); clearTimeout(counting) });
  return new Promise((ok, no) => srv.on("error", no).listen(port, "127.0.0.1", () => ok(srv)));
}
module.exports = { resolveUrl, sessionTimes, deskStates, parseBoard, shortStatus, doing, usage, start };

if (require.main === module) start({ port: +process.env.PORT || 8877, transcripts: process.env.TRANSCRIPTS || path.join(os.homedir(), ".claude/projects/D--0-claude-dreamfragments-ai") })
  .then(s => console.log(`ห้องทำงานเปิดแล้ว: http://127.0.0.1:${s.address().port}  (ปิด: Ctrl+C)`), e => { console.error(e.code === "EADDRINUSE" ? "พอร์ตนี้มีคนใช้อยู่ ลองตั้ง PORT เป็นเลขอื่น" : e.message); process.exit(1) });
