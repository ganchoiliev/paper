// Crumples the sheet once and writes down where every particle ended up, so
// a page does not have to do it while a visitor waits.
//
//   node tools/ball.mjs          the ball the engine ships with (seed 11)
//   node tools/ball.mjs 7        a different ball
//
// It rewrites paper/ball.js. Run it again only if you change how the sheet is
// crumpled (paper/crumple.js) or want another ball. Look at the result before
// keeping it: how much of the sheet's back shows is not smooth in the seed.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createSheet, N } from "../paper/sim.js";
import { screwUp } from "../paper/crumple.js";

const seed = Number(process.argv[2] ?? 11);
const SCALE = 100; // a hundredth of a sheet unit is far finer than a pixel
const { pos, size } = screwUp(createSheet(), { seed });
const whole = new Int16Array(N * 3);
for (let i = 0; i < whole.length; i++) whole[i] = Math.round(pos[i] * SCALE);
const text = Buffer.from(whole.buffer).toString("base64");
const out = fileURLToPath(new URL("../paper/ball.js", import.meta.url));
writeFileSync(
  out,
  `// Written by \`node tools/ball.mjs\`. Not edited by hand.
//
// Where each of the sheet's ${N} particles sits in the crumpled ball, in hundredths
// of a sheet unit, three whole numbers apiece. The ball is ${size.map((x) => Math.round(x)).join(" by ")} units.
const PACKED = "${text}";
/** The ball, as the engine wants it: x, y and z for every particle, in sheet units. */
export function ball() {
    const bytes = Uint8Array.from(atob(PACKED), (c) => c.charCodeAt(0)), view = new DataView(bytes.buffer), out = new Float32Array(bytes.length / 2);
    for (let i = 0; i < out.length; i++)
        out[i] = view.getInt16(i * 2, true) / ${SCALE};
    return out;
}
`,
);
console.log(`ball: seed ${seed}, ${N} particles, ${size.map((x) => Math.round(x)).join(" x ")}, ${(text.length / 1024).toFixed(1)} KB as text`);
