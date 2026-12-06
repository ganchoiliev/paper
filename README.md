# paper

A sheet of paper for the web.

It starts as a crumpled ball. It opens, bends, keeps its creases and folds in three, by a button or by hand. Both sides of the sheet are a real web page, not a picture of one: you can type on it. Plain WebGL2, with no three.js, no dependencies and no build step.

It is the engine behind [PLICO](https://plico.gosmartr.co.uk), a concept site by [GoSmartR](https://gosmartr.co.uk).

## Try it

```bash
git clone https://github.com/ganchoiliev/paper
cd paper
python3 -m http.server 8080
```

Then open http://localhost:8080/example/. Press the ball, type on the sheet, press Fold, or drag the bottom of the sheet up and the top down.

Add `?path=painted` to see the sheet painted from the page, which is what a browser without HTML-in-Canvas gets. Add `?wait` to leave the ball alone until it is pressed.

## Use it

Copy the `paper/` folder into your project and start from `example/index.html`, which is one file.

```js
import { createPaper, supportsHtmlInCanvas } from "./paper/index.js";

const paper = createPaper({ canvas, front, back, live: supportsHtmlInCanvas(), surface, frame, start: "ball", /* … */ });
await paper.go("open");    // the ball opens into a sheet
await paper.go("sealed");  // the sheet folds in three
```

`front` and `back` are ordinary elements. Everything `createPaper` needs, and the CSS it relies on, is set out in [SKILL.md](SKILL.md).

## Use it as a skill

`SKILL.md` is written for a coding agent: when to use the engine, how to put it on a page, its API, and the rules that made it look like paper and not like cloth. For Claude Code, clone this repository into `.claude/skills/paper` in your project. For anything else, point the agent at the file.

## What is here

| Path | What it does |
| --- | --- |
| `SKILL.md` | The engine as a skill, and the thirteen rules behind it |
| `example/index.html` | A whole working page: a blue room, a yellow sheet, and the room turns when the sheet is folded |
| `paper/index.js` | `createPaper`: the engine joined to a page, with HTML-in-Canvas or without |
| `paper/engine.js` | Opening, folding, and folding by hand |
| `paper/sim.js` | The sheet: a grid of particles that cannot stretch and resists bending |
| `paper/crumple.js` | The ball, crumpled by the same physics, and the creases the open sheet keeps |
| `paper/draw.js` | One lamp, its shadow, light through the paper, and the paper itself |
| `paper/paint.js` | Paints the page onto the sheet in browsers that cannot draw it there themselves |
| `paper/ball.js`, `tools/ball.mjs` | The ball, worked out ahead of time, and the script that does it |
| `paper/*.d.ts` | Types, for TypeScript projects |

## How it works, briefly

- The sheet is 31 by 43 particles held by constraints. Lengths are solved last, twice, or the paper visibly stretches.
- Bending is soft along the sheet and stiff across a fold. That one difference is most of why it reads as paper.
- A fold is led by its far edge, with slack, and the crease is pressed near the end. It is not a hinge.
- The simulation runs in fixed small steps, so it is the same speed at 60 and at 120 frames a second.
- The ball is the same sheet, closed in a shrinking hand. It is worked out once and shipped as numbers.
- One lamp. Its shadow comes from a depth picture taken from the lamp. Some light comes through the paper, coloured by what is printed on the other side.
- The canvas is see-through and draws only the paper and its shadow, so the room behind it is ordinary CSS.
- At rest the sheet is exactly flat and the camera is straight above it, so every letter is as sharp as the browser would draw it, and the simulation stops.

## Browsers

Where the browser has HTML-in-Canvas, the live page is the texture. That is Chrome 157 and later at the time of writing. Every other browser with WebGL2 gets the same paper painted from the page, with the page's own words over it at rest. With no WebGL2 the example shows the two sides as a plain page.

The example was run on all three in Chrome 158, and its painted path in Firefox 150 and in WebKit 26.4 (Playwright's builds, on Linux, with software rendering). Safari itself and real phones have not been tested yet.

## Licence

MIT. The example uses Host Grotesk, which is under the SIL Open Font License; its licence is in `example/fonts/`.

Built by Gancho Iliev at GoSmartR, with Claude Fable 5.2.
