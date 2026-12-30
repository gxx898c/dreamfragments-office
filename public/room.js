// The office: an isometric miniature at night, all built from soft-edged blocks. Units: about a metre; the camera looks from +x +z,
// so the walls at the back are x = -W/2 (left on screen) and z = -D/2 (right on screen). Everything it knows comes from /events.
import * as T from "three";
import { mergeGeometries } from "/vendor/BufferGeometryUtils.js";
import { statusCard } from "/status.js";
import { zoomer } from "/zoom.js";
import { badge } from "/badge.js";
const $ = id => document.getElementById(id), note = t => { $("note").hidden = !t; $("note").textContent = t || "" };
addEventListener("error", e => note("ห้องเปิดไม่สำเร็จ: " + e.message)); addEventListener("unhandledrejection", e => note("ห้องเปิดไม่สำเร็จ: " + e.reason));
const ask = new URLSearchParams(location.search), still = ask.has("still"), drift = ask.has("move") && !still; // ?still: nothing moves. ?move: the camera sways very slowly
const W = 18, D = 13, X = W / 2, Z = D / 2, PI = Math.PI;

const R = new T.WebGLRenderer({ antialias: false, powerPreference: "high-performance" }); R.setPixelRatio(1); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.6;
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; document.body.prepend(R.domElement);
const S = new T.Scene(); S.background = new T.Color("#23262e"); const cam = new T.PerspectiveCamera(20, 1, 5, 140);

// ---- blocks: a box with rounded edges; everything that never moves is merged into one mesh
function block(w, h, d, r = .04) {
  if (!r) return new T.BoxGeometry(w, h, d);
  r = Math.min(r, w / 2, h / 2, d / 2) * .999; const g = new T.BoxGeometry(1, 1, 1, 5, 5, 5), p = g.attributes.position, n = g.attributes.normal, half = [w / 2, h / 2, d / 2];
  for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)].map((c, a) => { const k = Math.round((c + .5) * 5); return k <= 2 ? [r - half[a], k / 2 - 1] : [half[a] - r, (k - 3) / 2] }), l = Math.hypot(...v.map(q => q[1])); p.setXYZ(i, ...v.map(([b, o]) => b + o / l * r)); n.setXYZ(i, ...v.map(q => q[1] / l)) }
  return g;
}
const paint = (g, color) => { const c = new T.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute("color", new T.BufferAttribute(a, 3)); g.deleteAttribute("uv"); return g };
const MATTE = new T.MeshStandardMaterial({ vertexColors: true, roughness: .82 }), LIT = new T.MeshBasicMaterial({ vertexColors: true }), still3 = { matte: [], lit: [] }, M4 = new T.Matrix4(), E = new T.Euler(), Q = new T.Quaternion(), V = new T.Vector3(), ONE = new T.Vector3(1, 1, 1);
// at(ox, oz, turn) gives a brush that puts blocks into a piece of furniture; y is the underside of the block
const at = (ox = 0, oz = 0, turn = 0) => (color, w, h, d, x, y, z, { r, rx = 0, ry = 0, rz = 0, lit } = {}) => { const g = paint(block(w, h, d, r), color); g.applyMatrix4(M4.compose(V.set(x, y + h / 2, z), Q.setFromEuler(E.set(rx, ry, rz, "YXZ")), ONE)); g.applyMatrix4(M4.makeRotationY(turn).setPosition(ox, 0, oz)); (lit ? still3.lit : still3.matte).push(g) };
const add = (o, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); S.add(o); return o }, B = at();
const canvas = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); return c }, tex = c => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t };
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
const halo = tex(canvas(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,.9)"); r.addColorStop(.3, "rgba(255,255,255,.3)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128) }));
const glow = (color, size, k, x, y, z) => { const o = add(new T.Sprite(new T.SpriteMaterial({ map: halo, color, transparent: true, opacity: k, depthWrite: false, blending: T.AdditiveBlending })), x, y, z); o.scale.setScalar(size); return o };

// ---- shell: floor tiles, two back walls with city windows, low glass along the open sides
B("#262a34", W + .5, .45, D + .5, 0, -.5, 0, { r: .08 }); for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) B(["#434a5a", "#474e5f", "#404757"][(x * 5 + z * 3) % 3], .985, .06, .985, x - X + .5, -.055, z - Z + .5, { r: .012 });
const H = 3.1, WALL = "#39404f", EDGE = "#596277";
for (const s of [-1, 1]) B(WALL, .25, H, Z - .45, -X - .125, 0, s * (.7 + (Z - .45) / 2), { r: .03 }); B(WALL, .25, H - 2.15, 1.5, -X - .125, 2.15, 0, { r: 0 }); // the doorway is in the left wall, at the end of the main aisle
B("#262a34", 1.1, .45, 2.0, -X - .75, -.5, 0, { r: .05 }); B("#8a6a4c", 1.0, .02, 1.9, -X - .72, -.05, 0, { r: 0 }); B("#c08a55", .08, 1.45, 1.9, -X - 1.2, -.05, 0, { r: .02 }); B("#ffd9a0", .03, .9, .6, -X - 1.14, .3, 0, { lit: 1, r: 0 }); for (const s of [-1, 1]) B("#ffb765", .06, 2.2, .05, -X + .03, 0, s * .74, { lit: 1, r: .01 }); B("#ffb765", .06, .05, 1.53, -X + .03, 2.17, 0, { lit: 1, r: .01 }); B("#6a7be0", .9, .015, 1.3, -X + .6, .005, 0, { r: 0 }); B(WALL, W + .25, H, .25, .125, 0, -Z - .125, { r: .03 }); B(EDGE, .3, .08, D + .5, -X - .125, H, 0); B(EDGE, W + .3, .08, .3, .1, H, -Z - .125); // dark walls with a lighter cut edge
B("#ffb765", .03, .03, D - .4, -X + .03, H - .12, 0, { lit: 1, r: 0 }); B("#ffb765", W - .4, .03, .03, 0, H - .12, -Z + .03, { lit: 1, r: 0 }); // warm light strip under the edge
const city = canvas(2048, 512, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, "#101a44"); s.addColorStop(.55, "#33478f"); s.addColorStop(1, "#8a6aa8"); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = "#dfe8ff"; for (let i = 0; i < 90; i++) g.fillRect(rnd() * w, rnd() * h * .45, 2, 2);
  for (const [dark, lo, hi, bw, on] of [["#1a2350", .35, .72, 74, .16], ["#0f1636", .15, .56, 96, .34]]) for (let x = -20; x < w; ) { const b = bw * (.6 + rnd() * .8), t = h * (lo + rnd() * (hi - lo)); g.fillStyle = dark; g.fillRect(x, h - t, b, t); if (rnd() < .3) g.fillRect(x + b / 2 - 2, h - t - 26, 4, 26); for (let u = x + 8; u < x + b - 10; u += 14) for (let v = h - t + 10; v < h - 8; v += 16) if (rnd() < on) { g.fillStyle = pick(["#ffd27a", "#ffbe5c", "#9fd4ff", "#ffe6ad"]); g.fillRect(u, v, 7, 8) } x += b + rnd() * 14 } });
function windowAt(wall, a, b, y0, y1, off) { // a..b along the wall
  const len = b - a, t = tex(city); t.wrapS = T.RepeatWrapping; t.repeat.set(len / 9, .9); t.offset.set(off, 0); const o = new T.Mesh(new T.PlaneGeometry(len, y1 - y0), new T.MeshBasicMaterial({ map: t })), mid = (a + b) / 2, y = (y0 + y1) / 2; if (wall === "x") { add(o, -X + .02, y, mid); o.rotation.y = PI / 2 } else add(o, mid, y, -Z + .02);
  const bar = (w, h, u, v) => wall === "x" ? B("#20242e", .09, h, w, -X + .05, v, u, { r: .015 }) : B("#20242e", w, h, .09, u, v, -Z + .05, { r: .015 }); bar(len + .16, .08, mid, y0 - .08); bar(len + .16, .08, mid, y1); const n = Math.max(1, Math.round(len / 1.35)); for (let i = 0; i <= n; i++) bar(.07, y1 - y0, a + len * i / n, y0);
}
windowAt("x", -6.1, -2.0, .75, 2.75, .1); windowAt("x", 3.7, 6.1, 1.25, 2.75, .55); windowAt("z", -8.6, -5.5, .75, 2.75, .2); windowAt("z", -.1, 2.9, 1.45, 2.75, .3); windowAt("z", 4.35, 8.7, .5, 2.75, .7);
const GLASS = new T.MeshStandardMaterial({ color: "#9fc6ff", transparent: true, opacity: .13, roughness: .1, depthWrite: false, side: T.DoubleSide });
const pane = (w, h, x, y, z, turn = 0) => { const o = add(new T.Mesh(new T.PlaneGeometry(w, h), GLASS), x, y + h / 2, z); o.rotation.y = turn; o.renderOrder = 2 };
for (let i = 0; i < 5; i++) { pane(W / 5 - .06, .95, -X + W / 5 * (i + .5), 0, Z + .1); B(EDGE, .05, .98, .05, -X + W / 5 * i, 0, Z + .1, { r: .01 }) } for (let i = 0; i < 4; i++) { pane(D / 4 - .06, .95, X + .1, 0, -Z + D / 4 * (i + .5), PI / 2); B(EDGE, .05, .98, .05, X + .1, 0, -Z + D / 4 * i, { r: .01 }) } B(EDGE, .06, .98, .06, X + .1, 0, Z + .1, { r: .01 }); B(EDGE, W + .1, .03, .05, .05, .96, Z + .1, { r: .01 }); B(EDGE, .05, .03, D + .1, X + .1, .96, .05, { r: .01 });

