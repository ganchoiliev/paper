export declare const W = 420, H = 594, PH = 198;
export declare const COLS = 31, ROWS = 43, N: number;
export declare const TOP = 14, BOTTOM = 28;
export declare const DX: number, DY: number;
export declare const LAYER = 0.9;
export declare const SUB = 8, DT: number;
export declare const at: (c: number, r: number) => number;
export declare const CREASE_Y: {
    top: number;
    bottom: number;
};
/** One fold line. formed: 0 never folded here, 1 a real crease. set: how firmly the angle is being pressed in. angle: 0 flat, PI shut. */
export interface Crease {
    formed: number;
    set: number;
    angle: number;
}
/** A hand on the paper: how hard it pulls each particle it holds, and where to. Both are keyed by the particle's index times three. */
export interface Hand {
    w: Map<number, number>;
    to: Map<number, Float32Array>;
}
/** A closing hand: keeps every particle within r of a point, a little unevenly. */
export interface Cage {
    x: number;
    y: number;
    z: number;
    r: number;
    rough: Float32Array;
}
export interface Sheet {
    /** Where every particle is, where it was a small step ago, and where it lies in the flat sheet. Three numbers each. */
    P: Float32Array;
    Q: Float32Array;
    REST: Float32Array;
    /** Where each particle is being led, and how firmly each small step: 0 not at all, 1 it is put there. */
    G: Float32Array;
    GW: Float32Array;
    links: number;
    gravity: number;
    drag: number;
    bend: number;
    twist: number;
    across: number;
    shear: number;
    holdMiddle: boolean;
    crease: {
        top: Crease;
        bottom: Crease;
    };
    rests: {
        top: number;
        bottom: number;
    };
    hands: Hand[];
    table: boolean;
    cage: Cage | null;
    step(lead?: (dt: number) => void, n?: number): void;
    wake(): void;
}
export declare function createSheet(): Sheet;
/** Where a point of an outer panel is when the panel is a flat flap turned by `angle` about its crease, lying at height `z0` when shut. */
export declare function flap(REST: Float32Array, i: number, top: boolean, angle: number, z0: number, out: number[] | Float32Array): Float32Array<ArrayBufferLike> | number[];
