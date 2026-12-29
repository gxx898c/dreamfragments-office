// The room. Units: metres; x right, y up, z towards the viewer. Everything it knows comes from /events.
import * as T from "three";
import { GLTFLoader } from "/vendor/GLTFLoader.js";
const $ = id => document.getElementById(id), note = t => { $("note").hidden = !t; $("note").textContent = t || "" };
addEventListener("error", e => note("ห้องเปิดไม่สำเร็จ: " + e.message)); addEventListener("unhandledrejection", e => note("ห้องเปิดไม่สำเร็จ: " + e.reason));
const tall = innerHeight > innerWidth, motion = matchMedia("(prefers-reduced-motion: reduce)");
addEventListener("resize", () => (innerHeight > innerWidth) !== tall ? location.reload() : fit());

const ask = new URLSearchParams(location.search); let forced = ask.has("move") ? false : null; const calm = () => forced ?? motion.matches;
// ---- layout: a wide room for 16:9, a deep one for 9:16
const GAP = 2.3, L = tall
  ? { w: 8.4, back: -9.0, front: 9.3, cols: 3, rows: [-6.9, -4.1, -1.3, 1.5], editor: [1.5, 4.4], sofa: [-2.3, 4.35], cat: [-3.15, 4.75], studio: [-2.95, 2.95, 6.8, 9.0], aisle: 2.75, home: [-.1, 3.1], cam: [0, 15, 17], look: [0, 0, .1], fov: 45, board: [6, 2.7, 2.0], shelves: [], window: null, plants: [[-3.8, -8.3], [3.8, -8.3], [3.75, 5.6], [-3.75, 2.6]] }
  : { w: 16.6, back: -4.6, front: 5.2, cols: 6, rows: [-2.95, .2], editor: [0, 3.0], sofa: [-5.2, 3.0], cat: [-3.9, 2.4], studio: [1.8, 5.9, 2.0, 4.6], aisle: 1.45, home: [1.15, 1.75], cam: [0, 10.6, 13.6], look: [0, .55, -.35], fov: 30, board: [7.0, 2.3, 1.95], shelves: [-6.6, -4.6], window: 5.6, plants: [[-7.9, -.9], [7.9, -4.0], [7.9, .9], [3.95, -4.2]] };

const R = new T.WebGLRenderer({ antialias: true }); R.setPixelRatio(1); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.35;
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; document.body.prepend(R.domElement);
const S = new T.Scene(); S.background = new T.Color("#2a1d2b"); const cam = new T.PerspectiveCamera(L.fov, 1, .1, 60);
function fit() { R.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; const want = tall ? 9 / 16 : 16 / 9; cam.fov = 2 * Math.atan(Math.tan(L.fov * Math.PI / 360) * Math.max(1, want / cam.aspect)) * 180 / Math.PI; cam.updateProjectionMatrix() } fit();

// ---- helpers
const add = (o, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); S.add(o); return o };
const canvas = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); return c };
const tex = c => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t };
const std = o => new T.MeshStandardMaterial({ roughness: .9, ...o }), box = (w, h, d, m) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.receiveShadow = true; return o };
const plane = (w, h, m) => new T.Mesh(new T.PlaneGeometry(w, h), m), img = src => new Promise((ok, no) => { const i = new Image; i.onload = () => ok(i); i.onerror = () => no(src); i.src = src });
const glowTex = tex(canvas(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,205,120,1)"); r.addColorStop(.35, "rgba(255,180,90,.38)"); r.addColorStop(1, "rgba(255,160,70,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128) }));
const glow = k => new T.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: k, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false });
const fitText = (g, s, x, y, max, size) => { do g.font = size + "px Itim"; while (g.measureText(s).width > max && --size > 10); g.fillText(s, x, y) };

const [glb, malaiImg, maliImg, armImg] = await Promise.all([new GLTFLoader().loadAsync("/office.glb"), img("/art/malai.png"), img("/art/mali.png"), img("/art/mali-arm.png"), document.fonts.load("40px Itim", "กA")]);
const put = (name, x, z, y = 0, ry = 0, s = 1) => { const o = glb.scene.getObjectByName(name).clone(); o.traverse(m => { m.castShadow = m.receiveShadow = true }); o.rotation.y = ry; o.scale.setScalar(s); return add(o, x, y, z) };