// ---- furniture
function plant(x, z, s = 1, pot = "#d98a5f") { const P = at(x, z, rnd() * 6); P(pot, .42 * s, .4 * s, .42 * s, 0, 0, 0, { r: .05 }); P("#3a2c26", .34 * s, .04, .34 * s, 0, .38 * s, 0, { r: 0 }); for (let i = 0; i < 17; i++) { const a = i * 2.4, k = i / 17, d = (.3 - .24 * k) * s; P(["#4f9d5a", "#6cbb62", "#3f8551"][i % 3], .19 * s, .46 * s, .05 * s, Math.cos(a) * d, (.34 + k * .55) * s, Math.sin(a) * d, { r: .024, ry: PI / 2 - a, rx: .85 - k * .75 }) } }
function chair(x, z, turn, color = "#2c323f") { const P = at(x, z, turn); P("#1d2129", .46, .05, .08, 0, .05, 0, { ry: .6 }); P("#1d2129", .46, .05, .08, 0, .05, 0, { ry: -.6 }); P("#7a8296", .06, .3, .06, 0, .1, 0, { r: .01 }); P(color, .5, .1, .48, 0, .4, 0, { r: .04 }); P(color, .46, .46, .09, 0, .58, -.27, { r: .04, rx: -.1 }); P("#1d2129", .08, .2, .06, 0, .45, -.27, { r: .01 }); for (const s of [-1, 1]) { P("#1d2129", .05, .18, .05, s * .27, .46, 0, { r: .01 }); P(color, .07, .05, .28, s * .27, .63, .02, { r: .02 }) } } // the person looks towards +z
const code = canvas(256, 512, (g, w, h) => { g.fillStyle = "#0c1a33"; g.fillRect(0, 0, w, h); for (let y = 10, pad = 0; y < h - 8; y += 16) { pad = Math.max(0, Math.min(4, pad + Math.floor(rnd() * 3) - 1)); let x = 14 + pad * 18; if (rnd() < .12) continue; for (let i = 0; i < 1 + rnd() * 4; i++) { const n = 14 + rnd() * 46; if (x + n > w - 10) break; g.fillStyle = pick(["#6fd3ff", "#8ff0b0", "#ffc46b", "#ff8fa8", "#c3a6ff", "#e6f1ff"]); g.fillRect(x, y, n, 7); x += n + 8 } } });
const term = canvas(256, 512, (g, w, h) => { g.fillStyle = "#07140f"; g.fillRect(0, 0, w, h); for (let y = 10; y < h - 8; y += 16) { g.fillStyle = "#ffc46b"; g.fillRect(12, y, 7, 7); g.fillStyle = pick(["#5fe08d", "#5fe08d", "#a6f5c0", "#6fd3ff"]); g.fillRect(26, y, 20 + rnd() * 190, 7) } });
const screens = [code, term].map(c => { const t = tex(c); t.wrapT = T.RepeatWrapping; t.repeat.set(.8, .22); return t });
// places a robot can be: x z = spot, yaw = where it looks, sit = seat height, c = corridor it walks along, vz = where it leaves the corridor
const desks = [], places = [];
function desk(x, z, side) { // side 1: sits at +x and looks towards -x, screens visible; side -1: the other way round, face visible
  const P = at(x, z, side * PI / 2), top = .74; P("#c99663", 1.75, .07, .8, 0, top - .07, 0, { r: .025 }); for (const s of [-1, 1]) P("#23272f", .07, top - .07, .66, s * .78, 0, 0, { r: .015 });
  P("#e8ecf4", .52, .03, .18, -.05, top, .14, { r: .012 }); P("#e8ecf4", .08, .035, .12, .34, top, .14, { r: .015 }); P(pick(["#ff9a5a", "#8fc7ff", "#a8dc6a", "#b69af0"]), .09, .11, .09, .68, top, .1, { r: .02 });
  const o = { x, z, side, bot: null, k: 0, scr: [] }; [-1, 1].forEach((s, i) => { const turn = -s * .2; P("#1a1d24", .74, .46, .05, s * .385, top + .16, -.2, { r: .02, ry: turn }); P("#1a1d24", .06, .18, .05, s * .385, top, -.23, { r: .01 }); P("#1a1d24", .26, .025, .17, s * .385, top, -.22, { r: .01 });
    const t = screens[(i + desks.length) % 2].clone(); t.offset.y = rnd(); const m = new T.MeshBasicMaterial({ map: t, color: "#000" }), q = new T.Mesh(new T.PlaneGeometry(.68, .4), m), g = new T.Group(); q.position.set(s * .385 + Math.sin(turn) * .028, top + .39, -.2 + .029); q.rotation.y = turn; g.add(q); g.rotation.y = side * PI / 2; add(g, x, 0, z); o.scr.push(m) });
  chair(x + side * .74, z, -side * PI / 2); o.glow = glow("#4f9dff", 1.7, 0, x + side * .1, top + .3, z); o.place = { x: x + side * .72, z, yaw: -side * PI / 2, sit: .5, c: x + side * 1.36, desk: o }; desks.push(o);
}
const PODS = [[1.3, -2.95], [6.0, 3.4], [-2.9, -2.95]]; PODS.forEach(([x, z]) => { for (const [s, dz] of [[-1, -.9], [1, .9], [-1, .9], [1, -.9]]) desk(x + s * .42, z + dz, s); B("#3a4254", .04, .42, 3.5, x, .74, z, { r: .015 }); B("#2b313d", 3.9, .012, 4.2, x, .004, z, { r: 0 }) });
// games and rest, left front: a sofa, a big screen with two bean bags, three arcade machines, a pool table
B("#7a4f8a", 3.7, .02, 5.4, -7.1, .005, 3.75, { r: 0 }); B("#8d62a0", 3.4, .02, 5.1, -7.1, .012, 3.75, { r: 0 });
{ const P = at(-X + .75, 4.9, PI / 2), c = "#4fae6b", c2 = "#62c47e"; P(c, 2.7, .3, 1.0, 0, .1, 0, { r: .08 }); P(c, 2.7, .62, .3, 0, .3, -.42, { r: .1 }); for (const s of [-1, 1]) { P(c, .3, .5, 1.0, s * 1.35, .1, 0, { r: .1 }); P(c2, 1.12, .17, .72, s * .59, .37, .1, { r: .06 }) } P("#ffb35c", .4, .38, .14, -.95, .52, -.2, { r: .06, rx: -.25, rz: .15 }); P("#f3f0ff", .4, .38, .14, .95, .52, -.2, { r: .06, rx: -.25, rz: -.1 }) }
{ const P = at(-6.35, 5.0); P("#b98552", .75, .07, 1.35, 0, .36, 0, { r: .03 }); for (const s of [-1, 1]) P("#23272f", .5, .36, .06, 0, 0, s * .5, { r: .01 }); P("#f6f6ff", .1, .1, .1, .05, .43, -.3, { r: .02 }); P("#6fb7ff", .32, .04, .24, 0, .43, .3, { r: .01, ry: .3 }) }
{ const P = at(-7.0, 6.2); P("#23272f", .3, .04, .3, 0, 0, 0, { r: .01 }); P("#7a8296", .04, 1.6, .04, 0, .02, 0, { r: 0 }); P("#ffd9a0", .42, .34, .42, 0, 1.55, 0, { lit: 1, r: .05 }) } glow("#ffa040", 2.2, .5, -7.0, 1.7, 6.2);
const PIX = [], pixel = (w, h, wide, high) => { const c = canvas(w, h, () => {}), t = tex(c); t.magFilter = T.NearestFilter; t.generateMipmaps = false; t.minFilter = T.LinearFilter; const o = { g: c.getContext("2d"), w, h, t, n: PIX.length, k: 0, step: -1, m: new T.Mesh(new T.PlaneGeometry(wide, high), new T.MeshBasicMaterial({ map: t })) }; PIX.push(o); return o }; // small game screens
const TV = { x: -X + .1, z: 2.15 }; B("#1a1d24", .08, 1.12, 1.9, TV.x, .82, TV.z, { r: .03 }); B("#8a5d3b", .42, .36, 2.0, -X + .28, 0, TV.z, { r: .03 }); B("#f3f4fb", .26, .08, .36, -X + .3, .36, TV.z - .3, { r: .02 }); B("#1a1d24", .1, .3, .08, -X + .3, .36, TV.z + .35, { r: .02 });
{ const p = pixel(64, 36, 1.76, .99); add(p.m, TV.x + .05, 1.38, TV.z); p.m.rotation.y = PI / 2 } for (const [z, c] of [[1.7, "#ff9a4a"], [2.75, "#5aa9ff"]]) { const P = at(-6.55, z, -PI / 2); P(c, .82, .32, .82, 0, .02, 0, { r: .15 }); P(c, .74, .5, .3, 0, .16, -.3, { r: .14, rx: -.25 }) }
[[-4.45, "#e85d75"], [-3.2, "#4f8df0"], [-1.95, "#8a63e0"]].forEach(([x, c], i) => { const P = at(x, 1.55); P(c, .78, 1.0, .78, 0, 0, 0, { r: .04 }); P("#1a1d24", .8, .08, .34, 0, .92, .32, { r: .02, rx: .15 }); for (const s of [-1, 1]) P(c, .06, .95, .34, s * .37, .9, -.2, { r: .025 }); P("#14161c", .7, .95, .3, 0, .92, -.2, { r: .02 }); P(c, .78, .24, .42, 0, 1.66, -.17, { r: .04 }); P(["#ffd25c", "#8ff0ff", "#ffa8e0"][i], .64, .13, .02, 0, 1.72, .045, { lit: 1, r: .008 });
  P("#e8ecf4", .03, .1, .03, -.18, 1.0, .34, { r: .01 }); P("#ff4d4d", .07, .07, .07, -.18, 1.08, .34, { r: .03 }); for (const u of [.05, .17]) P(["#ffd25c", "#7fe08a"][u > .1 ? 1 : 0], .07, .03, .07, u, 1.0, .35, { r: .012 }); P("#14161c", .3, .3, .02, 0, .3, .39, { r: .01 }); const p = pixel(40, 40, .6, .56); add(p.m, x, 1.34, 1.55 - .03); p.m.rotation.x = -.18 });
