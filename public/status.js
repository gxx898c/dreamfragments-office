// Pointing at a robot frames it; clicking opens its status card at the side, like a game's character sheet.
import * as T from "three";
import { badge } from "/badge.js";

export function statusCard({ bots, cam, canvas, short, main, doing, officeToday }) {
  const $ = id => document.getElementById(id), ray = new T.Raycaster(), mouse = new T.Vector2(), box = new T.Box3(), v = new T.Vector3();
  let at = null, picked = null, face = null, shown = "";

  // the robot under the pointer: its body first, and its name label when the pointer is on no body
  function under() {
    if (!at) return null;
    mouse.set(at.x / innerWidth * 2 - 1, 1 - at.y / innerHeight * 2); ray.setFromCamera(mouse, cam);
    return ray.intersectObjects(bots.filter(b => b.g.visible).map(b => b.g))[0]?.object.bot
      || bots.find(b => { const r = b.tag.visible && b.tag.box; return r && at.x > r.left && at.x < r.right && at.y > r.top && at.y < r.bottom }) || null;
  }

  // corner brackets round the robot on screen
  function frameRound(el, b) {
    el.hidden = !b || !b.g.visible; if (el.hidden) return;
    box.setFromObject(b.g); const xs = [], ys = [];
    for (let i = 0; i < 8; i++) { v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(cam); xs.push((v.x + 1) / 2 * innerWidth); ys.push((1 - v.y) / 2 * innerHeight) }
    const left = Math.min(...xs) - 5, top = Math.max(Math.min(...ys) - 5, b.tag.box?.bottom + 2 || 0); // not over its own name
    Object.assign(el.style, { left: left + "px", top: top + "px", width: Math.max(...xs) + 5 - left + "px", height: Math.max(...ys) + 5 - top + "px" });
  }

  // its own picture: a copy of the robot, standing still, drawn by a small renderer of its own
  function portrait(b) {
    if (!face) { face = new T.WebGLRenderer({ antialias: true, alpha: true }); face.setPixelRatio(2); face.setSize(200, 200, false); face.toneMapping = T.ACESFilmicToneMapping; face.toneMappingExposure = 1.5; $("face").append(face.domElement) }
    const scene = new T.Scene(), bot = b.g.clone(); bot.visible = true; bot.position.set(0, 0, 0); bot.rotation.set(0, .45, 0);
    bot.traverse(o => { if (o.isGroup && o !== bot) o.rotation.set(0, 0, 0); else if (o.isMesh && o.material === b.eyes) o.scale.set(1, 1, 1) }); bot.children[0].position.set(0, .24, 0);
    const sun = new T.DirectionalLight("#fff0d8", 2); sun.position.set(2, 3, 4); scene.add(bot, sun, new T.HemisphereLight("#dfe8ff", "#37304f", 2.2));
    box.setFromObject(bot); const mid = box.getCenter(new T.Vector3()), tall = box.getSize(new T.Vector3()).y, lens = new T.PerspectiveCamera(24, 1, .1, 30);
    lens.position.set(0, mid.y + tall * .15, tall * .66 / Math.tan(12 * Math.PI / 180)); lens.lookAt(mid); face.render(scene, lens);
  }

  function write() {
    const b = picked, k = b.d.tok, now = doing(b), office = officeToday(), said = [b.name, b.d.sign, now, JSON.stringify(k), JSON.stringify(b.d.rank), office].join("|");
    if (said === shown) return; shown = said;
    $("who").textContent = b.name; $("who").style.color = b.color; $("role").textContent = `${b.d.sign} · ${b.d.label}`;
    const r = b.d.rank, tag = r && badge(r.tier, r.ver); if (tag) tag.setAttribute("aria-label", `รุ่น ${r.tier} ${r.ver}`); $("rank").replaceChildren(...tag ? [tag] : []);
    $("state").textContent = now; $("state").className = b.job ? "busy" : "";
    $("tok").hidden = !k; if (!k) return;
    const share = office ? main(k.today) / office : 0, row = (name, f, cls = "") => `<tr class="${cls}"><th>${name}</th><td>${short(f(k.today))}</td><td>${short(f(k.all))}</td></tr>`;
    $("sum").textContent = short(main(k.today)); $("bar").style.width = Math.min(100, share * 100) + "%"; $("share").textContent = `${share && share < .01 ? "<1" : Math.round(share * 100)}% ของทั้งออฟฟิศวันนี้`;
    $("rows").innerHTML = row("เข้า", u => u[0]) + row("ออก", u => u[1]) + row("เขียนแคช", u => u[2]) + row("รวม", main, "total") + row("อ่านแคช", u => u[3], "apart"); // fixed words and numbers only
  }

  function pick(b) {
    picked = b; shown = ""; $("card").hidden = !b;
    if (b) { portrait(b); write() }
  }
  function size() { $("card").style.fontSize = 18 * Math.max(.66, Math.min(innerWidth, innerHeight) / 1080) + "px"; $("card").classList.toggle("tall", innerHeight > innerWidth) }
  size(); addEventListener("resize", size);
  canvas.addEventListener("pointermove", e => { at = { x: e.clientX, y: e.clientY } }); canvas.addEventListener("pointerleave", () => { at = null });
  canvas.addEventListener("click", e => { at = { x: e.clientX, y: e.clientY }; pick(under()) }); // a click on the floor closes the card
  $("close").onclick = () => pick(null); addEventListener("keydown", e => { if (e.key === "Escape") pick(null) });

  return function tick() { // every frame: the frames follow walking robots, the card follows the news
    const over = under(); canvas.style.cursor = over ? "pointer" : "";
    frameRound($("hover"), over === picked ? null : over); frameRound($("sel"), picked); if (picked) write();
  };
}
