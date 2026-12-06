// A sheet that was screwed up and thrown away.
//
// Paper cannot stretch, so a crumpled sheet is still the same flat sheet, only
// folded. That is how this makes one: it folds the flat sheet across a handful
// of planes, each fold a mirror image of everything on one side. Every fold is
// exact, so no length on the paper changes, and the same list of folds gives
// two things: where each particle is in the ball, and where the creases run
// across the page once it is flat again.
import { W, H, N, COLS, ROWS, at } from "./sim.js";
export function random(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
/** The folds, and the ball they make of the sheet. */
export function crumple(REST, { seed = 11, folds = 9, wild = 0.5 } = {}) {
    const rnd = random(seed), p = Float32Array.from(REST), planes = [];
    for (let k = 0; k < folds; k++) {
        let cx = 0, cy = 0, cz = 0;
        for (let i = 0; i < N * 3; i += 3) {
            cx += p[i];
            cy += p[i + 1];
            cz += p[i + 2];
        }
        cx /= N;
        cy /= N;
        cz /= N;
        // The direction the wad is longest in: fold across that.
        let xx = 0, xy = 0, xz = 0, yy = 0, yz = 0, zz = 0;
        for (let i = 0; i < N * 3; i += 3) {
            const x = p[i] - cx, y = p[i + 1] - cy, z = p[i + 2] - cz;
            xx += x * x;
            xy += x * y;
            xz += x * z;
            yy += y * y;
            yz += y * z;
            zz += z * z;
        }
        let ax = 0.6, ay = 0.7, az = 0.4;
        for (let it = 0; it < 12; it++) {
            const nx = xx * ax + xy * ay + xz * az, ny = xy * ax + yy * ay + yz * az, nz = xz * ax + yz * ay + zz * az, l = Math.hypot(nx, ny, nz) || 1;
            ax = nx / l;
            ay = ny / l;
            az = nz / l;
        }
        const spread = Math.sqrt((xx * ax * ax + yy * ay * ay + zz * az * az + 2 * (xy * ax * ay + xz * ax * az + yz * ay * az)) / N);
        let nx = ax + (rnd() * 2 - 1) * wild, ny = ay + (rnd() * 2 - 1) * wild, nz = az + (rnd() * 2 - 1) * wild * 1.3;
        const l = Math.hypot(nx, ny, nz);
        nx /= l;
        ny /= l;
        nz /= l;
        const off = nx * cx + ny * cy + nz * cz + (rnd() - 0.5) * spread * 0.5;
        // How much of this fold stays in the paper after it is smoothed out, and which way it stands.
        planes.push({
            n: [nx, ny, nz],
            off,
            keep: (rnd() < 0.5 ? -1 : 1) * (0.035 + rnd() * 0.05),
        });
        for (let i = 0; i < N * 3; i += 3) {
            const s = nx * p[i] + ny * p[i + 1] + nz * p[i + 2] - off;
            if (s < 0) {
                p[i] -= 2 * s * nx;
                p[i + 1] -= 2 * s * ny;
                p[i + 2] -= 2 * s * nz;
            }
        }
    }
    // Sit it on the table, over the middle.
    let cx = 0, cy = 0, low = Infinity;
    const size = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < N * 3; i += 3) {
        cx += p[i];
        cy += p[i + 1];
        low = Math.min(low, p[i + 2]);
        for (let a = 0; a < 3; a++) {
            size[a * 2] = Math.min(size[a * 2], p[i + a]);
            size[a * 2 + 1] = Math.max(size[a * 2 + 1], p[i + a]);
        }
    }
    cx /= N;
    cy /= N;
    for (let i = 0; i < N * 3; i += 3) {
        p[i] -= cx;
        p[i + 1] -= cy;
        p[i + 2] -= low;
    }
    return {
        pos: p,
        planes,
        size: [size[1] - size[0], size[3] - size[2], size[5] - size[4]],
    };
}
/**
 * What the folds leave behind in the flat sheet: for every point of the page,
 * which way the paper leans there (red and green) and how high it stands
 * (blue). The big folds make long straight creases; a second, finer layer of
 * small facets is the crinkle between them.
 */
