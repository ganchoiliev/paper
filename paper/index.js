/**
 * The paper, joined to the page.
 *
 * The engine draws a sheet of simulated paper with a picture on each side.
 * Where those pictures come from depends on the browser.
 *
 * Live: the page's own two sides are children of the canvas. Chrome's
 * HTML-in-Canvas hands each one to WebGL as a texture, and when the sheet lies
 * still with the camera straight above, the browser is told where the side
 * lies so that it can be typed in and pressed where it is drawn.
 *
 * Painted: everywhere else. The two sides stay ordinary elements, exactly
 * where the sheet rests. While the paper moves they are out of sight and the
 * paper carries a painting of them, words and all. When it lies still, the
 * side in use is shown over it with everything but its words made clear: the
 * lit paper is WebGL's, the text on it is the browser's own.
 *
 * Everything that touches the browser is here: the canvas's size, the two
 * textures, the clock, fingers. The paper itself is in engine.ts.
 */
import { ball } from "./ball.js";
import { createEngine } from "./engine.js";
import { paintSide } from "./paint.js";
import { W } from "./sim.js";
/**
 * Chrome's own test. Checking for the methods is not enough: older builds
 * with the feature behind a flag have them and then draw nothing.
 */
export function supportsHtmlInCanvas() {
    const probe = document.createElement("canvas");
    probe.setAttribute("content", "drawable");
    return probe.content === "drawable";
}
export function createPaper(options) {
    const canvas = options.canvas, { live, surface } = options, sides = [options.front, options.back];
    let made = null;
    try {
        made = createEngine(canvas, { ball: ball(), calm: options.calm });
    }
    catch {
        return null;
    }
    if (!made)
        return null;
    const engine = made, view = engine.view;
    if (options.start !== "ball")
        engine.flat(options.start === "sealed");
    let dead = false, painted = false, running = false, raf = 0, then = 0, cssW = 0;
    let key = "?", handled = false, saidHalf = false;
    let clock = 0, asked = options.start;
    let waiting = null;
    let pending = null, held = -1;
    const drawn = [false, false];
    /** Painted: does the paper's picture have the words on it? It does while it moves; at rest the words are the page's own. */
    let inked = true, repaint = 0;
    const guarded = (work) => {
        if (dead)
            return;
        try {
            work();
        }
        catch (error) {
            dead = true;
            cancelAnimationFrame(raf);
            options.onError(error);
        }
    };
    // ---------- The two pictures ----------
    const upload = () => sides.forEach((el, which) => view.side(which, (gl, size) => {
        const s = canvas.getElementImageDefaultSize(el), w = Math.ceil(s.width), h = Math.ceil(s.height);
        if (!w || !h)
            return;
        if (w !== size[0] || h !== size[1]) {
            // Storage is allocated once per size; after that only the pixels are replaced.
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
            size[0] = w;
            size[1] = h;
        }
        gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, el);
        drawn[which] = true;
    }));
    /** Painted: both sides painted from the page, with their words or without. */
    const paint = (words) => {
        const k = Math.min(3, devicePixelRatio || 1);
        // For the length of the painting the page shows its true colours, which at rest it keeps clear.
        surface.dataset.painting = "";
        try {
            sides.forEach((el, which) => {
                const picture = paintSide(el, k, { words });
                view.side(which, (gl) => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture));
                drawn[which] = picture.width > 1;
            });
        }
        finally {
            delete surface.dataset.painting;
        }
        inked = words;
        engine.touch();
    };
    const atRest = (now) => now === "open" || now === "sealed";
    /** The frame, moved onto whole device pixels so a sheet at rest is never drawn between two of them. */
    const lay = () => {
        const f = options.frame(), dpr = cssW ? canvas.width / cssW : 1;
        const left = Math.round(f.left * dpr) / dpr, top = Math.round(f.top * dpr) / dpr;
        engine.place(left + f.width / 2, top + f.panel * 1.5, f.width / W);
        return { left, top, panel: f.panel };
    };
    /**
     * Live: tells the browser where the usable side is. Open and square to the
     * camera, the front, exactly where the sheet lies. Folded, the back, placed
     * so that its bottom third, the face of the letter, sits on the middle of
     * the sheet. At any other moment nothing on the paper can be used.
     * Painted: the page does this itself, from the canvas's data-rest.
     */
    const place = (now) => {
        const f = lay();
        canvas.dataset.rest = now;
        if (!live)
            return;
        const at = (el, x, y) => {
            const m = new DOMMatrix();
            m.e = x;
            m.f = y;
            canvas.updateElementGeometry(el, { canvasTransform: m });
        };
        if (now === "open") {
            at(options.front, f.left, f.top);
            canvas.clearElementGeometry(options.back);
        }
        else if (now === "sealed") {
            at(options.back, f.left, f.top - f.panel);
            canvas.clearElementGeometry(options.front);
        }
        else {
            canvas.clearElementGeometry(options.front);
            canvas.clearElementGeometry(options.back);
        }
    };
    /** The paper is about to move. From this moment nothing on it can be used, and it carries its own words. */
    const leave = () => {
        if (!live && !inked)
            paint(true);
        if (key !== "moving" && key !== "?") {
            key = "moving";
            view.sharp(false);
            place("moving");
        }
    };
    /** After every step: has the paper just come to rest, or just left it? Then draw. */
    const settle = () => {
        const state = engine.state, now = engine.settled ? state : "moving";
        if (handled && !saidHalf && state === "half" && !engine.busy) {
            saidHalf = true;
            options.onHand?.("half");
        }
        if (now !== key) {
            key = now;
            view.sharp(now !== "moving");
            if (!live && inked === atRest(now))
                paint(!atRest(now));
            place(now);
            engine.touch();
            if (now === "open" || now === "sealed") {
                if (handled) {
                    handled = false;
                    options.onHand?.(now);
                }
                if (waiting && waiting.to === now) {
                    const { done } = waiting;
                    waiting = null;
                    done();
                }
            }
        }
        engine.draw();
    };
    const tick = (time) => guarded(() => {
        const dt = Math.min(0.05, Math.max(0, (time - then) / 1000));
        then = time;
        const more = engine.step(dt);
        settle();
        if (more)
            raf = requestAnimationFrame(tick);
        else
            running = false;
    });
    /** The clock runs only while something is moving. */
    const run = () => {
        if (running || dead)
            return;
        running = true;
        then = performance.now();
        raf = requestAnimationFrame(tick);
    };
    const first = () => {
        if (painted || !drawn[0] || !drawn[1])
            return;
        painted = true;
        options.onFirstPaint?.();
    };
    const onPaint = () => guarded(() => {
        upload();
        engine.touch();
        if (key === "?")
            settle();
        else
            engine.draw();
        first();
    });
    /** Painted: the page has changed (a letter typed, a label, a size), so the picture of it is out of date. */
    const changed = () => {
        if (repaint || dead)
            return;
        repaint = requestAnimationFrame(() => {
            repaint = 0;
            guarded(() => {
                paint(key === "?" ? !atRest(engine.settled ? engine.state : "moving") : inked);
                if (key === "?")
                    settle();
                else
                    engine.draw();
                first();
            });
        });
    };
    const watcher = new MutationObserver(changed);
    if (live)
        canvas.addEventListener("paint", onPaint);
    else {
        for (const el of sides) {
            watcher.observe(el, { subtree: true, childList: true, characterData: true, attributes: true });
            el.addEventListener("input", changed);
        }
        // The first picture waits for the typeface: painted in a fallback face, the words would be in the wrong places.
        void document.fonts.ready.then(changed);
    }
    // ---------- Fingers ----------
    // A press that stays put is for the page: a button, a field. A press that travels up or down the paper takes hold of it.
    const local = (x, y) => {
        const r = canvas.getBoundingClientRect();
        return [x - r.left, y - r.top];
    };
    const down = (e) => {
        if (!e.isPrimary || e.button !== 0 || dead)
            return;
        if (engine.state === "ball") {
            options.onBall?.();
            return;
        }
        if (engine.busy || !options.mayHandle())
            return;
        pending = { id: e.pointerId, x: e.clientX, y: e.clientY };
    };
    const moved = (e) => {
        if (held === e.pointerId) {
            engine.drag(...local(e.clientX, e.clientY));
            run();
            return;
        }
        if (!pending || pending.id !== e.pointerId)
            return;
        const dx = e.clientX - pending.x, dy = e.clientY - pending.y;
        if (Math.hypot(dx, dy) < 9)
            return;
        const from = pending;
        pending = null;
        // Sideways is someone selecting their words, not folding their letter.
        if (Math.abs(dy) < Math.abs(dx) || !engine.press(...local(from.x, from.y)))
            return;
        held = e.pointerId;
        handled = true;
        saidHalf = false;
        try {
            surface.setPointerCapture(e.pointerId);
        }
        catch {
            // The pointer has already gone. The next event will end the hold.
        }
        if (document.activeElement instanceof HTMLElement)
            document.activeElement.blur();
        getSelection()?.removeAllRanges();
        guarded(leave);
        options.onHand?.("held");
        engine.drag(...local(e.clientX, e.clientY));
        run();
    };
    const up = (e) => {
        if (pending?.id === e.pointerId)
            pending = null;
        if (held !== e.pointerId)
            return;
        held = -1;
        engine.release();
        // Letting go over a button is not pressing it.
        const swallow = (click) => {
            click.stopPropagation();
            click.preventDefault();
        };
        surface.addEventListener("click", swallow, { capture: true, once: true });
        setTimeout(() => surface.removeEventListener("click", swallow, { capture: true }), 0);
        run();
    };
    surface.addEventListener("pointerdown", down);
    surface.addEventListener("pointermove", moved);
    surface.addEventListener("pointerup", up);
    surface.addEventListener("pointercancel", up);
    const observer = new ResizeObserver((entries) => {
        const entry = entries[0], box = entry.devicePixelContentBoxSize?.[0];
        // Live, every letter is drawn by the canvas, so it has every pixel the screen has. Painted, the words at rest are
        // the page's own and the canvas only has to draw paper, so two to a CSS pixel is plenty and far less work for a phone.
        const ratio = live ? devicePixelRatio : Math.min(2, devicePixelRatio);
        // The device-pixel box is exact where it is honest. Under device emulation it reports CSS pixels,
        // which draws the page at half size and blurs every letter, so it is only trusted when it agrees.
        const wantW = Math.round(entry.contentRect.width * ratio), wantH = Math.round(entry.contentRect.height * ratio);
        const w = live && box && Math.abs(box.inlineSize - wantW) <= 1 ? box.inlineSize : wantW;
        const h = live && box && Math.abs(box.blockSize - wantH) <= 1 ? box.blockSize : wantH;
        cssW = entry.contentRect.width;
        view.size(cssW, entry.contentRect.height);
        if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
        }
        guarded(() => {
            if (key !== "?")
                place(key);
            if (live)
                canvas.requestPaint();
            else
                changed();
        });
    });
    try {
        observer.observe(canvas, { box: "device-pixel-content-box" });
    }
    catch {
        observer.observe(canvas);
    }
    return {
        get state() {
            return engine.state;
        },
        go(to) {
            return new Promise((done) => {
                if (dead || (engine.settled && engine.state === to)) {
                    done();
                    return;
                }
                waiting?.done();
                waiting = { to, done };
                guarded(leave);
                if (to === "open")
                    engine.open();
                else
                    engine.fold();
                run();
            });
        },
        direct(ms, want) {
            guarded(() => {
                if (ms < clock) {
                    // Wound back: the paper is simply put down as it should be, and time starts again from there.
                    if (want === "ball")
                        engine.ball();
                    else
                        engine.flat(want === "sealed");
                    asked = want;
                }
                else if (want !== asked) {
                    asked = want;
                    leave();
                    if (want === "open")
                        engine.open();
                    else if (want === "sealed")
                        engine.fold();
                    else
                        engine.ball();
                }
                for (let left = Math.max(0, ms - clock) / 1000; left > 1e-6; left -= 1 / 60)
                    engine.step(Math.min(left, 1 / 60));
                clock = ms;
                settle();
            });
        },
        shade(rgb, deep) {
            guarded(() => {
                engine.look.shade = rgb;
                engine.look.deep = deep;
                engine.touch();
                if (key !== "?")
                    engine.draw();
            });
        },
        /** Put the paper down open (0) or folded (1), with nothing in between. */
        seek(t) {
            guarded(() => {
                const want = t >= 0.5 ? "sealed" : "open";
                if (engine.state !== want || !engine.settled)
                    engine.flat(want === "sealed");
                settle();
            });
        },
        resize() {
            guarded(() => {
                if (key !== "?")
                    place(key);
                if (live)
                    canvas.requestPaint();
                else
                    changed();
            });
        },
        destroy() {
            dead = true;
            cancelAnimationFrame(raf);
            cancelAnimationFrame(repaint);
            observer.disconnect();
            watcher.disconnect();
            canvas.removeEventListener("paint", onPaint);
            for (const el of sides)
                el.removeEventListener("input", changed);
            surface.removeEventListener("pointerdown", down);
            surface.removeEventListener("pointermove", moved);
            surface.removeEventListener("pointerup", up);
            surface.removeEventListener("pointercancel", up);
            delete canvas.dataset.rest;
            waiting?.done();
            waiting = null;
        },
    };
}