const POOL = { x: 1.1, z: 4.0, w: 2.3, d: 1.1, y: .86 }; { const P = at(POOL.x, POOL.z); P("#6e4527", 2.7, .2, 1.5, 0, .66, 0, { r: .05 }); P("#2f9e6a", POOL.w + .06, .02, POOL.d + .06, 0, .85, 0, { r: 0 }); for (const s of [-1, 1]) { P("#8a5a34", 2.7, .1, .17, 0, .83, s * .665, { r: .03 }); P("#8a5a34", .17, .1, 1.5, s * 1.265, .83, 0, { r: .03 }); for (const q of [-1, 1]) P("#5a371e", .2, .68, .2, s * 1.1, 0, q * .5, { r: .03 }) } for (const u of [-1, 0, 1]) for (const v of [-1, 1]) P("#14161c", .13, .012, .13, u * 1.13, .871, v * .54, { r: 0 }) }
const balls = ["#ffffff", "#ffd25c", "#4f8df0", "#e8463a", "#8a63e0", "#ff9a4a", "#3aa86a", "#22252e"].map((c, i) => { const m = new T.Mesh(block(.1, .1, .1, .05), new T.MeshStandardMaterial({ color: c, roughness: .3 })); m.castShadow = true; add(m); return { m, x: i ? .35 + (i % 3) * .11 : -.7, z: i ? (i % 4 - 1.5) * .12 : 0, vx: 0, vz: 0 } });
{ const P = at(POOL.x, POOL.z); for (const s of [-.6, .6]) { P("#23272f", .015, .6, .015, s, 2.5, 0, { r: 0 }); P("#ffe2ad", .44, .14, .3, s, 2.36, 0, { lit: 1, r: .04 }) } }
// the director's own room, back corner: glass with a gold frame, a corner desk, windows on both sides
const bx = -5.1, bz = -1.65, GOLD = "#d9a43a"; B("#5a4334", X + bx, .02, Z + bz, (bx - X) / 2, .004, (bz - Z) / 2, { r: 0 }); B("#7a2f3a", 2.6, .02, 2.6, -7.0, .012, -4.4, { r: 0, ry: PI / 4 });
{ const post = (x, z) => B(GOLD, .07, 2.2, .07, x, 0, z, { r: .015 }); for (const z of [-Z + .1, (bz - Z) / 2, bz]) post(bx, z); post(-6.4, bz); post(-X + .04, bz); B(GOLD, .09, .07, Z + bz, bx, 2.2, (bz - Z) / 2, { r: .015 }); B(GOLD, X + bx, .07, .09, (bx - X) / 2, 2.2, bz, { r: .015 }); const l = (Z + bz) / 2 - .1; pane(l, 2.2, bx, 0, -Z + .1 + l / 2, PI / 2); pane(l, 2.2, bx, 0, bz - .05 - l / 2, PI / 2); pane(X - 6.5, 2.2, (-X - 6.4) / 2, 0, bz);
  const P = at(-7.0, -4.5, PI / 4); P("#6e4527", 1.7, .09, .8, 0, .7, 0, { r: .03 }); P("#8a5a34", 1.6, .62, .08, 0, .08, .28, { r: .02 }); for (const s of [-1, 1]) P("#6e4527", .12, .7, .7, s * .74, 0, 0, { r: .02 }); P(GOLD, 1.3, .05, .02, 0, .5, .33, { r: .008 }); P("#d9dde8", .42, .02, .28, .0, .79, -.12, { r: .01 }); P("#d9dde8", .42, .27, .02, 0, .8, .03, { r: .01, rx: .25 }); P(GOLD, .12, .2, .12, .6, .79, .05, { r: .03 }); P("#f3f0ff", .3, .05, .22, -.55, .79, .02, { r: .01, ry: .2 }); P("#23272f", .015, .6, .015, 0, 2.55, 0, { r: 0 }); P("#ffcf8a", .34, .2, .34, 0, 2.38, 0, { lit: 1, r: .05 }) } chair(-7.55, -5.05, PI / 4, "#a8323e"); glow("#ffa648", 1.6, .5, -7.0, 2.4, -4.5); const bossGlow = glow("#4f9dff", 1.3, 0, -7.15, 1.05, -4.65);