export function creases(planes, { seed = 5, w = 420, h = 594, fine = 1 } = {}) {
    const gx = new Float32Array(w * h), gy = new Float32Array(w * h), hi = new Float32Array(w * h);
    for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
            let px = ((i + 0.5) / w - 0.5) * W, py = (0.5 - (j + 0.5) / h) * H, pz = 0;
            let ux = 1, uy = 0, uz = 0, vx = 0, vy = 1, vz = 0, sx = 0, sy = 0, sh = 0;
            for (const { n, off, keep } of planes) {
                const s = n[0] * px + n[1] * py + n[2] * pz - off, du = n[0] * ux + n[1] * uy + n[2] * uz, dv = n[0] * vx + n[1] * vy + n[2] * vz, sign = s < 0 ? -1 : 1;
                sx += keep * sign * du;
                sy += keep * sign * dv;
                sh += keep * Math.min(Math.abs(s), 60);
                if (s < 0) {
                    px -= 2 * s * n[0];
                    py -= 2 * s * n[1];
                    pz -= 2 * s * n[2];
                    ux -= 2 * du * n[0];
                    uy -= 2 * du * n[1];
                    uz -= 2 * du * n[2];
                    vx -= 2 * dv * n[0];
                    vy -= 2 * dv * n[1];
                    vz -= 2 * dv * n[2];
                }
            }
            const k = j * w + i;
            gx[k] = sx;
            gy[k] = sy;
            hi[k] = sh;
        }
    // The crinkle: a loose net of points, each a little up or down, the paper flat between them.
    const rnd = random(seed), GX = 7, GY = 10, px = [], py = [], pz = [];
    for (let b = 0; b <= GY; b++)
        for (let a = 0; a <= GX; a++) {
            const edgeX = a === 0 || a === GX, edgeY = b === 0 || b === GY;
            px.push(((a + (edgeX ? 0 : (rnd() - 0.5) * 0.8)) / GX) * w);
            py.push(((b + (edgeY ? 0 : (rnd() - 0.5) * 0.8)) / GY) * h);
            pz.push((rnd() - 0.5) * 7 * fine);
        }
    const tri = (a, b, c) => {
        const x1 = px[b] - px[a], y1 = py[b] - py[a], z1 = pz[b] - pz[a], x2 = px[c] - px[a], y2 = py[c] - py[a], z2 = pz[c] - pz[a], det = x1 * y2 - x2 * y1;
        if (Math.abs(det) < 1e-6)
            return;
        // Slope of the facet, in sheet units with y up the page.
        const sx = (z1 * y2 - z2 * y1) / det / (W / w), sy = -(x1 * z2 - x2 * z1) / det / (H / h);
        const x0 = Math.max(0, Math.floor(Math.min(px[a], px[b], px[c]))), xe = Math.min(w - 1, Math.ceil(Math.max(px[a], px[b], px[c])));
        const y0 = Math.max(0, Math.floor(Math.min(py[a], py[b], py[c]))), ye = Math.min(h - 1, Math.ceil(Math.max(py[a], py[b], py[c])));
        for (let j = y0; j <= ye; j++)
            for (let i = x0; i <= xe; i++) {
                const qx = i + 0.5 - px[a], qy = j + 0.5 - py[a], s = (qx * y2 - x2 * qy) / det, t = (x1 * qy - qx * y1) / det;
                if (s < 0 || t < 0 || s + t > 1)
                    continue;
                const k = j * w + i;
                gx[k] += sx;
                gy[k] += sy;
                hi[k] += pz[a] + s * z1 + t * z2;
            }
    };
    for (let b = 0; b < GY; b++)
        for (let a = 0; a < GX; a++) {
            const i = b * (GX + 1) + a, j = i + 1, m = i + GX + 1, o = m + 1;
            if (rnd() < 0.5) {
                tri(i, m, j);
                tri(j, m, o);
            }
            else {
                tri(i, m, o);
                tri(i, o, j);
            }
        }
    let top = 1e-6;
    for (let k = 0; k < hi.length; k++)
        top = Math.max(top, Math.abs(hi[k]));
    const data = new Uint8Array(w * h * 4);
    for (let k = 0; k < w * h; k++) {
        data[k * 4] = Math.max(0, Math.min(255, 127.5 + gx[k] * 255));
        data[k * 4 + 1] = Math.max(0, Math.min(255, 127.5 + gy[k] * 255));
        data[k * 4 + 2] = 127.5 + (hi[k] / top) * 127.5;
        data[k * 4 + 3] = 255;
    }
    // How far each particle of the resting sheet stands off the table: edges and corners more than the middle.
    const lift = new Float32Array(N);
    for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
            const i = Math.min(w - 1, Math.round((c / (COLS - 1)) * (w - 1))), j = Math.min(h - 1, Math.round((r / (ROWS - 1)) * (h - 1)));
            const ex = Math.abs(c / (COLS - 1) - 0.5) * 2, ey = Math.abs(r / (ROWS - 1) - 0.5) * 2, edge = Math.max(ex, ey) ** 3;
            lift[at(c, r)] = 0.6 + ((hi[j * w + i] / top) * 0.5 + 0.5) * (1.2 + 7 * edge);
        }
    return { data, w, h, lift };
}
/**
 * The ball. Nothing clever: a hand closes round the sheet and the sheet does
 * what paper does. The hand is a sphere that shrinks; the paper cannot stretch
 * and does not want to bend, so it buckles into facets and ridges on the way
 * in. What comes back is where every particle ended up, resting on the table.
 */
