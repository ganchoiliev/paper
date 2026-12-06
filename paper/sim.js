// The sheet: a grid of particles that cannot stretch and does not like to bend.
// Nothing here draws and nothing here knows about folding a letter; it only
// keeps paper being paper. What moves it (hands, a guide, the table) is set by
// whoever calls step().
//
// Units are the sheet's own: 420 by 594, three panels of 198, origin at the
// centre, x to the right, y up the page, z toward the reader.
export const W = 420, H = 594, PH = 198;
export const COLS = 31, ROWS = 43, N = COLS * ROWS;
export const TOP = 14, BOTTOM = 28; // the rows the two creases run along
export const DX = W / (COLS - 1), DY = H / (ROWS - 1);
export const LAYER = 0.9; // how far apart two thicknesses of paper lie
export const SUB = 8, DT = 1 / 60 / SUB;
export const at = (c, r) => r * COLS + c;
export const CREASE_Y = { top: PH / 2, bottom: -PH / 2 };
const mixLog = (a, b, t) => Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * t);
export function createSheet() {
    const P = new Float32Array(N * 3), Q = new Float32Array(N * 3), REST = new Float32Array(N * 3);
    const G = new Float32Array(N * 3); // where each particle is being led
    const GW = new Float32Array(N); // how firmly, each small step: 0 not at all, 1 it is put there
    const IM = new Float32Array(N); // 1 free, 0 held
    for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
            const i = at(c, r) * 3;
            REST[i] = -W / 2 + c * DX;
            REST[i + 1] = H / 2 - r * DY;
        }
    P.set(REST);
    Q.set(REST);
    G.set(REST);
    // Lengths that may not change: along the grid exactly, across it very nearly.
    const sI = [], sJ = [], sR = [], sShear = [];
    const link = (a, b, shear) => {
        sI.push(a);
        sJ.push(b);
        sR.push(Math.hypot(REST[a * 3] - REST[b * 3], REST[a * 3 + 1] - REST[b * 3 + 1]));
        sShear.push(shear);
    };
    // Three in a line want to stay in a line. kind: 0 along a row, 1 across the grid, 2 over the top crease, 3 over the bottom one, 4 down a column.
    const bA = [], bB = [], bC = [], bK = [];
    const line = (a, b, c, kind) => {
        bA.push(a);
        bB.push(b);
        bC.push(c);
        bK.push(kind);
    };
    // A fold that has been pressed: the rows either side of a crease held a set distance apart.
    const kI = [], kJ = [], kTop = [];
    for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
            if (c + 1 < COLS)
                link(at(c, r), at(c + 1, r), 0);
            if (r + 1 < ROWS)
                link(at(c, r), at(c, r + 1), 0);
            if (c + 1 < COLS && r + 1 < ROWS) {
                link(at(c, r), at(c + 1, r + 1), 1);
                link(at(c + 1, r), at(c, r + 1), 1);
            }
            if (c > 0 && c + 1 < COLS)
                line(at(c - 1, r), at(c, r), at(c + 1, r), 0);
            if (r > 0 && r + 1 < ROWS)
                line(at(c, r - 1), at(c, r), at(c, r + 1), r === TOP ? 2 : r === BOTTOM ? 3 : 4);
            if (c > 0 && c + 1 < COLS && r > 0 && r + 1 < ROWS && r !== TOP && r !== BOTTOM) {
                line(at(c - 1, r - 1), at(c, r), at(c + 1, r + 1), 1);
                line(at(c + 1, r - 1), at(c, r), at(c - 1, r + 1), 1);
            }
            if (r === TOP || r === BOTTOM) {
                kI.push(at(c, r - 1));
                kJ.push(at(c, r + 1));
                kTop.push(r === TOP ? 1 : 0);
            }
        }
    const SI = new Uint16Array(sI), SJ = new Uint16Array(sJ), SR = new Float32Array(sR), SS = new Uint8Array(sShear);
    const BA = new Uint16Array(bA), BB = new Uint16Array(bB), BC = new Uint16Array(bC), BK = new Uint8Array(bK);
    const sheet = {
        P,
        Q,
        REST,
        G,
        GW,
        links: SI.length + BA.length + kI.length,
        gravity: 5200,
        drag: 0.986,
        bend: 2e-4, // how easily it bends; smaller is stiffer
        twist: 3, // how much easier it is to twist than to bend
        across: 1, // how easily it bends from side to side, against top to bottom. A sheet curled one way is stiff the other: well under 1 while it is being folded.
        shear: 3e-7,
        holdMiddle: true, // the middle third held flat on the table, as the other hand would
        /** formed: 0 never folded here, 1 a real crease. set: how firmly the angle is being pressed in. angle: 0 flat, PI shut. */
        crease: {
            top: { formed: 0, set: 0, angle: 0 },
            bottom: { formed: 0, set: 0, angle: 0 },
        },
        /** The height a panel rests at when it lies over the middle of the letter. */
        rests: { top: 0, bottom: 0 },
        /** Hands: each { w: Map(particle index * 3 -> pull), to: Map(particle index * 3 -> [x, y, z]) }. */
        hands: [],
        table: true, // there is a table under it
        cage: null, // a closing hand: { x, y, z, r, rough: Float32Array } keeps every particle within r of a point
        step,
        wake() {
            Q.set(P);
        },
    };
    let tick = 0;
    function substep() {
        const g = sheet.gravity * DT * DT, drag = sheet.drag, a2 = 1 / (DT * DT);
        // Who is held this step.
        for (let i = 0; i < N; i++)
            IM[i] = GW[i] >= 1 ? 0 : 1;
        if (sheet.holdMiddle)
            for (let r = TOP + 1; r < BOTTOM; r++)
                for (let c = 0; c < COLS; c++) {
                    const n = at(c, r), i = n * 3;
                    IM[n] = 0;
                    P[i] = REST[i];
                    P[i + 1] = REST[i + 1];
                    P[i + 2] = 0;
                }
        for (let n = 0, i = 0; n < N; n++, i += 3) {
            if (IM[n] === 0) {
                if (GW[n] >= 1) {
                    P[i] = G[i];
                    P[i + 1] = G[i + 1];
                    P[i + 2] = G[i + 2];
                }
                Q[i] = P[i];
                Q[i + 1] = P[i + 1];
                Q[i + 2] = P[i + 2];
                continue;
            }
            const vx = (P[i] - Q[i]) * drag, vy = (P[i + 1] - Q[i + 1]) * drag, vz = (P[i + 2] - Q[i + 2]) * drag;
            Q[i] = P[i];
            Q[i + 1] = P[i + 1];
            Q[i + 2] = P[i + 2];
            P[i] += vx;
            P[i + 1] += vy;
            P[i + 2] += vz - g;
            const w = GW[n];
            if (w > 0) {
                P[i] += (G[i] - P[i]) * w;
                P[i + 1] += (G[i + 1] - P[i + 1]) * w;
                P[i + 2] += (G[i + 2] - P[i + 2]) * w;
            }
        }
        for (const hand of sheet.hands)
            for (const [i, w] of hand.w) {
                if (IM[i / 3] === 0)
                    continue;
                const to = hand.to.get(i);
                P[i] += (to[0] - P[i]) * w;
                P[i + 1] += (to[1] - P[i + 1]) * w;
                P[i + 2] += (to[2] - P[i + 2]) * w;
            }
        // Sweep one way on even steps and the other on odd ones, so no edge of the sheet is favoured.
        const fwd = (tick++ & 1) === 0;
        const bend = sheet.bend * a2, free = 0.05 * a2;
        const soft = [bend * sheet.across, bend * sheet.twist, mixLog(bend, free, sheet.crease.top.formed), mixLog(bend, free, sheet.crease.bottom.formed), bend];
        for (let n = 0, m = BA.length; n < m; n++) {
            const k = fwd ? n : m - 1 - n, a = BA[k], b = BB[k], c = BC[k], wa = IM[a], wb = IM[b], wc = IM[c], ws = wa + 4 * wb + wc;
            if (ws === 0)
                continue;
            const i = a * 3, j = b * 3, h = c * 3, s = -1 / (ws + soft[BK[k]]);
            const cx = (P[i] - 2 * P[j] + P[h]) * s, cy = (P[i + 1] - 2 * P[j + 1] + P[h + 1]) * s, cz = (P[i + 2] - 2 * P[j + 2] + P[h + 2]) * s;
            P[i] += cx * wa;
            P[i + 1] += cy * wa;
            P[i + 2] += cz * wa;
            P[j] -= 2 * cx * wb;
            P[j + 1] -= 2 * cy * wb;
            P[j + 2] -= 2 * cz * wb;
            P[h] += cx * wc;
            P[h + 1] += cy * wc;
            P[h + 2] += cz * wc;
        }
        for (let k = 0; k < kI.length; k++) {
            const crease = kTop[k] ? sheet.crease.top : sheet.crease.bottom;
            if (crease.set < 0.01)
                continue;
            const a = kI[k], b = kJ[k], wa = IM[a], wb = IM[b], ws = wa + wb;
            if (ws === 0)
                continue;
            const rest = Math.max(LAYER, 2 * DY * Math.cos(crease.angle / 2));
            const i = a * 3, j = b * 3, dx = P[i] - P[j], dy = P[i + 1] - P[j + 1], dz = P[i + 2] - P[j + 2], len = Math.hypot(dx, dy, dz) || 1e-6;
            const l = -(len - rest) / (ws + mixLog(3e-3, 1e-8, crease.set) * a2) / len;
            P[i] += dx * l * wa;
            P[i + 1] += dy * l * wa;
            P[i + 2] += dz * l * wa;
            P[j] -= dx * l * wb;
            P[j + 1] -= dy * l * wb;
            P[j + 2] -= dz * l * wb;
        }
        // Lengths last, twice, so that whatever else has been asked of the paper it has not been stretched or squeezed.
        const shear = sheet.shear * a2;
        for (let pass = 0; pass < 2; pass++)
            for (let n = 0, m = SI.length; n < m; n++) {
                const k = (pass === 0) === fwd ? n : m - 1 - n, a = SI[k], b = SJ[k], wa = IM[a], wb = IM[b], ws = wa + wb;
                if (ws === 0)
                    continue;
                const i = a * 3, j = b * 3, dx = P[i] - P[j], dy = P[i + 1] - P[j + 1], dz = P[i + 2] - P[j + 2], len = Math.hypot(dx, dy, dz) || 1e-6;
                const l = -(len - SR[k]) / (ws + (SS[k] ? shear : 0)) / len;
                P[i] += dx * l * wa;
                P[i + 1] += dy * l * wa;
                P[i + 2] += dz * l * wa;
                P[j] -= dx * l * wb;
                P[j + 1] -= dy * l * wb;
                P[j + 2] -= dz * l * wb;
            }
        const cage = sheet.cage;
        if (cage)
            for (let n = 0, i = 0; n < N; n++, i += 3) {
                const dx = P[i] - cage.x, dy = P[i + 1] - cage.y, dz = P[i + 2] - cage.z, d = Math.hypot(dx, dy, dz), r = cage.r * cage.rough[n];
                if (d > r) {
                    const k = r / d;
                    P[i] = cage.x + dx * k;
                    P[i + 1] = cage.y + dy * k;
                    P[i + 2] = cage.z + dz * k;
                }
            }
        // The table, and the layers of a folded letter lying on each other.
        if (sheet.table)
            for (let r = 0; r < ROWS; r++)
                for (let c = 0; c < COLS; c++) {
                    const n = at(c, r);
                    if (IM[n] === 0)
                        continue;
                    const i = n * 3;
                    const floor = r > BOTTOM && P[i + 1] > CREASE_Y.bottom ? sheet.rests.bottom : r < TOP && P[i + 1] < CREASE_Y.top ? sheet.rests.top : 0;
                    if (P[i + 2] < floor) {
                        P[i + 2] = floor;
                        Q[i] += (P[i] - Q[i]) * 0.4;
                        Q[i + 1] += (P[i + 1] - Q[i + 1]) * 0.4;
                        if (Q[i + 2] < floor)
                            Q[i + 2] = floor;
                    }
                }
    }
    /** `n` small steps, eight to a sixtieth of a second. `lead` is called before each so hands and guides move smoothly. */
    function step(lead, n = SUB) {
        for (let s = 0; s < n; s++) {
            if (lead)
                lead(DT);
            substep();
        }
    }
    return sheet;
}
/** Where a point of an outer panel is when the panel is a flat flap turned by `angle` about its crease, lying at height `z0` when shut. */
export function flap(REST, i, top, angle, z0, out) {
    const y0 = top ? CREASE_Y.top : CREASE_Y.bottom, d = REST[i + 1] - y0;
    out[0] = REST[i];
    out[1] = y0 + d * Math.cos(angle);
    out[2] = Math.abs(d) * Math.sin(angle) + z0 * (angle / Math.PI);
    return out;
}