// bookshelves on the back wall, coffee bar beside them
for (const x of [-4.2, -2.8, -1.4]) { const P = at(x, -Z + .24), h = 2.3; P("#8a5d3b", 1.34, h, .04, 0, 0, -.2, { r: .01 }); for (const s of [-1, 1]) P("#a87247", .06, h, .42, s * .67, 0, 0, { r: .015 }); for (let i = 0; i < 5; i++) { P("#a87247", 1.34, .05, .42, 0, .04 + i * .55, 0, { r: .015 }); if (i < 4) { P("#ffc27a", 1.2, .012, .02, 0, .575 + i * .55 - .02, .17, { lit: 1, r: 0 }); for (let u = -.6; u < .52; ) { if (rnd() < .13) { u += .16; continue } const w = .05 + rnd() * .06, b = .28 + rnd() * .15; P(pick(["#ff9a5a", "#8fc7ff", "#a8dc6a", "#b69af0", "#f3f0ff", "#e86a6a", "#4a6fb0"]), w, b, .26, u + w / 2, .09 + i * .55, .02, { r: .008, rz: rnd() < .1 ? .12 : 0 }); u += w + .012 } } } }
{ const P = at(1.4, -Z + .34); P("#2b313d", 2.9, .86, .6, 0, 0, 0, { r: .03 }); P("#c99663", 3.0, .06, .68, 0, .86, 0, { r: .02 }); P("#e8ecf4", .42, .5, .36, -.8, .92, 0, { r: .04 }); P("#1a1d24", .3, .16, .06, -.8, .98, .17, { r: .01 }); P("#ff6a5a", .05, .05, .02, -.68, 1.28, .19, { lit: 1, r: 0 }); for (let i = 0; i < 5; i++) P(pick(["#ff9a5a", "#8fc7ff", "#a8dc6a", "#f3f0ff"]), .1, .12, .1, -.2 + i * .17, .92, .05, { r: .02 }); P("#a8dc6a", .3, .1, .3, 1.05, .92, 0, { r: .03 }); for (let i = 0; i < 4; i++) P("#ffb35c", .11, .11, .11, .98 + i % 2 * .13, 1.0, -.06 + (i >> 1) * .13, { r: .04 }); for (const x of [-1, 0, 1]) { P("#23272f", .015, .85, .015, x, 2.25, .25, { r: 0 }); P("#ffcf8a", .2, .18, .2, x, 2.08, .25, { lit: 1, r: .04 }); } }
for (const x of [.4, 1.4, 2.4]) glow("#ffa648", 1.1, .5, x, 2.15, -Z + .6);
// glass meeting room, right back, with a red lamp over its door: on while anybody works
const mx = 4.0, mz = -2.35, mh = 2.25, tx = mx + 2.75, tz = -Z + 2.05; B("#5a4334", X - mx, .02, Z + mz, (mx + X) / 2, .004, (mz - Z) / 2, { r: 0 });
{ const F = "#20242e", post = (x, z) => B(F, .08, mh, .08, x, 0, z, { r: .015 }); for (const z of [-Z + .1, (mz - Z) / 2, mz]) post(mx, z); post(mx + 1.25, mz); post((mx + 1.25 + X) / 2, mz); post(X - .04, mz); B(F, .1, .08, Z + mz, mx, mh, (mz - Z) / 2, { r: .015 }); B(F, X - mx, .08, .1, (mx + X) / 2, mh, mz, { r: .015 }); const l = (Z + mz) / 2 - .1; pane(l, mh, mx, 0, -Z + .1 + l / 2, PI / 2); pane(l, mh, mx, 0, mz - .05 - l / 2, PI / 2); const q = (X - mx - 1.25) / 2; pane(q - .08, mh, mx + 1.25 + q / 2, 0, mz); pane(q - .08, mh, mx + 1.25 + q * 1.5, 0, mz);
  const P = at(tx, tz); P("#b98552", 2.9, .09, 1.15, 0, .68, 0, { r: .04 }); for (const s of [-1, 1]) { P("#8a5d3b", .12, .68, .8, s * 1.1, 0, 0, { r: .03 }); chair(tx + s * .72, tz + 1.0, PI, "#6a7be0"); chair(tx + s * .72, tz - 1.0, 0, "#6a7be0") } P("#d9dde8", .4, .02, .28, -.7, .77, .25, { r: .01 }); P("#d9dde8", .4, .02, .28, .75, .77, -.25, { r: .01 }); P("#a8dc6a", .16, .2, .16, 0, .77, 0, { r: .04 });
  for (const s of [-.7, .7]) { P("#23272f", .015, .75, .015, s, 2.4, 0, { r: 0 }); P("#ffcf8a", .5, .12, .3, s, 2.28, 0, { lit: 1, r: .04 }); glow("#ffa648", 1.5, .45, tx + s, 2.3, tz) } B("#1a1d24", .62, .2, .14, mx + .66, mh + .08, mz, { r: .04 }) }
const lamp = add(new T.Mesh(block(.5, .11, .06, .03), new T.MeshBasicMaterial({ color: "#3a1518" })), mx + .66, mh + .18, mz + .06), lampGlow = glow("#ff2a1a", 1.9, 0, mx + .66, mh + .18, mz + .12), air = { on: false, k: 0 };
for (const [x, z, s, c] of [[-8.55, -2.15, 1.0, "#f3f0ff"], [-5.55, -6.0, 1.05, "#d9a43a"], [-8.5, 1.08, .8, "#8fc7ff"], [3.5, -6.0, 1.15, "#8fc7ff"], [8.5, -5.95, 1.2, "#f3f0ff"], [8.5, -1.65, 1.1], [-4.7, 6.0, 1.15, "#b69af0"], [3.2, 6.0, 1.1, "#f3f0ff"], [8.5, 6.0, 1.0], [-.3, 6.05, .85, "#8fc7ff"]]) plant(x, z, s, c);
// where robots spend a break. via = the last corners before the spot; play = what they do there
const REST = [{ x: -4.45, z: 2.4, yaw: PI, c: -5.5, vz: 3.0, play: "arcade", scr: 1 }, { x: 1.4, z: 2.85, yaw: 0, c: -1.25, vz: 2.6, play: "pool" }, { x: -6.6, z: 2.75, yaw: -PI / 2, sit: .4, c: -5.5, play: "pad", scr: 0 }, { x: -.72, z: 4.05, yaw: PI / 2, c: -1.25, play: "pool" }, { x: -6.6, z: 1.7, yaw: -PI / 2, sit: .4, c: -5.5, play: "pad", scr: 0 }, { x: -1.95, z: 2.4, yaw: PI, c: -5.5, vz: 3.0, play: "arcade", scr: 3 }, { x: -3.2, z: 2.4, yaw: PI, c: -5.5, vz: 3.0, play: "arcade", scr: 2 },
  { x: -X + .95, z: 4.3, yaw: PI / 2, sit: .55, c: -5.5, vz: 3.65, via: [[-7.2, 3.65], [-7.2, 4.3]] }, { x: -X + .95, z: 5.5, yaw: PI / 2, sit: .55, c: -5.5, vz: 3.65, via: [[-7.2, 3.65], [-7.2, 5.5]] }, { x: -2.8, z: -5.55, yaw: PI, c: -4.65 }, { x: 3.1, z: 4.1, yaw: -PI / 2, c: 3.1 }, { x: tx + .72, z: tz + 1, yaw: PI, sit: .5, c: 4.65, vz: tz + 1.5 }, { x: tx - .72, z: tz - 1, yaw: 0, sit: .5, c: 4.65, vz: tz - 1.5 }, { x: 2.3, z: -5.55, yaw: PI, c: 3.1 }];
const COFFEE = { x: .7, z: -5.5, yaw: PI, c: -.8 }, OUT = { x: -X - .7, z: 0, yaw: PI / 2, c: -8.1 }, BOSS = { x: -7.55, z: -5.05, yaw: PI / 4, sit: .5, c: -5.77, vz: -2.45, via: [[-8.1, -2.75], [-8.25, -4.6]] };

for (const [k, m] of [["matte", MATTE], ["lit", LIT]]) { const o = add(new T.Mesh(mergeGeometries(still3[k].map(g => g.index ? g.toNonIndexed() : g)), m)); o.castShadow = o.receiveShadow = k === "matte" }

