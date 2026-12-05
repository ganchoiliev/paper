# paper

A sheet of paper for the web.

It starts as a crumpled ball. It opens, bends, keeps its creases and folds in three, by a button or by hand. Both sides of the sheet are a real web page, not a picture of one. Plain WebGL2: no three.js, no dependencies and no build step.

It is the engine behind [PLICO](https://plico.gosmartr.co.uk), a concept site by [GoSmartR](https://gosmartr.co.uk).

## Try it

```bash
git clone https://github.com/ganchoiliev/paper
cd paper
python3 -m http.server --directory example 8080
```

Then open http://localhost:8080. Press Open, or drag the bottom of the sheet up and the top down.

Add `?live=0` to see the sheet painted from the page, which is what a browser without HTML-in-Canvas gets. `?seed=7` crumples a different ball.

## What is here

`example/` is the engine as it was first built for PLICO, on its own page:

| File | What it does |
| --- | --- |
| `example/index.html` | The page. Both sides of the sheet are ordinary HTML and CSS |
| `example/paper/sim.js` | The sheet: a grid of particles that cannot stretch and resists bending |
| `example/paper/crumple.js` | The ball, crumpled by the same physics, and the creases it leaves behind |
| `example/paper/draw.js` | One lamp, its shadow, light through the paper, and the paper itself |
| `example/paper/engine.js` | Opening, folding, and folding by hand |
| `example/paper/paint.js` | Draws the page onto the sheet in browsers that cannot do it themselves |

## What lands here by 9 December 2026

- The version that runs PLICO today: typing on the sheet, the same paper in Safari and Firefox with the page's own words over it at rest, and a see-through canvas so the page behind is the table.
- `SKILL.md`: the engine packaged as a Claude skill, with the rules that made it look like paper and not like cloth.

## How it works, briefly

- The sheet is 31 by 43 particles held by constraints. Lengths are solved last, twice, or the paper visibly stretches.
- Bending is soft along the sheet and stiff across a fold. That one difference is most of why it reads as paper.
- A fold is led by its far edge, with slack, and the crease is pressed near the end. It is not a hinge.
- The ball is made by the same simulation, squeezed in a shrinking cage, and it leaves a map of creases the open sheet keeps.
- One lamp. Its shadow comes from a depth picture taken from the lamp. Some light comes through the paper, coloured by what is printed on the other side.
- At rest the sheet is exactly flat and the camera is straight above it, so every letter is as sharp as the browser would draw it, and the simulation stops.

## Browsers

Where the browser has HTML-in-Canvas, the live page is the texture. Everywhere else with WebGL2, the sheet is painted from the page.

## Licence

MIT. The example uses Host Grotesk, which is under the SIL Open Font License; its licence is in `example/fonts/`.

Built by Gancho Iliev at GoSmartR, with Claude Fable 5.2.
