---
name: paper
description: Put a sheet of simulated paper on a web page. It arrives as a crumpled ball, opens into a sheet whose two sides are real HTML, can be typed on, and folds in three by a button or by hand. Use when asked for realistic paper in a browser, a page or letter that folds, crumples or unfolds, or live HTML drawn onto a bending surface with HTML-in-Canvas and a fallback for browsers without it. Plain WebGL2, no three.js, no dependencies, no build step.
---

# paper

A sheet of paper for the web, and the rules that made it look like paper and not like cloth. It is the engine behind [PLICO](https://plico.gosmartr.co.uk).

## What is in this folder

| Path | What it is |
| --- | --- |
| `paper/` | The engine: eight ES modules and their type declarations. Copy this folder into a project as it is |
| `paper/index.js` | `createPaper`: the engine joined to a page. Start here |
| `paper/engine.js` | Opening, folding, folding by hand. `createEngine` if you want the paper without the page |
| `paper/sim.js` | The sheet: particles that cannot stretch and resist bending |
| `paper/crumple.js` | The ball, and the creases it leaves in the open sheet |
| `paper/draw.js` | One lamp, its shadow, light through the paper, the paper |
| `paper/paint.js` | Paints the page onto the sheet where the browser cannot do it itself |
| `paper/ball.js` | The crumpled ball, worked out ahead of time by `tools/ball.mjs` |
| `paper/timing.js` | How long each movement takes, in milliseconds |
| `example/index.html` | A whole working page in one file. Copy its structure |

## When to use it

Use it for one sheet that is the centre of the page: a letter, a note, a ticket, a receipt, an invitation.

Do not use it for cloth, flags or cards that flip (a CSS transform does a flip better), for many sheets at once, or for a sheet that is not folded in three across its width. The sheet is 420 by 594 units, an A-series page, with a crease a third and two thirds of the way down. Those numbers are in `paper/sim.js` and the fold logic in `paper/engine.js` assumes them.

## Put it on a page

Start from `example/index.html`. It is one file and every part of it is needed. The contract, in short:

**1. Markup.** A stage that holds everything. A canvas with `content="drawable"`. The two sides of the sheet as children of the canvas, each with the `drawable` attribute and each made of three sections, one to a third. A slot that marks where the open sheet lies.

```html
<div class="stage" id="stage">
  <canvas class="paper" id="paper" content="drawable">
    <article class="side front" id="front" drawable> <section>…</section> <section>…</section> <section>…</section> </article>
    <article class="side back" id="back" drawable> <section>…</section> <section>…</section> <section>…</section> </article>
  </canvas>
  <div class="middle"><div class="slot" id="slot"></div></div>
</div>
```

The front is the inside of the letter. On the back, the bottom section is the face of the folded letter and the top section is what shows when one third is folded. The middle section of the back lies on the table and is never seen.

**2. Two ways to draw.** Ask `supportsHtmlInCanvas()`. If it is true, leave the sides in the canvas: the browser draws them into WebGL live. If not, move them into the slot before calling `createPaper` (`slot.append(front, back)`) and pass `live: false`: the engine paints a copy of them onto the paper while it moves and shows the real elements over it at rest.

**3. Script.**

```js
import { createPaper, supportsHtmlInCanvas } from "./paper/index.js";

const live = supportsHtmlInCanvas();
if (!live) slot.append(front, back);
stage.dataset.path = live ? "canvas" : "painted";

const paper = createPaper({
  canvas, front, back, live,
  surface: stage,                       // holds both sides wherever they are; fingers are listened for here
  frame: () => {                        // where the open sheet lies on the canvas, in CSS pixels
    const s = slot.getBoundingClientRect(), c = canvas.getBoundingClientRect();
    return { left: s.left - c.left, top: s.top - c.top, width: s.width, panel: s.height / 3 };
  },
  start: "ball",                        // or "open", or "sealed"
  calm: matchMedia("(prefers-reduced-motion: reduce)").matches,
  mayHandle: () => true,                // may it be folded by hand just now?
  onBall: () => paper.go("open"),       // the ball was pressed
  onHand: (what) => {},                 // "held", then "open", "half" or "sealed" when it comes to rest
  onFirstPaint: () => {},               // both sides have been drawn once
  onError: () => {},                    // WebGL failed while drawing; show the page some other way
});
if (!paper) { /* no WebGL2: show the two sides as plain HTML */ }
```

**4. CSS the engine relies on.** All of it is in the example, with comments.

- The canvas covers the stage and sits under everything else. Whatever is laid over it must not catch presses meant for the paper (`pointer-events: none` on the layer that holds the slot).
- The sheet's size comes from one custom property for a panel's height, rounded down to a whole pixel, so each crease falls between two rows of pixels. Type on the sheet is sized in `--u`, one unit of the 420-wide sheet.
- `touch-action: none` on the canvas and on the sides, or a finger scrolls the page when it should fold the paper.
- Painted path only: the sides are positioned over the slot and hidden. The canvas carries `data-rest="open"` or `"sealed"` when the paper lies still; that side is then made visible with its backgrounds and borders transparent, so the lit paper shows through and the words are the browser's own. While the engine paints a copy it sets `data-painting` on the surface, and the true colours must be back for that moment.
- The canvas is see-through and draws only the paper and its shadow. Put the room behind it in CSS, and tell the engine what a shadow looks like on that room: `paper.shade([r, g, b], depth)`, each from 0 to 1. Call it again whenever the room changes colour.

## The API

`createPaper(options)` returns a `Paper`, or `null` where there is no WebGL2.

| Member | What it does |
| --- | --- |
| `paper.go("open" \| "sealed")` | Opens or folds. Returns a promise that resolves once the paper lies still and can be used. Ask while it is at rest |
| `paper.state` | `"ball"`, `"opening"`, `"moving"`, `"open"`, `"half"` (one third folded) or `"sealed"` |
| `paper.shade(rgb, deep)` | The colour of a full shadow on the room behind the canvas, and how deep it goes |
| `paper.seek(t)` | Puts the paper down open (`t < 0.5`) or folded, with nothing in between |
| `paper.direct(ms, want)` | For recording: the paper as it is `ms` into a take, having been asked to be `want`. Stepped, not played, so a slow machine films the same thing as a fast one |
| `paper.resize()` | The slot has moved without the canvas changing size |
| `paper.destroy()` | Removes every listener and stops the clock |

`supportsHtmlInCanvas()` is Chrome's own test. Checking that the methods exist is not enough: some builds have them and draw nothing.

`paper/timing.js` exports the durations (`UNFURL_MS`, `PANEL_MS`, `FOLD_ALL_MS`, `SQUARE_MS`). Anything set to the paper, such as a sound or a caption, should be written to these and not measured.

For the paper without a page (your own textures, your own loop), use `createEngine(canvas, { seed, ball, calm, tune })` from `paper/engine.js`. It has `open()`, `fold()`, `ball()`, `flat(sealed)`, `press(x, y)`, `drag(x, y)`, `release()`, `place(cx, cy, scale)`, `step(dt)` and `draw()`, and `view.side(which, upload)` to give each side its texture. `paper/index.js` is the worked example of driving it.

## What may be on the sheet

Where the browser has HTML-in-Canvas, anything. Everywhere else the sheet is painted by `paper/paint.js`, which copies only this:

- flat background colours and borders
- discs and ellipses (a border radius of 50%)
- hard-edged bands in a top-to-bottom `linear-gradient`
- `opacity`
- text, letter by letter where the browser laid it out, including what is typed in an `input` or `textarea` and its placeholder

It does not copy images, shadows, soft gradients, rounded corners, transforms or pseudo-elements. If a dot or a rule matters, make it a real element. Keep both paths looking the same by staying inside this list, or extend the painter.

## The rules that made it paper

Most of these were found by getting them wrong first. Break one and the sheet turns into cloth, rubber or a hinge.

1. **Lengths are solved last, and twice.** Paper does not stretch. Every small step solves bending, then creases, then lengths, and lengths go twice so that nothing asked of the sheet earlier has stretched it (`substep` in `sim.js`). Solve lengths first and the sheet visibly gives.
2. **Sweep one way on even steps and the other on odd ones.** Otherwise one edge of the sheet is always solved first and the paper drifts.
3. **Soft to bend along the sheet, stiff across the fold.** A sheet curled one way is stiff the other way. While it is a sheet, it is 25 times stiffer against bending from side to side than from top to bottom (`across` is 0.04). This one number is most of why a fold stays a straight line across the page.
4. **A fold is led by its far edge.** Two hands hold the far edge of the panel and carry it over, the left a touch behind the right. Nothing turns the panel about its crease. The path has slack in the middle, so loose paper bows on the way, and less slack once the crease exists.
5. **The crease is pressed near the end.** For most of a fold there is no crease, only a bend. It is pressed in between 70% and 96% of the way over, and only then is the panel laid exactly. A crease that has been pressed once stays loose for good.
6. **The middle third is held flat**, as the other hand would hold it. Without that the whole sheet slides.
7. **Fixed small steps, whatever the screen does.** The simulation runs 480 steps a second. `step(dt)` keeps count of time owed and runs as many whole steps as fit, so it is the same speed at 60 and at 120 frames a second. A fixed amount of time per frame runs the paper twice as fast on a 120 Hz screen.
8. **Flat and sharp at rest.** When nothing is moving the sheet is put exactly where it belongs and the simulation stops. The camera straightens until it looks straight down, the sheet is moved onto whole device pixels, and the texture is drawn texel for pixel with no mipmaps. Text on resting paper is then as sharp as the browser draws it. Only at that moment can the sheet be typed on.
9. **The ball is the same sheet, crumpled by the same physics.** A hand that is a shrinking, slightly uneven sphere closes on it. It starts as a shallow dome so that its face ends up outside. Where the back shows on the ball it looks like a missing piece, so the ball that ships shows about a twentieth of its back to the camera. The result is not smooth in the dome's depth or the seed: look at a new ball before keeping it (`tools/ball.mjs`).
10. **The open sheet remembers being crumpled.** A second, geometric crumpling (the flat sheet folded across a handful of planes, `crumple` in `crumple.js`) gives a map of where creases run and how far each part stands off the table. The lamp reads it. A sheet that has been crumpled never lies quite flat again, and its shadow says so.
11. **One lamp.** Its shadow comes from a depth picture taken from the lamp, soft in proportion to how far the paper stands off the table. Where the paper's back is to the lamp some light comes through, coloured by what is printed on the other side.
12. **The canvas draws no table.** It is see-through and draws the paper and the paper's shadow. The page behind is the room, so the room is ordinary CSS. The shadow is tinted with the room's colour, never grey.
13. **A press that stays put belongs to the page.** A finger takes hold of the paper only after it has travelled nine pixels, and only up or down: sideways is someone selecting their words. Letting go over a button does not press it. Where the finger left the panel decides whether it goes over or back, so a quick flick counts.

## Changing it

- Feel: `gravity`, `drag`, `bend`, `twist`, `across` and `shear` on the sheet in `sim.js`, and `tune` on `createEngine`. Change one at a time and fold it by hand after each.
- Look: the `look` object in `engine.js` (`sheen`, `through`, `crease`, `shade`, `deep`) and the shaders in `draw.js`.
- Speed: `timing.js`.
- The ball: `node tools/ball.mjs` rewrites `paper/ball.js`. Give it a seed for a different ball.
- Two colours that are opposites, such as blue and yellow, pass through grey when cross-faded. If the room changes colour with the paper, move an edge between two layers, as the example does.

## Before you call it done

1. It works with HTML-in-Canvas and painted. In a browser that has both, the example takes `?path=painted`.
2. Text typed on the open sheet is still there after a fold and an unfold, on both paths.
3. It folds by its button and by hand: the bottom third up, then the top third down.
4. A button on the sheet is pressed where it is drawn. This is the first thing to break if the slot and the canvas disagree.
5. At rest, text on the sheet is as sharp as text beside it.
6. With reduced motion asked for, the paper is simply put where it is going.
7. With WebGL off, the page still shows both sides.
8. No errors in the console on any of these.

HTML-in-Canvas is new and its API may still change. This was built and tested against Chrome 158 in December 2026, and the painted path was run in Firefox 150 and WebKit 26.4. If the live path stops drawing, check `supportsHtmlInCanvas()` and the few calls at the top of `paper/index.js` first.