// ---- light: dim blue night, one soft key light with shadows, warm lamps, blue from the screens
S.add(new T.HemisphereLight("#c3ceff", "#4a4058", 1.35)); const key = add(new T.DirectionalLight("#ffe9d2", 1.55), 6, 15, 3.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.bias = -.0005; key.shadow.normalBias = .03; Object.assign(key.shadow.camera, { left: -13, right: 13, top: 12, bottom: -12, near: 2, far: 32 });
const bulb = (c, k, d, x, y, z) => add(new T.PointLight(c, k, d, 1.6), x, y, z); bulb("#ff9d45", 8, 6, -6.8, 1.9, 5.6); bulb("#ffa550", 9, 6, tx, 2.0, tz); bulb("#ffa550", 7, 5, 1.4, 1.9, -Z + 1); bulb("#ffa550", 7, 5.5, -2.8, 1.7, -5.2); bulb("#ffb060", 7, 5, POOL.x, 2.1, POOL.z); bulb("#ffb050", 8, 5, -7.0, 2.1, -4.5); bulb("#ffb060", 4, 3, -X - .4, 1.7, 0); const play = bulb("#8f7bff", 0, 5, -6.9, 1.4, 2.2), arcade = bulb("#ff6fc0", 2.5, 4.5, -3.2, 1.5, 2.6);
const cool = PODS.map(([x, z]) => bulb("#4f95ff", 0, 5, x, 1.5, z)), red = bulb("#ff2a1a", 0, 3.5, mx + .66, mh + .1, mz + .5);

// ---- robots
const COLORS = ["#8fc7ff", "#a8dc4a", "#ff9a4a", "#f4f4fb", "#b392f0"], SPARE = ["ชิโระ", "มะตูม", "พิกเซล", "ดัมมี่", "อะตอม", "ไข่มุก", "โบ๊ท", "ซันนี่"], bots = [], part = (color, w, h, d, r, x, y, z, parent) => { const m = new T.Mesh(block(w, h, d, r), typeof color === "string" ? new T.MeshStandardMaterial({ color, roughness: .7 }) : color); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m }, joint = (x, y, z, parent) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g };
const over = new T.Scene(), flag = (w, h) => { const c = canvas(w, h, () => {}), t = tex(c), o = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false, toneMapped: false })); o.center.set(.5, 0); o.g = c.getContext("2d"); o.wide = w; o.high = h; o.t = t; o.visible = false; over.add(o); return o }; // names and speech are drawn after the blur, so they stay sharp
// token numbers: the big three added up (cache reads are shown apart, they would swamp the rest)
const short = n => n < 1000 ? "" + n : n < 999500 ? +(n / 1000).toFixed(n < 99950 ? 1 : 0) + "K" : +(n / 1e6).toFixed(n < 99.95e6 ? 1 : 0) + "M", main = v => v[0] + v[1] + v[2];
function write(g, text, x, y, size, color) { g.font = size + "px Itim"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = size / 4; g.strokeStyle = "rgba(18,20,28,.85)"; g.strokeText(text, x, y); g.fillStyle = color; g.fillText(text, x, y) }
function label(o, name, color, n, rank) { // the name over a robot's head; under it the model's tag and today's tokens, once there are any
  const said = `${name}|${n}|${rank?.tier}`; if (o.said === said) return; o.said = said; const g = o.g, two = !!(n || rank); g.clearRect(0, 0, 420, 150); g.textAlign = "center"; o.lines = two ? 2 : 1;
  write(g, name, 210, two ? 44 : 104, 60, color); o.text = g.measureText(name).width; o.t.needsUpdate = true; if (!two) return;
  const tag = rank && badge(rank.tier), tw = tag ? tag.width * 4 : 0; g.font = "48px Itim"; const nw = n ? g.measureText(short(n)).width : 0, wide = tw + (tag && n ? 12 : 0) + nw, left = 210 - wide / 2;
  if (tag) { g.imageSmoothingEnabled = false; g.drawImage(tag, Math.round(left), 82, tw, tag.height * 4) }
  if (n) write(g, short(n), left + wide - nw / 2, 112, 48, "#dfe6f5"); o.text = Math.max(o.text, wide);
}
// labels never sit on each other: the lowest one on screen keeps its place, the ones behind it are lifted
function spread(dt) {
  const k = Math.min(innerWidth, innerHeight) / 1080, taken = [], list = bots.filter(b => b.tag.visible).map(b => { V.copy(b.tag.position).project(cam); return { o: b.tag, x: (V.x + 1) / 2 * innerWidth, y: (1 - V.y) / 2 * innerHeight } }).sort((a, b) => b.y - a.y);
  for (const { o, x, y } of list) {
    const half = (o.text * .235 + 4) * k, low = (o.lines > 1 ? 3 : 7) * k, high = (o.lines > 1 ? 68 : 36) * k; let up = 0, hit; // the model tag reaches lower than plain numbers
    while ((hit = taken.find(t => x - half < t.right && x + half > t.left && y - up - high < t.bottom && y - up - low > t.top))) up = y - low - hit.top + 1;
    taken.push(o.box = { left: x - half, right: x + half, top: y - up - high, bottom: y - up - low }); // status.js: a click on the label counts too
    o.lift = (o.lift || 0) + (up - (o.lift || 0)) * (still ? 1 : Math.min(1, dt * 8)); o.center.y = -o.lift / (150 * .47 * k);
  }
}
// the board: today's total and who used most
const sign = flag(640, 520); sign.renderOrder = -1;
function board(tk) {
  sign.visible = tk !== undefined; const said = JSON.stringify(tk); if (!sign.visible || sign.said === said) return; sign.said = said;
  const g = sign.g; g.clearRect(0, 0, 640, 520); g.fillStyle = "rgba(24,28,40,.94)"; g.strokeStyle = "#c9a24a"; g.lineWidth = 6; g.beginPath(); g.roundRect(3, 3, 634, 514, 30); g.fill(); g.stroke();
  g.textAlign = "center"; write(g, "token วันนี้", 320, 46, 46, "#ffd45c"); write(g, tk ? short(main(tk.today)) : "กำลังนับ...", 320, 135, tk ? 112 : 60, "#f4f7ff");
  (tk?.top || []).forEach((r, i) => { const name = r.name || bots.find(b => b.d.id === r.id)?.name, y = 232 + i * 48; g.textAlign = "left"; write(g, name ? `${name}  ${r.sign}` : r.sign, 40, y, 38, "#dfe6f5"); g.textAlign = "right"; write(g, short(r.n), 600, y, 38, "#8df3ff") });
  g.textAlign = "center"; write(g, "เข้า + ออก + เขียนแคช (ไม่รวมอ่านแคช)", 320, 486, 28, "#8b95ad"); sign.t.needsUpdate = true;
}
const speech = () => { const o = flag(300, 170); o.say = text => { const g = o.g; g.clearRect(0, 0, 300, 170); g.fillStyle = "#fffaf0"; g.beginPath(); g.roundRect(10, 8, 280, 116, 34); g.moveTo(128, 120); g.lineTo(150, 162); g.lineTo(176, 120); g.fill(); g.fillStyle = "#2a2f3c"; g.font = 'bold 82px "Segoe UI Historic", "Noto Sans Runic", sans-serif'; g.letterSpacing = "10px"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 150, 70); o.t.needsUpdate = true }; return o }, voices = [speech(), speech()];
const RUNES = Array.from({ length: 0x16EB - 0x16A0 }, (_, i) => String.fromCodePoint(0x16A0 + i)); // the agents talk in runes (letters of the Unicode Runic block)
const babble = () => { const l = [...RUNES]; return Array.from({ length: 4 }, () => l.splice(Math.random() * l.length | 0, 1)[0]).join("") };
const DARK = new T.MeshStandardMaterial({ color: "#1c212c", roughness: .35 }), GREY = new T.MeshStandardMaterial({ color: "#5b6477", roughness: .7 });
function robot(d, i, boss) { // looks towards +z; the group's origin is between the feet
  const g = new T.Group(), paint = new T.MeshStandardMaterial(boss ? { color: "#ffc22e", roughness: .32, metalness: .25, emissive: "#8a4a00", emissiveIntensity: .35 } : { color: COLORS[i % 5], roughness: .68 }), eyes = new T.MeshBasicMaterial({ color: "#8df3ff" }), body = joint(0, .24, 0, g), b = { i, d, boss, g, eyes, body, seed: i * 5.7, job: null, desk: null, at: OUT, goal: OUT, path: [], wait: 0, size: boss ? 1.32 : 1.16 };
  part(paint, .44, .4, .34, .07, 0, .2, 0, body); part(DARK, .2, .13, .03, .02, 0, .24, .165, body); part(eyes, .05, .05, .02, .01, .04, .25, .18, body); part(GREY, .16, .06, .16, .02, 0, .42, 0, body);
  const head = b.head = joint(0, .44, 0, body); part(paint, .62, .48, .5, .1, 0, .25, 0, head); part(DARK, .5, .31, .04, .05, 0, .25, .24, head); b.eye = [-1, 1].map(s => part(eyes, .085, .13, .02, .03, s * .115, .26, .262, head)); for (const s of [-1, 1]) part(GREY, .06, .18, .18, .025, s * .33, .25, 0, head); part(GREY, .03, .13, .03, .01, .14, .54, 0, head); part(eyes, .08, .08, .08, .03, .14, .63, 0, head);
  b.arm = [-1, 1].map(s => { const a = joint(s * .27, .34, 0, body); part(paint, .12, .3, .13, .04, 0, -.13, 0, a); part(GREY, .11, .1, .12, .035, 0, -.31, 0, a); return a }); b.leg = [-1, 1].map(s => { const l = joint(s * .11, .02, 0, body); part(GREY, .13, .18, .14, .03, 0, -.08, 0, l); part(paint, .16, .09, .23, .035, 0, -.2, .03, l); return l });
  if (boss) { for (const [x, z] of [[-.16, .1], [0, .16], [.16, .1], [-.16, -.1], [.16, -.1]]) part(paint, .08, .2, .08, .02, x, .56, z, head); part(paint, .42, .08, .32, .02, 0, .51, 0, head);
    b.aura = [glow("#ffb52a", 3.1, .34, 0, 0, 0), glow("#ffd670", 1.7, .1, 0, 0, 0)]; b.shine = bulb("#ffc040", 2.6, 3.6, 0, 0, 0); b.ring = add(new T.Mesh(new T.PlaneGeometry(2.3, 2.3), new T.MeshBasicMaterial({ map: halo, color: "#ffb52a", transparent: true, opacity: .55, depthWrite: false, blending: T.AdditiveBlending }))); b.ring.rotation.x = -PI / 2; b.spark = Array.from({ length: 9 }, () => glow("#ffe48a", .13, .9, 0, 0, 0)) }
  g.traverse(o => { o.bot = b }); g.scale.setScalar(b.size); g.position.set(OUT.x, 0, OUT.z); g.visible = false; S.add(g); let n = [...d.id].reduce((a, c) => a + c.charCodeAt(0), 0) % SPARE.length; for (let k = 0; k < SPARE.length && bots.some(o => o.name === SPARE[n]); k++) n = (n + 1) % SPARE.length; const name = d.name || SPARE[n]; b.name = name; b.color = boss ? "#ffd45c" : COLORS[i % 5]; b.tag = flag(420, 150); label(b.tag, name, b.color, 0); bots.push(b); return b;
}
const corners = p => [[p.c, p.vz ?? p.z], ...(p.via || [[p.x, p.vz ?? p.z]])], route = (a, b) => { const out = corners(a).reverse(), into = [...corners(b), [b.x, b.z]]; return a.c === b.c ? [...out, ...into] : [...out, [a.c, 0], [b.c, 0], ...into] }; // side corridors all meet the main aisle at z = 0
const settle = b => { b.path = []; b.at = b.goal; b.g.position.set(b.at.x, 0, b.at.z); b.g.rotation.y = b.at.yaw; b.g.visible = b.at !== OUT }, free = l => l.filter(p => !bots.some(b => b.goal === p || b.desk === p)), rest = () => { const l = free(REST), fun = l.filter(p => p.play); const from = fun.length && Math.random() < .8 ? fun : l; return from[Math.random() * from.length | 0] || REST[0] };
const cues = REST.filter(p => p.play === "pool").map(p => { const m = part("#d9a860", .035, .035, 1.25, .012, 0, 0, 0, S); m.visible = false; p.cue = m; m.rotation.order = "YXZ"; m.rotation.set(.09, p.yaw, 0); return m });
const doors = [-1, 1].map(s => { const m = part("#6f86b8", .07, 2.12, .72, .02, -X - .06, 1.06, s * .36, S); m.material.emissive.set("#1b2a4a"); return { m, s } }); let open = 0;