// ---- shell
const D = L.front - L.back, mid = (L.front + L.back) / 2, H = tall ? 4.1 : 3.7;
const wood = tex(canvas(1024, 1024, (g, w) => { for (let r = 0; r < 8; r++) for (let k = -1; k < 3; k++) { const v = (r * 7 + k * 5) % 6; g.fillStyle = ["#9a6440", "#a36b45", "#925d3b", "#a87049", "#9c6742", "#8d5939"][(v + 6) % 6]; g.fillRect(k * 420 + (r % 3) * 140, r * 128, 418, 126); g.globalAlpha = .1; g.fillStyle = "#4a2a18"; for (let j = 0; j < 4; j++) g.fillRect(k * 420 + (r % 3) * 140, r * 128 + 20 + j * 27 + v * 2, 418, 2); g.globalAlpha = 1 } })); wood.wrapS = wood.wrapT = T.RepeatWrapping; wood.repeat.set(L.w / 3.2, D / 3.2);
const floor = add(plane(L.w, D, std({ map: wood })), 0, 0, mid); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
const wall = std({ color: "#dcae86" }), panel = std({ color: "#3f6f66" }), trim = std({ color: "#efe0bf" });
add(box(L.w, H, .1, wall), 0, H / 2, L.back - .05); add(box(L.w, .9, .04, panel), 0, .45, L.back + .02); add(box(L.w, .07, .08, trim), 0, .93, L.back + .03);
for (const s of [-1, 1]) { add(box(.1, H, D, wall), s * (L.w / 2 + .05), H / 2, mid); add(box(.04, .9, D, panel), s * (L.w / 2 - .02), .45, mid); add(box(.08, .07, D, trim), s * (L.w / 2 - .03), .93, mid) }
const rug = (x, z, w, d, a, b) => { const o = add(plane(w, d, std({ map: tex(canvas(512, Math.round(512 * d / w), (g, W, H) => { g.fillStyle = a; g.fillRect(0, 0, W, H); g.strokeStyle = b; g.lineWidth = 10; g.strokeRect(22, 22, W - 44, H - 44); g.lineWidth = 4; g.strokeRect(42, 42, W - 84, H - 84) })) })), x, .012, z); o.rotation.x = -Math.PI / 2; o.receiveShadow = true };
rug(L.sofa[0] + .1, L.sofa[1] + .35, 3.1, 2.4, "#b5563f", "#f2c879"); rug(L.editor[0], L.editor[1] - .1, 2.7, 2.1, "#3d4f80", "#e8b04a");

// ---- light: warm evening; one shadow light that is only redrawn when somebody moves
S.add(new T.HemisphereLight("#ffe6cc", "#7a5c6c", 1.25)); const sun = add(new T.DirectionalLight("#ffd0a0", 1.3), -5, 9, 7); sun.target.position.set(0, 0, mid); S.add(sun.target); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02;
Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, far: 32 });
const bulbs = Math.round(L.w * 2.2), str = new T.InstancedMesh(new T.SphereGeometry(.045, 10, 8), new T.MeshBasicMaterial({ color: "#ffd98a", toneMapped: false }), bulbs), m4 = new T.Matrix4(); // string lights on the back wall
for (let i = 0; i < bulbs; i++) { const u = i / (bulbs - 1), k = u * (tall ? 4 : 7) % 1; str.setMatrixAt(i, m4.makeTranslation((u - .5) * (L.w - .4), H - .16 - .3 * 4 * k * (1 - k), L.back + .1)) } S.add(str);

