// A picture of a side of the letter, painted from the page itself.
//
// Where the browser can hand a live element to WebGL, nothing here is used.
// Everywhere else the paper still has to show its words while it moves, so
// this reads where the browser has laid out every box and every letter and
// paints the same thing onto a canvas: same words, same places, same colours.
// It knows only what a sheet of PLICO uses: flat colour, rules, discs, type.

const clear = (c) => !c || c === "transparent" || /rgba\(.*,\s*0\)$/.test(c);

export function paintSide(el, k) {
  const box = el.getBoundingClientRect(), cv = document.createElement("canvas");
  cv.width = Math.round(box.width * k); cv.height = Math.round(box.height * k);
  const x = cv.getContext("2d"); x.scale(k, k); x.translate(-box.left, -box.top); x.textBaseline = "alphabetic";
  const range = document.createRange();
  const walk = (node, alpha) => {
    if (node.nodeType === 3) { type(node, alpha); return; }
    if (node.nodeType !== 1) return;
    const cs = getComputedStyle(node); if (cs.display === "none") return;
    const a = alpha * Number(cs.opacity), r = node.getBoundingClientRect(), round = cs.borderTopLeftRadius.endsWith("%") || parseFloat(cs.borderTopLeftRadius) >= Math.min(r.width, r.height) / 2 - 0.5;
    x.globalAlpha = a;
    const shape = () => { x.beginPath(); if (round && r.width > 0) x.ellipse(r.left + r.width / 2, r.top + r.height / 2, r.width / 2, r.height / 2, 0, 0, 7); else x.rect(r.left, r.top, r.width, r.height); };
    if (!clear(cs.backgroundColor)) { x.fillStyle = cs.backgroundColor; shape(); x.fill(); }
    const bands = [...cs.backgroundImage.matchAll(/(rgba?\([^)]+\))\s+([\d.]+)%(?:\s+([\d.]+)%)?/g)];
    if (bands.length) { // hard-edged bands down the box, which is all the seal is
      x.save(); shape(); x.clip();
      bands.forEach((m, i) => { const from = m[3] ? Number(m[2]) : i === 0 ? 0 : Number(m[2]), to = m[3] ? Number(m[3]) : bands[i + 1] ? Number(bands[i + 1][2]) : 100; x.fillStyle = m[1]; x.fillRect(r.left, r.top + (r.height * from) / 100, r.width, (r.height * (to - from)) / 100 + 0.5); });
      x.restore();
    }
    for (const [side, px, py, w, h] of [["Top", r.left, r.top, r.width, 0], ["Bottom", r.left, r.bottom, r.width, 0], ["Left", r.left, r.top, 0, r.height], ["Right", r.right, r.top, 0, r.height]]) {
      const t = parseFloat(cs[`border${side}Width`]); if (!t || cs[`border${side}Style`] === "none") continue;
      x.fillStyle = cs[`border${side}Color`]; x.fillRect(side === "Right" ? px - t : px, side === "Bottom" ? py - t : py, w || t, h || t);
    }
    for (const child of node.childNodes) walk(child, a);
  };
  const type = (node, alpha) => {
    const cs = getComputedStyle(node.parentElement), text = node.data;
    x.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; x.fillStyle = cs.color; x.globalAlpha = alpha;
    const up = x.measureText("M").fontBoundingBoxAscent;
    for (let i = 0; i < text.length; i++) {
      if (/\s/.test(text[i])) continue;
      range.setStart(node, i); range.setEnd(node, i + 1);
      const r = range.getBoundingClientRect(); if (!r.width) continue;
      x.fillText(text[i], r.left, r.top + up);
    }
  };
  walk(el, 1);
  return cv;
}