// ---- who is here: a robot for every agent. It works at a desk, plays while on a break, goes home through the door after five minutes, and comes back in when work starts
let started = false, order = null, round = 40, office = 0; const orders = [];
function update({ desks: list, tokens }) {
  const seen = new Set(list.map(d => d.id)); air.on = list.some(d => d.working);
  list.forEach((d, i) => { const b = bots.find(b => b.d.id === d.id) || robot(d, i, d.id === "editor"), had = b.job; b.d = d; b.job = d.working ? d : null;
    if (b.boss) { if (!started) b.goal = BOSS; return }
    if (b.job && !b.desk) { b.desk = b.goal = free(desks.map(o => o.place))[0] || rest(); b.wait = 0; if (started && !had) orders.push(b) } // ponytail: twelve desks; a thirteenth busy agent stands in the break area
    else if (!b.job && b.desk) { b.desk = null; b.goal = d.here ? rest() : OUT; b.wait = 0 }
    else if (!b.job && !d.here) b.goal = OUT; else if (!b.job && b.goal === OUT) b.goal = rest() });
  for (const b of bots) label(b.tag, b.name, b.color, b.d.tok ? main(b.d.tok.today) : 0, b.d.rank); board(tokens); office = tokens ? main(tokens.today) : 0;
  for (const b of bots) { if (!seen.has(b.d.id)) { b.job = b.desk = null; b.goal = OUT } if ((!started || still) && b.at !== b.goal || !started) settle(b) } started = true;
  const busy = list.filter(d => d.working); $("live").textContent = busy.length ? "กำลังทำงาน: " + busy.map(d => `${d.sign} ${d.label} (${d.doing})`).join(", ") : "ทุกตัวพักอยู่";
}

// ---- movement
let errand = 14, stroll = 12; const ease = (o, k, to, s) => { o[k] += (to - o[k]) * s }, dice = n => { const v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v) };
// The director walks over to whoever has just started, says something in robot language, hears the answer, and goes back.
function direct(dt) {
  const boss = bots.find(b => b.boss); if (!boss) return; const ready = b => b.job && b.desk?.desk;
  if (!order) { if (boss.job && (round -= dt) < 0) { round = 45 + Math.random() * 40; const l = bots.filter(b => !b.boss && ready(b) && b.at === b.desk); if (l.length) orders.push(l[Math.random() * l.length | 0]) } // while the director's own session works, he also makes rounds
    const b = orders.shift(); if (!b || !ready(b)) return; const p = b.desk; order = { b, left: 7.5, patience: 40 }; const x = p.c + Math.sign(p.c - p.x) * .12; boss.goal = { x, z: p.z + .62, c: p.c, yaw: Math.atan2(p.x - x, -.62) }; return }
  order.patience -= dt; const near = boss.at === boss.goal && !boss.path.length, there = order.b.at === order.b.desk && order.b.goal === order.b.desk && !order.b.path.length; order.talk = near && there; if (order.talk) order.left -= dt;
  if (!ready(order.b) || order.left < 0 || order.patience < 0) { order = null; if (!orders.length) boss.goal = BOSS }
}
let word = -1; function talk(t) { const boss = bots.find(b => b.boss), on = order?.talk, turn = on ? (order.left % 3.4 > 1.2 ? 0 : 1) : -1, w = Math.floor(t * 3.2); voices.forEach((v, i) => { v.visible = i === turn; if (i === turn) { if (w !== word) v.say(babble()); v.who = i ? order.b : boss } }); if (w !== word) word = w; if (boss) boss.talking = turn === 0; bots.forEach(b => { if (!b.boss) b.talking = turn === 1 && b === order.b; b.listen = on && b === order.b }) }
// Pool: real little shots. The cue ball is pushed towards another ball; balls bounce off each other and the cushions.
let shot0 = 2; function poolTable(dt) {
  const who = bots.filter(b => b.at.play === "pool" && b.at === b.goal && !b.path.length); cues.forEach(c => { c.visible = false }); for (const b of who) { const p = b.at, c = p.cue, poke = b.poke > 0 ? Math.sin(b.poke * 9) * .13 : -.06; b.poke = Math.max(0, (b.poke || 0) - dt); c.visible = true; c.position.set(p.x + Math.sin(p.yaw) * (.62 + poke) + Math.cos(p.yaw) * .24, 1.0, p.z + Math.cos(p.yaw) * (.62 + poke) - Math.sin(p.yaw) * .24) }
  const moving = balls.some(b => b.vx || b.vz); if (who.length && !moving && (shot0 -= dt) < 0) { shot0 = 2.2 + Math.random() * 2; const b = who[Math.random() * who.length | 0], [c, ...o] = balls, q = o[Math.random() * o.length | 0], d = Math.hypot(q.x - c.x, q.z - c.z) || 1, v = 1.5 + Math.random() * 1.3; b.poke = .7; c.vx = (q.x - c.x) / d * v; c.vz = (q.z - c.z) / d * v }
  for (let n = 0; n < 3; n++) { const h = dt / 3; for (const b of balls) { b.x += b.vx * h; b.z += b.vz * h; for (const [k, v, m] of [["x", "vx", POOL.w / 2 - .06], ["z", "vz", POOL.d / 2 - .06]]) if (Math.abs(b[k]) > m) { b[k] = Math.sign(b[k]) * m; b[v] *= -.8 } const f = Math.max(0, 1 - h * .75); b.vx *= f; b.vz *= f; if (Math.hypot(b.vx, b.vz) < .03) b.vx = b.vz = 0 }
    balls.forEach((a, i) => balls.slice(i + 1).forEach(b => { const x = b.x - a.x, z = b.z - a.z, d = Math.hypot(x, z) || .001; if (d < .1) { const nx = x / d, nz = z / d, p = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz, o = (.1 - d) / 2; a.x -= nx * o; a.z -= nz * o; b.x += nx * o; b.z += nz * o; if (p > 0) { a.vx -= p * nx * .95; a.vz -= p * nz * .95; b.vx += p * nx * .95; b.vz += p * nz * .95 } } })) }
  balls.forEach(b => b.m.position.set(POOL.x + b.x, POOL.y + .06, POOL.z + b.z));
}
// Game screens: bright and moving while somebody plays, a slow dim demo otherwise
function games(t) { for (const p of PIX) { const on = bots.some(b => b.at.scr === p.n && !b.path.length && b.at.play), k = Math.floor(t * (on ? 9 : 1.5)); p.m.material.color.setScalar(on ? 1.5 : .45); p.on = on; if (k === p.step) continue; p.step = k; p.k++; const { g, w, h } = p, n = p.k, r = (c, x, y, a = 1, b = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), a, b) }; r(["#14204a", "#0b0d1a", "#141028", "#0a1420"][p.n], 0, 0, w, h);
    if (p.n === 0) { const u = n * 2; r("#2b3f86", 0, 18, w, 18); for (let i = 0; i < 9; i++) { const y = 18 + i * i / 3.6; r((i + (u >> 1)) % 2 ? "#5a6478" : "#69748a", w / 2 - 3 - i * 3, y, 6 + i * 6, 3); r((i + (u >> 1)) % 2 ? "#ff5a5a" : "#fff", w / 2 - 5 - i * 3, y, 2, 3); r((i + (u >> 1)) % 2 ? "#ff5a5a" : "#fff", w / 2 + 3 + i * 3, y, 2, 3) } r("#ffd25c", 48, 4, 6, 6); for (const [c, q, y] of [["#ff9a4a", 0, 28], ["#5aa9ff", 2.4, 24]]) { const x = w / 2 + Math.sin(n * .16 + q) * 11 - 4; r(c, x, y, 9, 4); r("#dff3ff", x + 2, y - 2, 5, 2); r("#11131a", x, y + 4, 2, 2); r("#11131a", x + 7, y + 4, 2, 2) } }
    else if (p.n === 1) { const d = Math.floor(n / 4) % 8; for (let y = 0; y < 3; y++) for (let x = 0; x < 5; x++) if (dice(x * 7 + y * 3 + Math.floor(n / 40)) > .18) { r(["#7dff9a", "#ffd25c", "#ff7ad0"][y], 3 + x * 6 + (d < 4 ? d : 8 - d), 4 + y * 6, 4, 3); r("#0b0d1a", 4 + x * 6 + (d < 4 ? d : 8 - d), 5 + y * 6) } const x = 18 + Math.sin(n * .13) * 14; r("#8ff0ff", x, 35, 5, 3); r("#8ff0ff", x + 2, 33); r("#fff", x + 2, 32 - n * 3 % 30, 1, 3) }
    else if (p.n === 2) { const c = ["#ff7ad0", "#ffd25c", "#6fd3ff", "#7dff9a"], f = n % 30; for (let x = 0; x < 8; x++) for (let y = 0; y < 1 + dice(x + Math.floor(n / 30) * 9) * 4; y++) r(c[(x + y) % 4], 4 + x * 4, 35 - y * 4, 3, 3); for (const [a, b] of [[0, 0], [1, 0], [2, 0], [1, 1]]) r(c[Math.floor(n / 30) % 4], 4 + (2 + Math.floor(n / 30) * 3 % 4 + a) * 4, 2 + Math.min(16, f >> 1) + b * 4, 3, 3); r("#4a4270", 2, 0, 1, 40); r("#4a4270", 36, 0, 1, 40) }
    else { const x = n % 34 + 2; for (let i = 0; i < 9; i++) if (i * 4 + 4 > x) r("#ffe9a8", i * 4 + 4, 20); r("#3f5fd0", 0, 13, w, 2); r("#3f5fd0", 0, 26, w, 2); r("#ffd25c", x - 3, 17, 7, 7); if (n % 2) r("#0a1420", x + 1, 20, 3, 1); r("#ff5a5a", (x + 22) % 40, 17, 6, 7); r("#5ad0ff", (x + 30) % 40, 17, 6, 7); r("#fff", (x + 23) % 40, 19, 1, 2) }
    p.t.needsUpdate = true } }