// ---- furniture
L.shelves.forEach(x => put("shelf", x, L.back + .24)); if (tall) [-1, 1].forEach(s => put("shelf", s * (L.w / 2 - .24), 0, 0, -s * Math.PI / 2));
put("sofa", L.sofa[0], L.sofa[1] - .3); put("coffee", L.sofa[0], L.sofa[1] + .75); put("cat", L.cat[0], L.cat[1] + .9, .02, .3, 1.25);
L.plants.forEach(([x, z], i) => put("plant", x, z, 0, i, 1.25));
if (L.window != null) {
  const w = 2.7, h = 1.75, y = 2.12, sky = canvas(540, 350, (g, W, H) => { const r = g.createLinearGradient(0, 0, 0, H); r.addColorStop(0, "#2b2f63"); r.addColorStop(.55, "#8a5a86"); r.addColorStop(1, "#f0a066"); g.fillStyle = r; g.fillRect(0, 0, W, H); g.fillStyle = "#fdf3d3"; for (let i = 0; i < 26; i++) g.fillRect((i * 197) % W, (i * 83) % (H * .5), 2, 2); g.beginPath(); g.arc(410, 80, 34, 0, 7); g.fill(); g.fillStyle = "#3a2c4d"; g.beginPath(); g.moveTo(0, H); for (let i = 0; i <= 10; i++) g.lineTo(i * 54, H - 46 - 34 * Math.sin(i * 1.7)); g.lineTo(W, H); g.fill() });
  add(plane(w, h, new T.MeshBasicMaterial({ map: tex(sky), toneMapped: false })), L.window, y, L.back + .03); for (const [dx, dy, a, b] of [[0, h / 2, w + .2, .1], [0, -h / 2, w + .3, .12], [-w / 2, 0, .1, h], [w / 2, 0, .1, h], [0, 0, .06, h], [0, .1, w, .05]]) add(box(a, b, .1, trim), L.window + dx, y + dy, L.back + .06)
}

// ---- board
const COL = { "พร้อมโพสต์": "#4f9a5b", "เสร็จแล้ว": "#4f9a5b", "รอตรวจ": "#e09a2b", "รออนุมัติ": "#d9653f", "กำลังทำ": "#3f7fb0" }, [bw, bh, by] = L.board;
const bc = canvas(1600, Math.round(1600 * bh / bw), () => {}), bt = tex(bc); add(box(bw + .18, bh + .18, .07, std({ color: "#8a5230" })), 0, by, L.back + .06); add(plane(bw, bh, new T.MeshBasicMaterial({ map: bt, color: "#f3e3cc" })), 0, by, L.back + .1);
function drawBoard(rows) {
  const g = bc.getContext("2d"), W = bc.width, H = bc.height, shows = [...new Set(rows.map(r => r.show))], n = Math.max(1, ...shows.map(s => rows.filter(r => r.show === s).length)), top = 92, rh = (H - top - 14) / n, fs = Math.min(40, rh * .74), cw = W / Math.max(1, shows.length);
  g.fillStyle = "#fdf3d3"; g.fillRect(0, 0, W, H); g.textBaseline = "middle";
  shows.forEach((s, c) => { const x = c * cw + 30; g.fillStyle = "#3f6f66"; fitText(g, s === "มานี่" ? "มานี่จะเล่าให้ฟัง" : s, x, 50, cw - 60, 54);
    rows.filter(r => r.show === s).forEach((r, i) => { const y = top + rh * (i + .5); g.fillStyle = "#8a5230"; fitText(g, r.ep, x, y, 90, fs); g.fillStyle = "#3a2a2a"; fitText(g, r.name, x + 104, y, cw - 380, fs); g.fillStyle = COL[r.status] || "#777"; g.beginPath(); g.arc(x + cw - 246, y, 9, 0, 7); g.fill(); g.fillStyle = "#3a2a2a"; fitText(g, r.status, x + cw - 226, y, 196, fs) }) });
  g.fillStyle = "#d9c49a"; for (let c = 1; c < shows.length; c++) g.fillRect(c * cw - 2, 24, 3, H - 48); bt.needsUpdate = true;
}

