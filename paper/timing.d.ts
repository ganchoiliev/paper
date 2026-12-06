/**
 * How long the paper takes to do things, in milliseconds. The engine moves by
 * these. Anything set to the paper (a film of it, a sound, the page round it)
 * can be written to the same numbers and will agree with it without measuring.
 */
/** A crumpled ball to a flat sheet. */
export declare const UNFURL_MS = 2600;
/** One third of the page folded over, or back. */
export declare const PANEL_MS = 1300;
/** How far through one third's fold the other hand starts on the next: the moment a sixth of the way is left. */
export declare const NEXT_AT = 0.72;
/** Both thirds, one after the other with that overlap. */
export declare const FOLD_ALL_MS: number;
/** After the paper comes to rest: the pause, then the camera straightening up until it looks straight down. */
export declare const PAUSE_MS = 150, STRAIGHTEN_MS = 600;
export declare const SQUARE_MS: number;