function live(dt, t) {
  direct(dt); talk(t); poolTable(dt); games(t);
  if ((errand -= dt) < 0) { errand = 16 + Math.random() * 14; const l = bots.filter(b => !b.boss && b.job && b.at === b.desk && b.at === b.goal && order?.b !== b); if (l.length && !bots.some(b => b.goal === COFFEE)) l[Math.random() * l.length | 0].goal = COFFEE } // a working robot fetches coffee now and then
  if ((stroll -= dt) < 0) { stroll = 14 + Math.random() * 12; const l = bots.filter(b => !b.boss && !b.job && b.at === b.goal && b.at !== OUT); if (l.length) l[Math.random() * l.length | 0].goal = rest() } // on a break: tries another game
  const nearDoor = bots.some(b => b.path.length && Math.hypot(b.g.position.x + X, b.g.position.z) < 1.5); open += ((nearDoor ? 1 : 0) - open) * Math.min(1, dt * 6); doors.forEach(d => { d.m.position.z = d.s * (.36 + .7 * open); d.m.scale.z = 1 - .5 * open });
  const s = Math.min(1, dt * 9);
  for (const b of bots) {
    const u = t + b.seed; let yaw = b.at.yaw, walking = false;
    if (!b.path.length && b.at !== b.goal && b.wait <= 0) { b.path = route(b.at, b.goal); b.to = b.goal; b.g.visible = true }
    if (b.path.length) { const p = b.g.position, [x, z] = b.path[0], ax = x - p.x, az = z - p.z, d = Math.hypot(ax, az), m = Math.min(d, 1.25 * dt); walking = true; if (d < .02) { b.path.shift(); yaw = b.g.rotation.y; if (!b.path.length) { b.at = b.to; if (b.at === OUT) b.g.visible = false; if (b.at === COFFEE) { b.wait = 4; if (b.goal === COFFEE) b.goal = b.desk || rest() } } } else { p.x += ax / d * m; p.z += az / d * m; yaw = Math.atan2(ax, az) } }
    else if (b.wait > 0) b.wait -= dt;
    const sit = !walking && b.at.sit, work = !walking && b.job && (b.at.desk || b.at === BOSS), play = !walking && b.at === b.goal && b.at.play, turn = ((yaw - b.g.rotation.y + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; b.g.rotation.y += turn * s; b.work = work;
    const beat = Math.floor(u * 8), part = Math.floor(u / 2.6), mood = dice(part + b.i), swing = Math.sin(u * 9) * .55, typing = work && mood > .22, sleepy = sit && !b.job && !play && !b.boss;
    ease(b.body.position, "y", (sit ? sit / b.size - .02 : .24) + (walking ? Math.abs(Math.sin(u * 9)) * .035 : Math.sin(u * 1.8) * .008) + (play === "arcade" ? Math.abs(Math.sin(u * 5)) * .02 : 0), s); ease(b.body.rotation, "z", play === "pad" ? Math.sin(u * 1.7) * .13 : 0, s * .5); ease(b.body.rotation, "x", play === "pool" && b.poke > 0 ? .22 : 0, s);
    b.leg.forEach((l, i) => ease(l.rotation, "x", sit ? -1.45 : walking ? (i ? swing : -swing) : 0, s));
    b.arm.forEach((a, i) => ease(a.rotation, "x", b.talking && i ? -1.9 - .45 * Math.sin(u * 6) : b.listen && !work ? 0 : play === "arcade" ? -1.35 - (dice(beat * 3 + i) > .5 ? .2 : 0) : play === "pad" ? -1.15 - (dice(beat + i * 9) > .6 ? .1 : 0) : play === "pool" ? (i ? -.75 : -1.25) : typing ? -1.12 - (dice(beat * 2 + i + b.i) > .5 ? .24 : 0) : work ? (mood < .08 ? -2.7 : -1.0) : walking ? (i ? -swing : swing) : b.wait > 0 && i ? -1.5 - .3 * Math.sin(u * 2) : sit ? -.55 : -.05, typing ? Math.min(1, dt * 22) : s)); // types in bursts, sometimes looks around or stretches
    const facing = b.listen && b.at.desk ? Math.sign(b.at.c - b.at.x) * Math.sign(Math.sin(b.at.yaw)) * -1 : 0; ease(b.head.rotation, "y", facing ? 1.0 : play === "arcade" || play === "pad" || b.boss && !work ? Math.sin(u * 1.3) * .08 : work ? (typing ? (dice(part * 3 + b.i) > .5 ? .22 : -.22) : mood < .15 ? .7 : -.7) : walking ? 0 : Math.sin(u * .5) * .4, dt * 4); ease(b.head.rotation, "x", work ? .06 + (typing ? Math.sin(u * 3) * .025 : 0) : sleepy ? .16 : 0, dt * 4);
    const shut = u % 3.9 < .14; b.eye.forEach(e => { e.scale.y = shut ? .12 : sleepy ? .4 : 1 }); b.eyes.color.set(b.boss ? "#fff6d0" : b.job || play ? "#9df6ff" : "#7f9fc0");
  }
}

// ---- picture: drawn once, then blurred at the top and bottom like a tilt-shift lens
const RT = (samples = 0) => new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType, samples }), shot = RT(4), half = RT(), size = new T.Vector2();
const lens = new T.ShaderMaterial({ uniforms: { map: { value: null }, dir: { value: new T.Vector2() }, end: { value: 0 } }, depthTest: false, depthWrite: false, vertexShader: "varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }",
  fragmentShader: `uniform sampler2D map; uniform vec2 dir; uniform float end; varying vec2 v; float rand(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() { float k = smoothstep(.3, .54, abs(v.y - .5)); vec3 c = vec3(0.); float n = 0.; for (int i = -6; i <= 6; i++) { float w = exp(-float(i * i) / 14.); c += min(texture2D(map, v + dir * float(i) * k).rgb, vec3(4.)) * w; n += w; } gl_FragColor = vec4(c / n, 1.);
      if (end > .5) { gl_FragColor.rgb *= 1. - .35 * smoothstep(.45, .95, length(v - .5) * 1.25);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += (rand(gl_FragCoord.xy) - .5) / 255.; } }` });