// ---- people: flat cut-outs. pics = canvases; wide/high in metres
function cutout(pics, high) { const maps = pics.map(tex), c = pics[0], m = new T.MeshBasicMaterial({ map: maps[0], color: "#ffeeda", alphaTest: .5, alphaToCoverage: true, side: T.DoubleSide, toneMapped: false }), g = new T.PlaneGeometry(high * c.width / c.height, high).translate(0, high / 2, 0), o = new T.Mesh(g, m); o.castShadow = true; o.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: maps[0], alphaTest: .5 }); o.maps = maps; o.show = i => { if (m.map !== maps[i]) m.map = maps[i] }; return o }
const crop = (im, x, y, w, h) => canvas(w, h, g => g.drawImage(im, -x, -y)), draw = f => canvas(620, 1120, g => f(g, { x: 310, y: 1100 }));
const typing = { L: { at: [-92, -352], bend: .7, over: 1, thumb: 1 }, R: { at: [92, -352], bend: -.7, over: 1, thumb: -1 } };
const PEOPLE = { // [working picture, resting picture], height in m, how far the feet are from the floor
  malai: () => [cutout([crop(malaiImg, 40, 60, 960, 1220), crop(malaiImg, 1062, 60, 960, 1220)], 1.42), .30],
  winter: () => [cutout([draw((g, p) => girl(g, { ...p, ...typing, lookY: .7, mouth: "smile" })), draw((g, p) => girl(g, { ...p, tilt: .1, eyes: "closed", mouth: "flat" }))], 1.6), .30],
  summer: () => [cutout([draw((g, p) => boy(g, { ...p, L: { at: [-104, -346], bend: -.6, thumb: 1, over: 1 }, R: { at: [92, -350], bend: .8, pencil: 1, thumb: -1, over: 1 }, lookY: .8 })), draw((g, p) => boy(g, { ...p, tilt: -.12, eyes: "closed", mouth: "smile" }))], 1.6), .30],
};
const mali = cutout([canvas(740, 1345, g => { g.save(); g.translate(545, 505); g.scale(.55, .55); g.drawImage(armImg, 1660, 357, 300, 830, -126, -15, 300, 830); g.restore(); g.drawImage(maliImg, 260, 0, 700, 1345, 0, 0, 700, 1345) })], 1.32); add(mali, L.home[0], 0, L.home[1]);
const blob = add(plane(.8, .5, new T.MeshBasicMaterial({ map: tex(canvas(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(30,15,20,.5)"); r.addColorStop(1, "rgba(30,15,20,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64) })), transparent: true, depthWrite: false })), 0, .02, 0); blob.rotation.x = -Math.PI / 2;
const lantern = add(new T.PointLight("#ffb45e", 1.6, 3.2, 1.6)), lglow = add(plane(1, 1, glow(.55)));

