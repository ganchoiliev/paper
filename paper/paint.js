/**
 * A picture of one side of the letter, painted from the page itself.
 *
 * Where the browser can hand a live element to WebGL, nothing here is used.
 * Everywhere else the paper still has to carry its words while it moves, so
 * this reads where the browser has laid out every box and every letter and
 * paints the same thing onto a canvas: same words, same places, same colours.
 *
 * It is asked for two kinds of picture. With the words, for paper that is
 * moving. Without them, for paper at rest, where the page's own text is shown
 * over the lit sheet and stays as sharp, as selectable and as typeable as
 * the browser makes it.
 *
 * It knows only what a sheet of PLICO uses: flat colour, rules, discs, type.
 */
const clear = (c) => !c || c === "transparent" || /rgba\(.*,\s*0\)$/.test(c);
/** What decides where a field's letters fall. A stand-in given the same of each lays its text out the same way. */
const SET = [
    "fontFamily",
    "fontSize",
    "fontWeight",
    "fontStyle",
    "fontStretch",
    "fontKerning",
    "fontFeatureSettings",
    "letterSpacing",
    "wordSpacing",
    "lineHeight",
    "textAlign",
    "textIndent",
    "textTransform",
    "tabSize",
    "paddingTop",
    "paddingRight",
    "paddingBottom",
    "paddingLeft",
    "borderTopWidth",
    "borderRightWidth",
    "borderBottomWidth",
    "borderLeftWidth",
];
export function paintSide(el, k, { words }) {
    const box = el.getBoundingClientRect(), picture = document.createElement("canvas");
    picture.width = Math.max(1, Math.round(box.width * k));
    picture.height = Math.max(1, Math.round(box.height * k));
    const x = picture.getContext("2d");
    if (!x)
        return picture;
    x.scale(k, k);
    x.translate(-box.left, -box.top);
    x.textBaseline = "alphabetic";
    const range = document.createRange();
    /** One run of text, a letter at a time, each where the browser put it. */
    const letters = (node, cs, color, alpha) => {
        const text = node.data;
        x.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        x.fillStyle = color;
        x.globalAlpha = alpha;
        const up = x.measureText("M").fontBoundingBoxAscent;
        for (let i = 0; i < text.length; i++) {
            if (/\s/.test(text[i]))
                continue;
            range.setStart(node, i);
            range.setEnd(node, i + 1);
            const r = range.getBoundingClientRect();
            if (r.width)
                x.fillText(text[i], r.left, r.top + up);
        }
    };
    /**
     * What is typed in a field is not text the page can be asked about. A stand-in is put exactly over the field,
     * set the same way and holding the same words, read, and taken away again before anything is drawn to the screen.
     */
    const field = (node, cs, alpha) => {
        const shown = node.value || node.placeholder;
        if (!shown)
            return;
        const r = node.getBoundingClientRect(), twin = document.createElement("div"), s = twin.style;
        s.cssText =
            "position:fixed;margin:0;overflow:hidden;visibility:hidden;pointer-events:none;box-sizing:border-box;border-style:solid;border-color:transparent;overflow-wrap:break-word";
        s.left = `${r.left}px`;
        s.top = `${r.top}px`;
        s.width = `${r.width}px`;
        s.height = `${r.height}px`;
        for (const p of SET)
            s[p] = cs[p];
        if (node instanceof HTMLTextAreaElement)
            s.whiteSpace = "pre-wrap";
        else {
            // A one-line field sets its words in the middle of its height.
            s.whiteSpace = "pre";
            s.display = "flex";
            s.alignItems = "center";
        }
        twin.textContent = shown;
        document.body.append(twin);
        if (twin.firstChild instanceof Text)
            letters(twin.firstChild, cs, node.value ? cs.color : getComputedStyle(node, "::placeholder").color, alpha);
        twin.remove();
    };
    const walk = (node, alpha) => {
        if (node instanceof Text) {
            if (words && node.parentElement) {
                const cs = getComputedStyle(node.parentElement);
                letters(node, cs, cs.color, alpha);
            }
            return;
        }
        if (!(node instanceof HTMLElement))
            return;
        const cs = getComputedStyle(node);
        if (cs.display === "none")
            return;
        const a = alpha * Number(cs.opacity), r = node.getBoundingClientRect();
        const round = cs.borderTopLeftRadius.endsWith("%") || parseFloat(cs.borderTopLeftRadius) >= Math.min(r.width, r.height) / 2 - 0.5;
        x.globalAlpha = a;
        const shape = () => {
            x.beginPath();
            if (round && r.width > 0)
                x.ellipse(r.left + r.width / 2, r.top + r.height / 2, r.width / 2, r.height / 2, 0, 0, 7);
            else
                x.rect(r.left, r.top, r.width, r.height);
        };
        if (!clear(cs.backgroundColor)) {
            x.fillStyle = cs.backgroundColor;
            shape();
            x.fill();
        }
        // Hard-edged bands down the box, which is all the seal is.
        const bands = [...cs.backgroundImage.matchAll(/(rgba?\([^)]+\))\s+([\d.]+)%(?:\s+([\d.]+)%)?/g)];
        if (bands.length) {
            x.save();
            shape();
            x.clip();
            bands.forEach((m, i) => {
                const from = m[3] ? Number(m[2]) : i === 0 ? 0 : Number(m[2]), to = m[3] ? Number(m[3]) : bands[i + 1] ? Number(bands[i + 1][2]) : 100;
                x.fillStyle = m[1];
                x.fillRect(r.left, r.top + (r.height * from) / 100, r.width, (r.height * (to - from)) / 100 + 0.5);
            });
            x.restore();
        }
        for (const [side, px, py, w, h] of [
            ["Top", r.left, r.top, r.width, 0],
            ["Bottom", r.left, r.bottom, r.width, 0],
            ["Left", r.left, r.top, 0, r.height],
            ["Right", r.right, r.top, 0, r.height],
        ]) {
            const t = parseFloat(cs[`border${side}Width`]);
            if (!t || cs[`border${side}Style`] === "none" || clear(cs[`border${side}Color`]))
                continue;
            x.fillStyle = cs[`border${side}Color`];
            x.fillRect(side === "Right" ? px - t : px, side === "Bottom" ? py - t : py, w || t, h || t);
        }
        if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) {
            if (words)
                field(node, cs, a);
            return;
        }
        for (const child of node.childNodes)
            walk(child, a);
    };
    walk(el, 1);
    return picture;
}