const quad = new T.Scene(); quad.add(new T.Mesh(new T.PlaneGeometry(2, 2), lens)); quad.children[0].frustumCulled = false; const flat = new T.Camera();
const eye = new T.Vector3(), LOOK = new T.Vector3(0, .5, 0); let far = 50, tall = false;
function aim(turn = 0) { const a = PI / 4 + turn, p = tall ? .84 : .62; eye.set(Math.sin(a) * Math.cos(p), Math.sin(p), Math.cos(a) * Math.cos(p)).multiplyScalar(far).add(LOOK); cam.position.copy(eye); cam.lookAt(LOOK); cam.updateMatrixWorld() }
function fit() { // steps back until the whole model is in the picture, then centres it
  cam.clearViewOffset(); const w = innerWidth, h = innerHeight; R.setSize(w, h); shot.setSize(w, h); half.setSize(w, h); tall = h > w; cam.aspect = w / h; cam.updateProjectionMatrix(); LOOK.set(0, .5, 0); const pts = [-1, 1].flatMap(x => [-1, 1].flatMap(z => [[x * (X + .3), -.5, z * (Z + .3)], [x * (X + .3), x > 0 && z > 0 ? 1 : H, z * (Z + .3)]])).map(p => new T.Vector3(...p)), box = () => { const q = pts.map(p => V.copy(p).project(cam).toArray()); return [0, 1].map(a => [Math.min(...q.map(v => v[a])), Math.max(...q.map(v => v[a]))]) };
  for (far = 16; far < 120; far += .5) { LOOK.y = .5; aim(); const [, [lo, hi]] = box(); LOOK.y += (lo + hi) / 2 * far * Math.tan(cam.fov * PI / 360) / Math.cos(tall ? .84 : .62); aim(); const b = box(); if (b.every(([lo, hi]) => lo > -.97 && hi < .97)) break } }
fit(); addEventListener("resize", fit);

// ---- frames: 30 a second at most
let last = 0, t = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000); if (dt < 1 / 32) return; last = now; t += dt; const s = still ? 1 : Math.min(1, dt * 2); view.tick(dt);
  if (!still || t < 2) live(still ? .05 : dt, t);
  for (const o of desks) { const on = bots.some(b => b.job && b.desk === o.place && (b.at === o.place || b.at === COFFEE)); o.k += ((on ? 1 : 0) - o.k) * s; o.scr.forEach((m, i) => { m.color.setScalar(.06 + 1.5 * o.k); if (on && !still) { o.roll = (o.roll || 0) + dt * (i ? .02 : .035); m.map.offset.y = (i * .37 + o.x - Math.floor(o.roll * 32) / 32) % 1 } }); o.glow.material.opacity = .34 * o.k }
  const boss = bots.find(b => b.boss); bossGlow.material.opacity = boss?.job && boss.at === BOSS ? .4 : 0; play.intensity = PIX[0].on ? 6 : 1;
  cool.forEach((l, i) => { l.intensity = 2.4 * (desks[i * 4].k + desks[i * 4 + 1].k + desks[i * 4 + 2].k + desks[i * 4 + 3].k) });
  air.k += ((air.on ? 1 : 0) - air.k) * s; lamp.material.color.setRGB(.05 + 2.2 * air.k, .012 + .06 * air.k, .014 + .04 * air.k); lampGlow.material.opacity = .75 * air.k; red.intensity = 5 * air.k; // fades, never blinks
  const unit = 2 * far * Math.tan(cam.fov * PI / 360) / innerHeight * Math.min(innerWidth, innerHeight) / 1080 / view.scale; // one picture dot at 1080p, in metres: names and board keep their size when zoomed
  for (const b of bots) { const p = b.g.position, top = (b.body.position.y + 1.16) * b.size; b.tag.visible = b.g.visible && p.x > -X + .2; b.tag.position.set(p.x, top, p.z); b.tag.scale.set(420 * .47 * unit, 150 * .47 * unit, 1);
    if (b.boss) { const y = b.body.position.y * b.size + .55, a = still ? 0 : t; b.aura.forEach((g, i) => { g.position.set(p.x, y, p.z); g.scale.setScalar((i ? 1.5 : 3.1) * (1 + .05 * Math.sin(a * 1.3 + i))) }); b.shine.position.set(p.x, y + .9, p.z); b.ring.position.set(p.x, .035, p.z); b.spark.forEach((g, i) => { const k = (a * .28 + i / 9) % 1, r = .5 + .12 * (i % 3); g.position.set(p.x + Math.cos(i * 2.4 + a * .25) * r, .1 + k * 2, p.z + Math.sin(i * 2.4 + a * .25) * r); g.material.opacity = .9 * Math.sin(k * PI) }) } }
  for (const v of voices) if (v.visible) { const b = v.who, p = b.g.position; v.position.set(p.x, (b.body.position.y + 1.16) * b.size + (b.tag.lines > 1 ? 66 : 40) * unit, p.z); v.scale.set(300 * .5 * unit, 170 * .5 * unit, 1) }
  sign.scale.set(640 * .5 * unit, 520 * .5 * unit, 1);
  aim(drift ? .012 * Math.sin(t * PI * 2 / 70) : 0); spread(dt);
  { const k = Math.min(innerWidth, innerHeight) / 1080, mid = innerHeight > 1.7 * innerWidth, x = mid ? innerWidth / 2 : innerWidth - 176 * k, y = mid ? innerHeight * .24 : 276 * k; // the board hangs in the clear corner; only a phone-shaped window has room for it above the middle
    sign.position.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, V.copy(LOOK).project(cam).z).unproject(cam) }
  for (const v of voices) if (v.visible) v.center.y = -(v.who.tag.lift || 0) / (170 * .5 * Math.min(innerWidth, innerHeight) / 1080); // a bubble rises with its robot's label
  R.setRenderTarget(shot); R.render(S, cam); const u = lens.uniforms; u.map.value = shot.texture; u.dir.value.set(1.1 / R.domElement.height * R.domElement.height / R.domElement.width, 0); u.end.value = 0; R.setRenderTarget(half); R.render(quad, flat); u.map.value = half.texture; u.dir.value.set(0, 1.1 / R.domElement.height); u.end.value = 1; R.setRenderTarget(null); R.render(quad, flat); R.autoClear = false; R.render(over, cam); R.autoClear = true;
  tick(); view.cursor();
}
// point at a robot to frame it, click it for its card; nothing is written in the room itself
const PLAY = { arcade: "เล่นตู้เกม", pool: "เล่นพูล", pad: "เล่นวิดีโอเกม" };
const activity = b => b.job ? (b.job.doing && b.job.doing !== "กำลังทำงาน" ? "กำลังทำงาน: " + b.job.doing : "กำลังทำงาน") : b.goal === OUT ? "กลับบ้านแล้ว" : b.boss ? "อยู่ที่ห้องทำงาน" : PLAY[b.goal.play] || "พักอยู่";
const view = zoomer({ cam, canvas: R.domElement, still });
const tick = statusCard({ bots, cam, canvas: R.domElement, short, main, doing: activity, officeToday: () => office });
await document.fonts.load("60px Itim", "กA"); const es = new EventSource("/events"); es.onmessage = e => { note(""); update(JSON.parse(e.data)) }; es.onerror = () => note("ขาดการติดต่อกับเซิร์ฟเวอร์ รอเชื่อมใหม่...");
if (ask.has("test")) window.office = { air, bots, cam, voices, sign, view, hurry: () => { errand = stroll = round = 0 }, info: () => R.info.render, crew: () => bots.map(b => b.name + ":" + (b.path.length ? "walk>" : "") + (b.goal === OUT ? "out" : b.goal === BOSS ? "own room" : b.goal === COFFEE ? "coffee" : b.goal.desk ? "desk" : b.goal.play || (b.boss ? "visit" : "rest"))).join(", ") + (order?.talk ? " [talking]" : "") }; // for checking only
requestAnimationFrame(frame);