export function screwUp(sheet, { seed = 11, size = 80, frames = 80, soft = 1.5e-3, dome = 0.0015 } = {}) {
    const { P, Q, REST, GW } = sheet, rnd = random(seed + 101), rough = new Float32Array(N);
    const keep = {
        gravity: sheet.gravity,
        drag: sheet.drag,
        bend: sheet.bend,
        hold: sheet.holdMiddle,
        table: sheet.table,
    };
    // It starts as a dome with a few dents, so that it has somewhere to give and its face ends up outside. How deep the
    // dome is decides how much of the back still shows, and not smoothly: this depth leaves about a twentieth of what the
    // camera sees (tests/unit/paper.test.ts measures it). The back is the colour of the room, so where it shows, the
    // ball looks as if a piece were missing.
    for (let n = 0, i = 0; n < N; n++, i += 3) {
        P[i] = REST[i];
        P[i + 1] = REST[i + 1];
        P[i + 2] = -dome * (REST[i] * REST[i] + REST[i + 1] * REST[i + 1]) + (rnd() - 0.5) * 6;
    }
    // The hand is not a perfect sphere: it presses harder in some places than others, in broad patches.
    const GXN = 6, GYN = 8, knots = Array.from({ length: (GXN + 1) * (GYN + 1) }, () => rnd());
    for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
            const fx = (c / (COLS - 1)) * GXN, fy = (r / (ROWS - 1)) * GYN, ix = Math.min(GXN - 1, Math.floor(fx)), iy = Math.min(GYN - 1, Math.floor(fy)), tx = fx - ix, ty = fy - iy, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
            const k = (a, b) => knots[b * (GXN + 1) + a];
            rough[at(c, r)] =
                0.8 + 0.2 * ((k(ix, iy) * (1 - sx) + k(ix + 1, iy) * sx) * (1 - sy) + (k(ix, iy + 1) * (1 - sx) + k(ix + 1, iy + 1) * sx) * sy) + 0.03 * rnd();
        }
    Q.set(P);
    GW.fill(0);
    Object.assign(sheet, {
        gravity: 0,
        drag: 0.9,
        bend: soft,
        holdMiddle: false,
        table: false,
        hands: [],
    });
    const cage = (sheet.cage = {
        x: (rnd() - 0.5) * 30,
        y: (rnd() - 0.5) * 40,
        z: -size * 1.1,
        r: 400,
        rough,
    });
    for (let f = 0; f < frames; f++) {
        const t = (f + 1) / frames;
        cage.r = 400 + (size - 400) * (1 - (1 - t) ** 2.2);
        sheet.step();
    }
    for (let f = 0; f < 24; f++)
        sheet.step();
    // The hand lets go. Held, the paper was pressed a little short against the fingers; released, it takes its own lengths back.
    sheet.cage = null;
    sheet.drag = 0.6;
    for (let f = 0; f < 10; f++)
        sheet.step();
    Object.assign(sheet, {
        gravity: keep.gravity,
        drag: keep.drag,
        bend: keep.bend,
        holdMiddle: keep.hold,
        table: keep.table,
    });
    let cx = 0, cy = 0, low = Infinity;
    const box = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < N * 3; i += 3) {
        cx += P[i];
        cy += P[i + 1];
        low = Math.min(low, P[i + 2]);
        for (let a = 0; a < 3; a++) {
            box[a * 2] = Math.min(box[a * 2], P[i + a]);
            box[a * 2 + 1] = Math.max(box[a * 2 + 1], P[i + a]);
        }
    }
    cx /= N;
    cy /= N;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N * 3; i += 3) {
        pos[i] = P[i] - cx;
        pos[i + 1] = P[i + 1] - cy;
        pos[i + 2] = P[i + 2] - low;
    }
    return { pos, size: [box[1] - box[0], box[3] - box[2], box[5] - box[4]] };
}
