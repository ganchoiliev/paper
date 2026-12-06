import { type Look } from "./draw.ts";
/** How far the camera leans back while the paper moves, how long the ball takes to open, and how long one panel takes to fold, in seconds. */
export declare const TILT = 0.5;
/** Where the paper is, said plainly. half: the bottom third is folded and the top is not. */
export type PaperState = "ball" | "opening" | "moving" | "open" | "half" | "sealed";
export interface EngineOptions {
    seed?: number;
    /** Where every particle sits in the crumpled ball. Left out, the ball is crumpled here and now, which takes a moment. */
    ball?: Float32Array;
    /** Less motion was asked for: no leaning camera, and the paper is simply put where it is going. */
    calm?: boolean;
    tune?: {
        bend?: number;
        across?: number;
        folds?: number;
        wild?: number;
        soft?: number;
    };
}
export declare function createEngine(canvas: HTMLCanvasElement, { seed, ball, calm, tune }?: EngineOptions): {
    view: {
        sharp(on: boolean): void;
        gl: WebGL2RenderingContext;
        canvas: HTMLCanvasElement;
        size(w: number, h: number): void;
        aim({ cx, cy, scale, tilt }: import("./draw.ts").Aim): void;
        ray(px: number, py: number): {
            o: number[];
            d: number[];
        };
        side(which: 0 | 1, upload: (gl: WebGL2RenderingContext, size: number[]) => void): void;
        draw(P: Float32Array, look: Look): void;
    };
    sheet: import("./sim.ts").Sheet;
    S: {
        bottom: number;
        top: number;
    };
    look: Look;
    readonly state: PaperState;
    readonly busy: boolean;
    /** At rest, and the camera looking straight down again: the sheet is exactly where the page thinks it is. */
    readonly settled: boolean;
    /** Back to the ball it started as. */
    ball(): void;
    /** A flat sheet with no opening, or with `sealed` a letter that is already folded. */
    flat(sealed?: boolean): void;
    /** Open it: the ball uncrumples, a folded letter is unfolded. */
    open(): void;
    /** Fold it in three: the bottom third up, then the top third down. */
    fold(): void;
    /** A finger goes down at a point of the canvas. True if it took hold of a panel. */
    press(px: number, py: number): boolean;
    drag(px: number, py: number): void;
    /** The finger lets go. The panel finishes whichever way it was left: over, or back. */
    release(): void;
    /**
     * Let `dt` seconds pass (a sixtieth if not said). The paper moves in fixed small steps however often the screen
     * redraws, so it is the same speed at 60 frames a second and at 120. Returns false once there is nothing left to do.
     */
    step(dt?: number): boolean;
    /** Where the sheet's centre is on the canvas and how many CSS pixels one sheet unit is. */
    place(cx: number, cy: number, scale: number): void;
    /** Draws if anything has changed, or regardless when `force` is set. */
    draw(force?: boolean): boolean;
    touch(): void;
} | null;
export type Engine = NonNullable<ReturnType<typeof createEngine>>;
