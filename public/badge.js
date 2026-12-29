// A rank tag for the model in use, drawn dot by dot: each model family has its own colours and trim.

// 0-9 then A-Z, seven rows each; a row is one base-32 digit holding five dots
const FONT = ("ehjlphe 4c4444e eh1248v u11e11u 26aiv22 vgu11he 68guhhe v124888 ehhehhe ehhf12c " +
  "ehhvhhh uhhuhhu ehggghe uhhhhhu vgguggv vgguggg ehgnhhf hhhvhhh e44444e 72222ic hikokih ggggggv hrllhhh hpljhhh ehhhhhe " +
  "uhhuggg ehhhlid uhhukih fgge11u v444444 hhhhhhe hhhhha4 hhhllla hha4ahh hha4444 v1248gv").split(" ");

// [frame, fill, light along the top, letters, letter shadow, trim]
const STYLE = {
  opus: ["#ffcf4a", "#8e1f3c", "#b8324f", "#ffe9a6", "#4a0d1e", "studs"],
  sonnet: ["#c4f4ff", "#2597c9", "#53c6ee", "#ffffff", "#10567a", "sparks"],
  haiku: ["#2f7d27", "#5cbc39", "#8be25c", "#ffffff", "#246a1e", "drips"],
  fable: ["#b06bff", "#2b0f5c", "#48209a", "#f1e3ff", "#130433", "stars"],
  other: ["#8a828f", "#322c37", "#4a4350", "#eae5ee", "#17131a", ""],
};

const made = new Map();
export function badge(tier, ver = "") { // a small canvas, 15 dots high: show it enlarged, without smoothing
  const text = `${tier} ${ver}`.trim().toUpperCase(); if (made.has(text)) return made.get(text);
  const [frame, fill, light, ink, shade, trim] = STYLE[tier] || STYLE.other, wide = c => c === " " ? 3 : c === "." ? 1 : 5;
  const w = [...text].reduce((n, c) => n + wide(c) + 1, -1) + 8, c = document.createElement("canvas"); c.width = w; c.height = 15;
  const g = c.getContext("2d"), dot = (colour, x, y, dw = 1, dh = 1) => { g.fillStyle = colour; g.fillRect(x, y, dw, dh) };
  dot("#0e0c14", 1, 1, w - 2, 13); dot("#0e0c14", 0, 2, w, 11); // outline with the corners cut
  dot(frame, 1, 2, w - 2, 11); dot(fill, 2, 3, w - 4, 9); dot(light, 2, 3, w - 4, 2);
  const letters = (colour, dx, dy) => { let x = 4 + dx; for (const ch of text) {
    if (ch === ".") dot(colour, x, 10 + dy);
    else if (ch !== " ") [...FONT[parseInt(ch, 36)] || ""].forEach((row, y) => { const bits = parseInt(row, 32); for (let i = 0; i < 5; i++) if (bits & 16 >> i) dot(colour, x + i, 4 + y + dy) });
    x += wide(ch) + 1 } };
  letters(shade, 1, 1); letters(ink, 0, 0);
  if (trim === "studs") { for (const x of [2, w - 3]) for (const y of [3, 11]) dot("#fff3c4", x, y); for (let x = 6; x < w - 4; x += 8) { dot("#ff6b7d", x, 2); dot("#ff6b7d", x, 12) } }
  if (trim === "sparks") for (const [x, y] of [[3, 1], [w - 4, 13]]) { dot("#ffffff", x, y - 1, 1, 3); dot("#ffffff", x - 1, y, 3, 1) }
  if (trim === "drips") for (let x = 4, i = 0; x < w - 4; x += 5, i++) { dot(frame, x, 13, 2, 1 + i % 2); dot(frame, x + 3, 13) }
  if (trim === "stars") for (let x = 3, i = 0; x < w - 2; x += 6, i++) dot(i % 2 ? "#ff9df2" : "#d9b8ff", x, i % 2 ? 0 : 14);
  made.set(text, c); return c;
}
