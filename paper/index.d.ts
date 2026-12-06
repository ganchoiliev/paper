import { type PaperState } from "./engine.ts";
/** Where the open sheet lies and how big it is, in CSS pixels from the canvas's top left corner. A panel is a third of its height. */
export interface Frame {
    left: number;
    top: number;
    width: number;
    panel: number;
}
/** What every way of drawing the sheet can do. */
export interface Renderer {
    /** Put the paper down open (0) or folded (1), with nothing in between. */
    seek(t: number): void;
    /** The sheet has moved or changed size. */
    resize(): void;
    destroy(): void;
}
/**
 * Chrome's own test. Checking for the methods is not enough: older builds
 * with the feature behind a flag have them and then draw nothing.
 */
export declare function supportsHtmlInCanvas(): boolean;
export interface PaperOptions {
    canvas: HTMLCanvasElement;
    front: HTMLElement;
    back: HTMLElement;
    /** True where the two sides are children of the canvas and the browser can draw them into WebGL. False: they are painted. */
    live: boolean;
    /** What fingers are listened for on. Painted, the sides are not inside the canvas, so this is something that holds both. */
    surface: HTMLElement;
    /** Where the open sheet lies on the canvas, in CSS pixels. Asked again whenever the page is resized. */
    frame: () => Frame;
    /** What a visitor finds: a crumpled ball, an open sheet, or a folded letter. */
    start: "ball" | "open" | "sealed";
    /** Less motion was asked for. */
    calm: boolean;
    /** May the paper be folded or unfolded by hand just now? Asked when a finger goes down. */
    mayHandle: () => boolean;
    onFirstPaint?: () => void;
    /** WebGL failed. The page carries on without it. */
    onError: (error: unknown) => void;
    /** The ball was pressed. */
    onBall?: () => void;
    /** A hand took hold of the paper ("held"), or the paper has come to rest after being handled. */
    onHand?: (what: "held" | "open" | "half" | "sealed") => void;
}
export interface Paper extends Renderer {
    /** Asks the paper to open or to fold. Resolves once it lies still and can be used. */
    go(to: "open" | "sealed"): Promise<void>;
    /**
     * For the recording: the paper as it is `ms` into the take, having been asked to be `want`.
     * The paper is stepped to that moment, not played, so a slow machine films the same thing as a fast one.
     */
    direct(ms: number, want: "ball" | "open" | "sealed"): void;
    /** The colour of the paper's shadow in the room behind the canvas (0 to 1 each) and how deep it goes. */
    shade(rgb: [number, number, number], deep: number): void;
    readonly state: PaperState;
}
export declare function createPaper(options: PaperOptions): Paper | null;