// ---- studio: a glass-fronted room. One pixel figure for every working desk, a red ON AIR lamp over the door, and the sign on its front wall
const [sx0, sx1, sz0, sz1] = L.studio, sw = sx1 - sx0, sm = (sx0 + sx1) / 2, DOOR = 1.05, LOW = .92, BACK = 1.15;
const foam = std({ map: tex(canvas(512, 128, (g, W, H) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) { g.fillStyle = (x + y) % 2 ? "#6b559a" : "#574480"; g.fillRect(x * 32, y * 32, 32, 32); g.fillStyle = "rgba(255,255,255,.07)"; g.fillRect(x * 32, y * 32, 32, 5) } })) }), frameM = std({ color: "#2f2740" });
const carpet = add(plane(sw, sz1 - sz0, std({ color: "#54407a" })), sm, .014, (sz0 + sz1) / 2); carpet.rotation.x = -Math.PI / 2; carpet.receiveShadow = true;
add(box(sw + .1, BACK, .1, foam), sm, BACK / 2, sz0); add(box(sw + .1, .05, .14, frameM), sm, BACK, sz0); for (const x of [sx0, sx1]) { add(box(.1, BACK, sz1 - sz0, foam), x, BACK / 2, (sz0 + sz1) / 2); add(box(.14, .05, sz1 - sz0 + .1, frameM), x, BACK, (sz0 + sz1) / 2) }
const wx0 = sx0 + DOOR + .1, ww = sx1 - wx0, wm = (wx0 + sx1) / 2, dx = sx0 + DOOR / 2 + .02; add(box(ww + .1, LOW, .1, frameM), wm, LOW / 2, sz1);
for (const x of [sx0, sx0 + DOOR + .05]) add(box(.1, 1.95, .12, frameM), x, .975, sz1); add(box(DOOR + .15, .1, .12, frameM), dx, 1.95, sz1); add(box(DOOR - .06, LOW, .06, std({ color: "#8a5230" })), dx, LOW / 2, sz1); add(box(.05, .16, .06, std({ color: "#e8b04a" })), dx + .36, LOW - .2, sz1 + .05);
const glass = new T.MeshBasicMaterial({ color: "#cfe6ff", transparent: true, opacity: .09, depthWrite: false }); add(plane(ww, .75, glass), wm, LOW + .375, sz1); add(plane(DOOR - .06, 1, glass), dx, LOW + .5, sz1);
const lampTex = on => tex(canvas(512, 176, (g, W, H) => { g.fillStyle = on ? "#e3170f" : "#241d2c"; g.fillRect(0, 0, W, H); g.strokeStyle = on ? "#ff8d78" : "#4b4056"; g.lineWidth = 12; g.strokeRect(14, 14, W - 28, H - 28); g.fillStyle = on ? "#fff4ea" : "#6a5f74"; g.font = "bold 104px Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("ON AIR", W / 2, H / 2 + 6) }));
const air = { on: false, k: 0, red: new T.MeshBasicMaterial({ map: lampTex(true), transparent: true, opacity: 0, toneMapped: false }), glow: new T.MeshBasicMaterial({ map: tex(canvas(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,50,30,.9)"); r.addColorStop(.4, "rgba(255,35,20,.3)"); r.addColorStop(1, "rgba(255,30,20,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128) })), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }) };
add(box(1.25, .45, .14, frameM), dx, 2.2, sz1); add(plane(1.17, .4, new T.MeshBasicMaterial({ map: lampTex(false) })), dx, 2.2, sz1 + .075); add(plane(1.17, .4, air.red), dx, 2.2, sz1 + .08); add(plane(2.7, 1.7, air.glow), dx, 2.2, sz1 + .1);
const sc = canvas(Math.round((ww - .1) * 360), Math.round((LOW - .1) * 360), () => {}), st = tex(sc); add(plane(ww - .1, LOW - .1, new T.MeshBasicMaterial({ map: st, color: "#f6e8d2" })), wm, LOW / 2, sz1 + .055);
function studioSign(busy) {
  const g = sc.getContext("2d"), W = sc.width, H = sc.height, rows = busy.length > 4 ? 3 : busy.length, all = rows < busy.length ? 4 : rows, rh = (H - 30) / Math.max(1, all), fs = Math.min(84, rh * .72); g.fillStyle = "#fdf3d3"; g.fillRect(0, 0, W, H); g.textBaseline = "middle"; g.textAlign = "center";
  if (!all) { g.fillStyle = "#8d8470"; fitText(g, "สตูดิโอว่าง", W / 2, H / 2, W - 60, 110) }
  else if (all === 1) { const d = busy[0]; g.fillStyle = "#c0301f"; fitText(g, d.doing, W / 2, H * .34, W - 60, 118); g.fillStyle = "#3a2a2a"; fitText(g, d.sign + " " + d.label, W / 2, H * .74, W - 60, 74) }
  else { busy.slice(0, rows).forEach((d, i) => { const y = 15 + rh * (i + .5); g.textAlign = "left"; g.fillStyle = "#3a2a2a"; fitText(g, d.sign + " " + d.label, 28, y, W * .6 - 40, fs); g.textAlign = "right"; g.fillStyle = "#c0301f"; fitText(g, d.doing, W - 28, y, W * .4 - 30, fs) });
    if (rows < all) { g.textAlign = "center"; g.fillStyle = "#3a2a2a"; fitText(g, `และอีก ${busy.length - rows} โต๊ะ`, W / 2, 15 + rh * 3.5, W - 60, fs) } }
  st.needsUpdate = true;
}
// The figure: 24 x 28 square dots, drawn big with hard edges. Hair, shirt and hat differ by desk; the desk front shows the episode in 3 x 5 letters.
const GLYPH = { E: "111100110100111", P: "111101111100100", D: "110101101101110", "?": "111001011000010", 0: "111101101101111", 1: "010110010010111", 2: "111001111100111", 3: "111001111001111", 4: "101101111001001", 5: "111100111001111", 6: "111100111101111", 7: "111001001001001", 8: "111101111101111", 9: "111101111001111" };
const HAIR = ["#4a2f2a", "#7d4a2c", "#29304f", "#a8492f", "#5b3d73", "#d09a4a"], SHIRT = ["#d9573f", "#3f8f86", "#e09a2b", "#5676c9", "#7fae4f", "#c965a0", "#8a6ad0"];
function figure(d, i) {
  const hair = { malai: "#241d2c", winter: "#8a4628", summer: "#2b4696" }[d.who] || HAIR[i % 6], shirt = { malai: "#f0dfc0", winter: "#2f8f80", summer: "#ee8a4a" }[d.who] || SHIRT[i % 7], K = "#2a1d2b", N = 10;
  const pic = f => canvas(24 * N, 28 * N, g => { const r = (c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x * N, y * N, w * N, h * N) };
    if (d.who === "malai") { r(K, 4, 8, 16, 13); r(hair, 5, 8, 14, 12) }
    r(K, 6, 2, 12, 13); r(K, 5, 4, 14, 9); r(hair, 7, 3, 10, 8); r(hair, 6, 5, 12, 7); r("#ffdcb8", 8, 7, 8, 7); r("#ffdcb8", 7, 9, 10, 4); r(hair, 8, 7, 3, 1); r(hair, 13, 7, 3, 1); r("#ffffff", 8, 4, 3, 1); g.globalAlpha = .75; r(hair, 8, 4, 3, 1); g.globalAlpha = 1; // head, fringe, shine
    r(K, 9, 9, 1, 2); r(K, 14, 9, 1, 2); r("#f39a86", 7, 11, 2, 1); r("#f39a86", 15, 11, 2, 1); r("#b5472f", 11, 12, 2, 1);
    if (d.who === "winter") { r(K, 6, 0, 13, 5); r("#f0b52e", 7, 1, 11, 3); r("#fff4dc", 6, 4, 12, 2); r("#f0b52e", 18, 3, 2, 4); r("#fff4dc", 18, 7, 3, 2) } else if (d.who === "summer") for (const x of [6, 9, 12, 15]) { r(K, x, 0, 3, 3); r(hair, x + 1, 1, 1, 3) } else { r("#e8e2f0", 7, 1, 10, 1); r("#e8e2f0", 5, 2, 2, 3); r("#e8e2f0", 17, 2, 2, 3) }
    r(K, 3, 7, 3, 6); r("#e8463a", 4, 8, 2, 4); r(K, 18, 7, 3, 6); r("#e8463a", 18, 8, 2, 4); if (d.who === "malai") { r("#ffffff", 5, 4, 3, 3); r("#f0b52e", 6, 5) }
    r(K, 6, 14, 12, 8); r(K, 4, 15, 16, 7); r(shirt, 7, 15, 10, 7); r(shirt, 5, 16, 14, 5); r("#ffdcb8", 10, 14, 4, 2); // body
    r(K, 7, 17, 10, 5); r("#aeb6c6", 8, 18, 8, 4); r("#e8f6ff", 11, 19, 2, 1); r("#ffdcb8", 5, 20 - f, 2, 2); r("#ffdcb8", 17, 19 + f, 2, 2); // laptop, typing hands
    r(K, 21, 14, 1, 8); r(K, 20, 11, 3, 4); r("#c9c4d6", 21, 12, 1, 2); // microphone
    r(K, 0, 21, 24, 7); r("#e0a45c", 0, 22, 24, 1); r(d.sign.startsWith("มานี่") ? "#b5472f" : d.sign.startsWith("เศษฝัน") ? "#3d5fa8" : "#3f6f66", 1, 23, 22, 5);
    const s = /EP\d+/.exec(d.sign)?.[0] || (d.id === "guest" ? "?" : "ED"), x0 = Math.round(12 - (s.length * 4 - 1) / 2); [...s].forEach((c, n) => [...(GLYPH[c] || "")].forEach((b, k) => +b && r("#fff4dc", x0 + n * 4 + k % 3, 23 + (k / 3 | 0)))) });
  return [pic(0), pic(1)];
}
let crew = [], crewKey = null; const LEAN = -Math.atan2(L.cam[1] - L.look[1], L.cam[2] - L.look[2]); // figures lean back to face the camera, so the dots stay square
function studio(list) {
  const busy = list.filter(d => d.working), key = busy.map(d => d.id).join(); air.on = busy.length > 0; studioSign(busy); if (key === crewKey) return; crewKey = key;
  for (const o of crew) { S.remove(o); o.geometry.dispose(); o.maps.forEach(m => m.dispose()); o.material.dispose(); o.customDepthMaterial.dispose() }
  const from = wx0 + .4, foot = sz1 - 1.3, size = r => Math.min(1.45, (sx1 - .1 - from) / Math.ceil((busy.length || 1) / r) * 1.1, (foot - sz0) / r / .68), rows = size(2) > size(1) * 1.2 ? 2 : 1, high = size(rows), cols = Math.ceil((busy.length || 1) / rows), step = (sx1 - .1 - from) / cols, deep = (foot - sz0) / rows; // two rows only when that makes them bigger
  crew = busy.map((d, i) => { const o = add(cutout(figure(d, list.indexOf(d)), high), from + step * (i % cols + .5), .03, foot - (rows - 1 - Math.floor(i / cols)) * deep); o.rotation.x = LEAN; return o }); R.shadowMap.needsUpdate = true;
}

