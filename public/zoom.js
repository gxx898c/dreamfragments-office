// Zoom with the wheel or the buttons, drag to look around. Only the picture is cropped and enlarged: the camera itself never moves.
export function zoomer({ cam, canvas, still }) {
  const MAX = 3.5, clamp = (v, hi) => Math.max(0, Math.min(hi, v));
  let z = 1, want = 1, x = 0, y = 0, anchor = null, drag = null, moved = false; // x, y = top left of what is shown, in pixels of the whole picture

  function zoomTo(next, ax = innerWidth / 2, ay = innerHeight / 2) {
    want = Math.max(1, Math.min(MAX, next)); if (want < 1.01) want = 1; // + then − must land on exactly 1
    anchor = { ax, ay, px: x + ax / z, py: y + ay / z }; // the spot under the pointer stays under it
  }
  function apply() {
    const w = innerWidth, h = innerHeight; x = clamp(x, w - w / z); y = clamp(y, h - h / z);
    if (z === 1) cam.clearViewOffset(); else cam.setViewOffset(w, h, x, y, w / z, h / z);
  }

  canvas.addEventListener("wheel", e => { e.preventDefault(); zoomTo(want * Math.exp(-e.deltaY * (e.deltaMode ? 40 : 1) * .0015), e.clientX, e.clientY) }, { passive: false });
  canvas.addEventListener("pointerdown", e => { if (e.button) return; drag = { x: e.clientX, y: e.clientY }; moved = false; canvas.setPointerCapture(e.pointerId) });
  canvas.addEventListener("pointermove", e => {
    if (!drag || z === 1 || !moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
    moved = true; want = z; anchor = null; x -= (e.clientX - drag.x) / z; y -= (e.clientY - drag.y) / z; drag = { x: e.clientX, y: e.clientY }; apply();
  });
  for (const end of ["pointerup", "pointercancel"]) canvas.addEventListener(end, () => { drag = null });
  canvas.addEventListener("click", e => { if (moved) e.stopImmediatePropagation() }, true); // the end of a drag is not a click on a robot
  document.getElementById("zoom").onclick = e => { const by = e.target.dataset.by; if (by !== undefined) zoomTo(+by ? want * by : 1) };
  addEventListener("resize", () => { z = want = 1; x = y = 0; anchor = null });

  return {
    get scale() { return z },
    tick(dt) { // eases to the asked zoom, quickly but without a jump
      if (z === want) return;
      z += (want - z) * (still ? 1 : Math.min(1, dt * 10)); if (Math.abs(want - z) < .002) z = want;
      if (anchor) { x = anchor.px - anchor.ax / z; y = anchor.py - anchor.ay / z }
      apply();
    },
    cursor() { if (drag && moved) canvas.style.cursor = "grabbing"; else if (z > 1 && !canvas.style.cursor) canvas.style.cursor = "grab" },
  };
}
