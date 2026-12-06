import type { Marks } from "./crumple.ts";
type Vec = number[];
/** How the paper should look this frame. */
export interface Look {
    /** 1: every facet flat and every crease sharp, as in the ball. 0: bends are smooth. */
    facet: number;
    /** 1: bends are curves. 0: straight between particles. */
    round: number;
    zoom: number;
    sheen: number;
    crease: number;
    through: number;
    /** The colour a full shadow has on the room behind the canvas, and how deep the shadow goes: 0 none, 1 that colour entirely. */
    shade: [number, number, number];
    deep: number;
    /** How far the lamp sees the resting sheet standing off the table, 0 to 1. */
    lift: number;
    /** How far the camera leans back, in radians. 0 looks straight down. */
    tilt: number;
    /** How firmly the top and bottom letter folds have been pressed. */
    folds: [number, number];
}
export interface Aim {
    cx: number;
    cy: number;
    scale: number;
    tilt: number;
}
export type View = NonNullable<ReturnType<typeof createView>>;
export declare const EYE = 1400;
export declare const LIGHT: Vec;
export declare function createView(canvas: HTMLCanvasElement, crease: Marks): {
    /** Mipmaps and angled filtering while the paper moves; at rest, the plain texel-for-pixel picture. */
    sharp(on: boolean): void;
    gl: WebGL2RenderingContext;
    canvas: HTMLCanvasElement;
    /** The size of the canvas on the page, in CSS pixels. Its size in device pixels is set by whoever owns it. */
    size(w: number, h: number): void;
    /** The camera: the sheet's centre at (cx, cy) on the page, `scale` page pixels to a sheet unit, leaning back by `tilt`. */
    aim({ cx, cy, scale, tilt }: Aim): void;
    /** The line under a point of the page, in the sheet's units: where it starts and which way it goes. */
    ray(px: number, py: number): {
        o: number[];
        d: Vec;
    };
    /** A side's picture: 0 the front, 1 the back. `upload` is given the bound texture and returns its size. */
    side(which: 0 | 1, upload: (gl: WebGL2RenderingContext, size: number[]) => void): void;
    draw(P: Float32Array, look: Look): void;
} | null;
export {};