// ---- desks: built once from the first message; a changed desk list reloads the page
const desks = new Map(); let shape = "", first = true; const queue = [], nextDesk = () => { let o; do o = queue.shift(); while (o?.on); return o }; // skips a desk that went back to work
function sign(d) { return tex(canvas(520, 200, (g, W, H) => { g.fillStyle = "#fdf3d3"; g.fillRect(0, 0, W, H); g.strokeStyle = "#8a5230"; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, H - 10); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#b5472f"; fitText(g, d.sign, W / 2, 68, W - 50, 74); g.fillStyle = "#3a2a2a"; fitText(g, d.label, W / 2, 144, W - 50, 56) })) }
function build(list) {
  let n = 0;
  for (const d of list) {
    const boss = d.id === "editor", [x, z] = boss ? L.editor : [(n % L.cols - (L.cols - 1) / 2) * GAP, L.rows[Math.floor(n / L.cols)] ?? L.rows.at(-1)]; if (!boss) n++;
    put("desk", x, z, 0, 0); put("chair", x, z - .62); put("lamp", x - .55, z - .12, .75); put("laptop", x + .12, z - .02, .75, Math.PI + .25);
    add(plane(1.3, .5, std({ map: sign(d), roughness: 1 })), x, .39, z + .325);
    const shade = add(new T.Mesh(new T.CylinderGeometry(.075, .165, .17, 24, 1, true), std({ color: "#8d8470", emissive: "#ff9d3c", emissiveIntensity: 0, side: T.DoubleSide })), x - .55, 1.13, z - .12);
    const halo = add(plane(1.5, 1.5, glow(0)), x - .55, 1.1, z + .06), pool = add(plane(1.5, .74, glow(0)), x - .1, .757, z); pool.rotation.x = -Math.PI / 2;
    const light = add(new T.PointLight("#ffb45e", 0, 3.4, 1.5), x - .45, 1.25, z + .25), who = PEOPLE[d.who]?.(); if (who) add(who[0], x + .06, who[1], z - .42);
    desks.set(d.id, { x, z, boss, shade, halo, pool, light, who: who?.[0], on: false, k: 0 });
  }
  R.shadowMap.needsUpdate = true;
}
function update({ desks: list, board }) {
  const s = JSON.stringify(list.map(d => [d.id, d.sign, d.label, d.who])); if (shape && s !== shape) return location.reload(); if (!shape) { shape = s; build(list) }
  drawBoard(board);
  for (const d of list) { const o = desks.get(d.id); if (o.on && !d.working && !first && !queue.includes(o)) queue.push(o); o.on = d.working; o.who?.show(d.working ? 0 : 1) }
  studio(list); first = false; const w = list.filter(d => d.working).map(d => `${d.sign} ${d.label} (${d.doing})`); $("live").textContent = w.length ? "ON AIR กำลังทำงาน: " + w.join(", ") : "ทุกโต๊ะพักอยู่";
}

// ---- Mali: walks along the aisle and up the gap beside the desk, waits there, then goes home. Slow on purpose.
let path = [], wait = 0, away = false; const SPEED = .8;
function walk(dt) {
  if (wait > 0) { wait -= dt; return false }
  if (!path.length) { const o = nextDesk(), p = mali.position, down = [p.x, L.aisle];
    if (o) { const gx = o.x + (o.boss ? 1.25 : GAP / 2); path = [...(away ? [down] : []), [gx, L.aisle], [gx, o.z + .1], "wait"]; away = true } else if (away) { path = [down, [L.home[0], L.aisle], L.home]; away = false } else return false }
  if (path[0] === "wait") { path.shift(); wait = 7; return false }
  const [x, z] = path[0], p = mali.position, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), s = Math.min(d, SPEED * dt); if (d < .01) { path.shift(); return true }
  p.x += dx / d * s; p.z += dz / d * s; return true;
}
// ---- frames: 24 a second is enough and spares the GPU
let last = 0, t = 0; const DULL = new T.Color("#8d8470"), LIT = new T.Color("#ffc65c");
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000); if (dt < 1 / 25) return; last = now; t += dt;
  for (const o of desks.values()) { o.k += ((o.on ? 1 : 0) - o.k) * Math.min(1, dt * 1.6); o.shade.material.emissiveIntensity = 1.5 * o.k; o.shade.material.color.lerpColors(DULL, LIT, o.k); o.light.intensity = 2.6 * o.k; o.halo.material.opacity = .5 * o.k; o.pool.material.opacity = .55 * o.k }
  air.k += ((air.on ? 1 : 0) - air.k) * Math.min(1, dt * 1.6); air.red.opacity = air.k; air.glow.opacity = .6 * air.k; // fades, never blinks
  crew.forEach((o, i) => o.show(calm() ? 0 : Math.floor(t * 1.6 + i * .37) % 2));
  if (calm()) { // reduced motion: she is simply there, and later simply back home
    if (wait > 0) wait -= dt; else { const o = nextDesk(); if (o || away) { const [x, z] = o ? [o.x + (o.boss ? 1.25 : GAP / 2), o.z + .1] : L.home; mali.position.set(x, 0, z); away = !!o; wait = o ? 7 : 0; path = []; R.shadowMap.needsUpdate = true } } }
  else { if (walk(dt)) R.shadowMap.needsUpdate = true; const a = t * Math.PI * 2; cam.position.set(L.cam[0] + .16 * Math.sin(a / 70), L.cam[1] + .06 * Math.sin(a / 95), L.cam[2]) } // drift: 16 cm over 70 seconds
  if (calm() || !t) cam.position.set(...L.cam); cam.lookAt(...L.look);
  const p = mali.position; blob.position.set(p.x, .02, p.z + .02); lantern.position.set(p.x - .42, .85, p.z + .3); lglow.position.set(p.x - .28, .80, p.z + .03);
  R.render(S, cam);
}
const es = new EventSource("/events"); es.onmessage = e => { note(""); update(JSON.parse(e.data)) }; es.onerror = () => note("ขาดการติดต่อกับเซิร์ฟเวอร์ รอเชื่อมใหม่...");
if (ask.has("test")) window.office = { air, crew: () => crew.length, desks, queue, info: () => R.info.render, mali, cam, calm: v => { forced = v } }; // for checking only
requestAnimationFrame(frame);
