// Self-check: node office/check.js   (uses a made-up transcript folder, never the real one)
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), http = require("http"), S = require("./server.js");
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "office-")), now = Date.now(), touch = (f, ago) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, "SECRET"); fs.utimesSync(f, new Date(now - ago * 1000), new Date(now - ago * 1000)) };
  touch(path.join(dir, "aaa.jsonl"), 10); touch(path.join(dir, "bbb.jsonl"), 500); touch(path.join(dir, "ccc.jsonl"), 500); touch(path.join(dir, "ccc/subagents/agent-1.jsonl"), 5); touch(path.join(dir, "old.jsonl"), 9000);
  const cfg = { workingSeconds: 120, desks: [["a", "aaa"], ["b", "bbb"], ["c", "ccc"], ["r", "none"]].map(([id, s]) => ({ id, sign: id, label: id, sessions: [s] })) };
  const run = async (watched = {}, at = now) => Object.fromEntries(S.deskStates(cfg, await S.sessionTimes(dir), watched, at).map(d => [d.id, d.working]));
  // working / idle, subagents, unknown old session does not light the guest desk
  assert.deepEqual(await run(), { a: true, b: false, c: true, r: false });
  assert.equal((await run({}, now + 109e3)).a, true); assert.equal((await run({}, now + 111e3)).a, false);
  assert.equal((await run({ r: now - 1000 })).r, true); // quiet transcript, new render files
  touch(path.join(dir, "new.jsonl"), 1); touch(path.join(dir, "new2.jsonl"), 1); const g = Object.entries(await run()).filter(([id]) => id.startsWith("guest-")); assert.deepEqual(g.map(x => x[1]), [true, true]); assert.notEqual(g[0][0], g[1][0]); // two unknown sessions, two robots
  // what the sign says: newest known thing, never an old one, never an unknown name
  const ep = path.join(dir, "episode"), says = () => S.doing(ep, now); assert.equal(await says(), "กำลังทำงาน");
  touch(path.join(ep, "audio/a.mp3"), 0); fs.utimesSync(path.join(ep, "audio"), new Date(now), new Date(now - 3600e3)); assert.equal(await says(), "กำลังทำงาน"); // an hour old
  touch(path.join(ep, "film.py"), 60); assert.equal(await says(), "จัดฉาก"); touch(path.join(ep, "cover.py"), 30); assert.equal(await says(), "ทำปก");
  touch(path.join(ep, "PROGRESS.md"), 5); touch(path.join(ep, "film.py.bak"), 5); assert.equal(await says(), "ทำปก"); touch(path.join(ep, "final.mp4"), 1); assert.equal(await says(), "ประกอบวิดีโอ");
  // goes home leaveSeconds after the work stopped, not before
  const here = async at => S.deskStates({ ...cfg, leaveSeconds: 300 }, await S.sessionTimes(dir), {}, at)[0].here; assert.equal(await here(now + 409e3), true); assert.equal(await here(now + 411e3), false);
  // board
  const md = "| ตอนที่ | เรื่อง | โฟลเดอร์ | สถานะ |\n|---|---|---|---|\n| **EP01** | ก (ข) | x | เจ้าของช่องดูแล้วผ่าน เสร็จแล้ว |\n| EP02 | ค | x | เสร็จแล้ว รอเจ้าของช่องดู เสียงผ่านแล้ว |\n| EP03 | ง | x | บทเสร็จ รอเจ้าของช่องอนุมัติ |\n| มานี่ EP01 | จ | x | ผ่านแล้ว |";
  assert.deepEqual(S.parseBoard(md, "s").map(r => [r.ep, r.name, r.status]), [["EP01", "ก", "พร้อมโพสต์"], ["EP02", "ค", "รอตรวจ"], ["EP03", "ง", "รออนุมัติ"]]);
  // tokens (made-up transcripts): numbers only, every message once
  const M = require("./tokens.js"), td = fs.mkdtempSync(path.join(os.tmpdir(), "office-tok-")), d0 = new Date(), today = M.dayOf(d0);
  const at = (days, h, m) => new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + days, h, m).toISOString();
  const line = (id, [i, o, w, r], when = at(0, 0, 1), extra = {}) => JSON.stringify({ type: "assistant", timestamp: when, message: { id, model: "SECRET-model", content: [{ type: "text", text: "SECRET C:\\Users\\x me@example.com \"usage\"" }], usage: { input_tokens: i, output_tokens: o, cache_creation_input_tokens: w, cache_read_input_tokens: r, ...extra } } }) + "\n";
  const put = (f, text, how = "writeFileSync") => { fs.mkdirSync(path.dirname(path.join(td, f)), { recursive: true }); fs[how](path.join(td, f), text) }, add = (f, text) => put(f, text, "appendFileSync");
  put("s1.jsonl", line("msg-1", [1, 2, 3, 4]).repeat(2) + line("msg-2", [10, 5, 0, 0]) + line("msg-2", [10, 50, 0, 0]) + 'broken "usage" SECRET\n');
  put("s1/subagents/agent-1.jsonl", line("msg-1", [1, 2, 3, 4]) + line("msg-3", [100, 0, 0, 0])); // msg-1 is also in the parent
  put("s1/tool-results/out.jsonl", line("msg-9", [9e6, 0, 0, 0])); // a saved tool output is not a transcript
  put("s2.jsonl", line("msg-1", [1, 2, 3, 4]) + line("msg-4", [0, 7, 0, 0], at(-1, 23, 59))); // a forked session repeats history
  const meter = M.meter(td), sum = async () => { await meter.scan(); return meter.totals(today) };
  let t = await sum();
  assert.deepEqual(t.get("s1"), { today: [111, 52, 3, 4], all: [111, 52, 3, 4] }); assert.deepEqual(t.get("s2"), { today: [0, 0, 0, 0], all: [0, 7, 0, 0] }); // 23:59 yesterday is not today, 00:01 is
  assert.equal(await meter.scan(), false); // nothing new, nothing recounted
  add("s1.jsonl", line("msg-5", [1, 0, 0, 0])); assert.equal((await sum()).get("s1").all[0], 112);
  const half = line("msg-6", [1000, 0, 0, 0]); add("s1.jsonl", half.slice(0, 40)); assert.equal((await sum()).get("s1").all[0], 112); add("s1.jsonl", half.slice(40)); assert.equal((await sum()).get("s1").all[0], 1112);
  put("s1.jsonl", line("msg-1", [1, 2, 3, 4]) + line("msg-7", [1, 0, 0, 0])); assert.equal((await sum()).get("s1").all[0], 1113); // the file shrank
  add("s1.jsonl", line("msg-8", [1, 1, 0, 0], at(0, 0, 2), { iterations: [{ type: "message", input_tokens: 1, output_tokens: 1 }, { type: "advisor_message", input_tokens: 500, output_tokens: 20 }] }) + line("msg-10", ["SECRET", -5, null, 1]));
  t = await sum(); assert.deepEqual(t.get("s1").all, [1614, 73, 3, 5]); // advisor tokens added once; only real numbers count
  // some real lines show zero on top and keep the numbers in the list of steps
  put("s4.jsonl", line("msg-11", [0, 0, 0, 0], at(0, 0, 3), { iterations: [{ type: "message", input_tokens: 2, output_tokens: 9, cache_creation_input_tokens: 4, cache_read_input_tokens: 6 }] }));
  t = await sum(); assert.deepEqual(t.get("s4").all, [2, 9, 4, 6]); t.delete("s4");
  // the board: a desk sums its sessions, a session with no desk stays anonymous, biggest first
  const cf = { desks: [{ id: "a", name: "ก", sign: "A", sessions: ["s1", "s2"] }] }, robots = [{ id: "a" }, { id: "quiet" }], board = S.usage(cf, robots, new Map([...t, ["s3-private-id", { today: [5000, 0, 0, 0], all: [5000, 0, 0, 0] }]]));
  assert.deepEqual(robots[0].tok.all, [1614, 80, 3, 5]); assert.deepEqual(robots[1].tok.today, [0, 0, 0, 0]);
  assert.deepEqual(board.today, [6614, 73, 3, 5]); assert.deepEqual(board.top.map(r => [r.sign, r.n]), [["แขก", 5000], ["A", 1690]]); assert.doesNotMatch(JSON.stringify(board), /private|SECRET|msg-/);
  // the model in use: the newest answer in the session's own transcript; subagents and odd values do not count
  const said = (id, model, when) => line(id, [1, 0, 0, 0], when).replace("SECRET-model", model);
  put("m1.jsonl", said("msg-20", "claude-opus-5-5", at(0, 0, 1)) + said("msg-21", "claude-sonnet-5-6", at(0, 0, 2)) + said("msg-22", "<synthetic>", at(0, 0, 3)) + said("msg-23", "claude-SECRET-1", at(0, 0, 3)));
  put("m1/subagents/agent-1.jsonl", said("msg-24", "claude-haiku-4-5-20251001", at(0, 0, 9)));
  put("m2.jsonl", said("msg-25", "claude-fable-5-2", at(0, 0, 5)));
  put("m3.jsonl", said("msg-26", "claude-haiku-4-5-20251001", at(0, 0, 1)));
  t = await sum();
  assert.deepEqual(["m1", "m2", "m3"].map(s => t.get(s).model.tier + " " + t.get(s).model.ver), ["sonnet 5.6", "fable 5.2", "haiku 4.5"]); assert.equal(t.get("s1").model, undefined);
  const two = [{ id: "a" }, { id: "quiet" }]; S.usage({ desks: [{ id: "a", sign: "A", sessions: ["m2", "m1"] }] }, two, t);
  assert.deepEqual(two[0].rank, { tier: "fable", ver: "5.2" }); assert.equal(two[1].rank, undefined); // a desk shows its newest session
  fs.rmSync(td, { recursive: true });
  // server: raw requests, because fetch() would tidy ".." away before sending
  fs.appendFileSync(path.join(dir, "aaa.jsonl"), "\n" + said("msg-secret-id", "claude-opus-5-6", new Date().toISOString()).replace('"input_tokens":1,"output_tokens":0,"cache_creation_input_tokens":0,"cache_read_input_tokens":0', '"input_tokens":40,"output_tokens":2,"cache_creation_input_tokens":0,"cache_read_input_tokens":9'));
  const srv = await S.start({ port: 0, transcripts: dir, pollMs: 300 }), port = srv.address().port;
  const get = (p, o = {}) => new Promise((ok, no) => { const q = http.request({ host: "127.0.0.1", port, path: p, ...o }, r => { let b = ""; r.on("data", c => { b += c; if (p === "/events") { r.destroy(); ok([r.statusCode, b]) } }).on("end", () => ok([r.statusCode, b])).on("error", () => {}) }); q.on("error", no).end() });
  for (const p of ["/../server.js", "/../desks.json", "/%2e%2e/desks.json", "/%2e%2e%2fdesks.json", "/..%5cdesks.json", "/a/../../desks.json", "/art/../../desks.json", "/C:/Windows/win.ini", "//etc/passwd", "/desks.json", "/server.js", "/%00", "/%zz", "/__proto__"]) assert.equal((await get(p))[0], 404, p);
  assert.equal((await get("/art/malai.png"))[0], fs.existsSync(path.join(__dirname, "../show-manee/images/malai-garland-parts.png")) ? 200 : 404); // the channel art lives outside this folder
  assert.equal((await get("/art/malai.png", { method: "POST" }))[0], 405);
  assert.equal((await get("/art/malai.png", { headers: { host: "evil.example" } }))[0], 403);
  assert.equal(srv.address().address, "127.0.0.1");
  // what the browser gets: no session ids, no paths, no contents
  await new Promise(r => setTimeout(r, 2500));
  const [, ev] = await get("/events"); assert.match(ev, /"guest-[0-9a-f]{8}"/); assert.match(ev, /"doing":"กำลังทำงาน"/); assert.doesNotMatch(ev, /51bff821|SECRET|msg-|example\.com|"model"|[A-Z]:\\|\.jsonl|show-manee|"folder"/); assert.match(ev, /"tokens":\{"today":\[40,2,0,9\]/); assert.match(ev, /"rank":\{"tier":"opus","ver":"5\.6"\}/); assert.doesNotMatch(ev, /claude-/);
  srv.close(); srv.closeAllConnections(); fs.rmSync(dir, { recursive: true });
  console.log("ok: rule, mapping, guest, render sign, studio sign, board, path traversal, privacy, tokens"); process.exit(0);
})().catch(e => { console.error(e); process.exit(1) });
