import { type Sheet } from "./sim.ts";
/** One mirror fold: the plane it folds across, and how much of it stays in the paper afterwards, signed by which way it stands. */
export interface Fold {
    n: [number, number, number];
    off: number;
    keep: number;
}
/** What the folds leave in the flat sheet: a small picture of which way the paper leans, and how far each particle stands off the table. */
export interface Marks {
    data: Uint8Array;
    w: number;
    h: number;
    lift: Float32Array;
}
export declare function random(seed: number): () => number;
/** The folds, and the ball they make of the sheet. */
export declare function crumple(REST: Float32Array, { seed, folds, wild }?: {
    seed?: number | undefined;
    folds?: number | undefined;
    wild?: number | undefined;
}): {
    pos: Float32Array<ArrayBuffer>;
    planes: Fold[];
    size: number[];
};
/**
 * What the folds leave behind in the flat sheet: for every point of the page,
 * which way the paper leans there (red and green) and how high it stands
 * (blue). The big folds make long straight creases; a second, finer layer of
 * small facets is the crinkle between them.
 */
export declare function creases(planes: Fold[], { seed, w, h, fine }?: {
    seed?: number | undefined;
    w?: number | undefined;
    h?: number | undefined;
    fine?: number | undefined;
}): Marks;
/**
 * The ball. Nothing clever: a hand closes round the sheet and the sheet does
 * what paper does. The hand is a sphere that shrinks; the paper cannot stretch
 * and does not want to bend, so it buckles into facets and ridges on the way
 * in. What comes back is where every particle ended up, resting on the table.
 */
export declare function screwUp(sheet: Sheet, { seed, size, frames, soft, dome }?: {
    seed?: number | undefined;
    size?: number | undefined;
    frames?: number | undefined;
    soft?: number | undefined;
    dome?: number | undefined;
}): {
    pos: Float32Array<ArrayBuffer>;
    size: number[];
};
