/**
 * A picture of one side of the letter, painted from the page itself.
 *
 * Where the browser can hand a live element to WebGL, nothing here is used.
 * Everywhere else the paper still has to carry its words while it moves, so
 * this reads where the browser has laid out every box and every letter and
 * paints the same thing onto a canvas: same words, same places, same colours.
 *
 * It is asked for two kinds of picture. With the words, for paper that is
 * moving. Without them, for paper at rest, where the page's own text is shown
 * over the lit sheet and stays as sharp, as selectable and as typeable as
 * the browser makes it.
 *
 * It knows only what a sheet of PLICO uses: flat colour, rules, discs, type.
 */
export declare function paintSide(el: HTMLElement, k: number, { words }: {
    words: boolean;
}): HTMLCanvasElement;
