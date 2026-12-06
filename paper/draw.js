// Drawing the sheet: one lamp, the shadow it throws, and what paper does to light.
//
// Three passes a frame. First the sheet as the lamp sees it, depth only: that
// is the shadow. Then the table, darker wherever the lamp cannot see it. Then
// the paper, shaded by its own bends and creases, shadowed by itself, and lit
// from behind where its back is to the lamp.
import { H, COLS, ROWS, at } from "./sim.js";
const mul = (a, b) => {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++)
        for (let r = 0; r < 4; r++)
            o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
};
function invert(m) {
    const o = new Float32Array(16), [a, b, c, d, e, f, g, h, i, j, k, l, mm, n, p, q] = m;
    const b00 = a * f - b * e, b01 = a * g - c * e, b02 = a * h - d * e, b03 = b * g - c * f, b04 = b * h - d * f, b05 = c * h - d * g, b06 = i * n - j * mm, b07 = i * p - k * mm, b08 = i * q - l * mm, b09 = j * p - k * n, b10 = j * q - l * n, b11 = k * q - l * p;
    const det = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
    o[0] = (f * b11 - g * b10 + h * b09) * det;
    o[1] = (c * b10 - b * b11 - d * b09) * det;
    o[2] = (n * b05 - p * b04 + q * b03) * det;
    o[3] = (k * b04 - j * b05 - l * b03) * det;
    o[4] = (g * b08 - e * b11 - h * b07) * det;
    o[5] = (a * b11 - c * b08 + d * b07) * det;
    o[6] = (p * b02 - mm * b05 - q * b01) * det;
    o[7] = (i * b05 - k * b02 + l * b01) * det;
    o[8] = (e * b10 - f * b08 + h * b06) * det;
    o[9] = (b * b08 - a * b10 - d * b06) * det;
    o[10] = (mm * b04 - n * b02 + q * b00) * det;
    o[11] = (j * b02 - i * b04 - l * b00) * det;
    o[12] = (f * b07 - e * b09 - g * b06) * det;
    o[13] = (a * b09 - b * b07 + c * b06) * det;
    o[14] = (n * b01 - mm * b03 - p * b00) * det;
    o[15] = (i * b03 - j * b01 + k * b00) * det;
    return o;
}
const unit = (v) => {
    const n = Math.hypot(...v);
    return v.map((x) => x / n);
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const EYE = 1400;
export const LIGHT = unit([-0.36, 0.5, 0.79]); // toward the lamp: up the page, to the left, above
const REACH = 470, FAR = 1700, MAP = 1024; // what the lamp sees: a square this far each way, this deep, in this many texels
const SHADE = `
uniform highp sampler2D uShadow; uniform highp sampler2DShadow uShadowCmp;
const vec2 DISC[16] = vec2[16](vec2(-.94,-.4),vec2(.95,-.77),vec2(-.09,-.93),vec2(.34,.29),vec2(-.92,.46),vec2(-.82,-.88),vec2(-.38,.28),vec2(.97,.76),vec2(.44,-.98),vec2(.54,-.47),vec2(-.26,-.42),vec2(.79,.19),vec2(-.24,1.),vec2(-.81,.91),vec2(.2,.79),vec2(.14,-.14));
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
// How much of the lamp reaches this point: 1 all of it, 0 none. Softer the further away the thing in the way is.
// On the table the softness may be wide, and a little grain hides the few samples it is made of.
float lampTable(vec3 lp){
  if (lp.x < 0. || lp.x > 1. || lp.y < 0. || lp.y > 1.) return 1.;
  float a = ign(gl_FragCoord.xy) * 6.2831853; mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a));
  float z = lp.z - .0002, sum = 0., n = 0.;
  for (int i = 0; i < 16; i += 2) { float d = texture(uShadow, lp.xy + R * DISC[i] * ${(30 / (2 * REACH)).toFixed(5)}).r; if (d < z) { sum += d; n += 1.; } }
  if (n < .5) return 1.;
  float pen = clamp((z - sum / n) * ${((FAR * 0.3) / (2 * REACH)).toFixed(5)}, ${(1.6 / MAP).toFixed(6)}, ${(46 / (2 * REACH)).toFixed(5)});
  float lit = 0.;
  for (int i = 0; i < 16; i++) lit += texture(uShadowCmp, vec3(lp.xy + R * DISC[i] * pen, z));
  return lit / 16.;
}
// On the paper it has to be clean: the same samples every time, each one already smoothed by the card.
float lampPaper(vec3 lp){
  if (lp.x < 0. || lp.x > 1. || lp.y < 0. || lp.y > 1.) return 1.;
  float z = lp.z - .00008, sum = 0., n = 0.;
  for (int i = 0; i < 16; i += 3) { float d = texture(uShadow, lp.xy + DISC[i] * ${(14 / (2 * REACH)).toFixed(5)}).r; if (d < z - .0004) { sum += d; n += 1.; } }
  float pen = n < .5 ? ${(1.6 / MAP).toFixed(6)} : clamp((z - sum / n) * ${((FAR * 0.3) / (2 * REACH)).toFixed(5)}, ${(1.6 / MAP).toFixed(6)}, ${(12 / (2 * REACH)).toFixed(5)});
  float lit = 0.;
  for (int i = 0; i < 16; i++) lit += texture(uShadowCmp, vec3(lp.xy + DISC[i] * pen, z));
  return lit / 16.;
}`;
const VS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aT; layout(location=2) in vec3 aB; layout(location=3) in vec2 aUv; layout(location=4) in float aLift;
uniform mat4 uVP, uLampVP; uniform vec3 uLight; uniform float uLift, uStand; uniform int uPass;
out vec2 vUv; out vec3 vT, vB, vW, vLp;
void main(){
  vUv = aUv; vT = aT; vB = aB; vW = aPos;
  // Paper that has been crumpled never lies quite flat again. The lamp sees it standing a little off the table.
  vec3 lifted = aPos + vec3(0., 0., aLift * uLift);
  // When the paper asks whether the lamp can see it, it asks from a hair above its own surface, on the lamp's side, so that it never shadows itself.
  vec3 n = normalize(cross(aT, aB)); if (dot(n, uLight) < 0.) n = -n;
  vLp = (uLampVP * vec4(lifted + n * uStand, 1.)).xyz * .5 + .5;
  gl_Position = uPass == 0 ? uLampVP * vec4(lifted, 1.) : uVP * vec4(aPos, 1.);
}`;
const FS_DEPTH = `#version 300 es
precision highp float; void main(){}`;
// The table is not drawn here. The page is the table: its colour, its light and its enormous type are ordinary CSS
// behind a see-through canvas. All this pass adds is the paper's shadow, as much darkness as the lamp is blocked.
const FS_TABLE = `#version 300 es
precision highp float;
in vec3 vW, vLp; uniform vec3 uShade; uniform float uDeep; out vec4 o;
${SHADE}
void main(){
  // There is no table here: the page behind the canvas is the room, and only the shadow falling on it is drawn.
  float dark = (1. - lampTable(vLp)) * uDeep;
  dark = clamp(dark + (ign(gl_FragCoord.xy + 11.) - .5) * (1.5 / 255.) * step(.002, dark), 0., 1.);
  o = vec4(uShade * dark, dark);
}`;
const FS_PAPER = `#version 300 es
precision highp float;
in vec2 vUv; in vec3 vT, vB, vW, vLp;
uniform sampler2D uFront, uBack, uCrease, uGrain;
uniform vec3 uLight, uEye; uniform vec2 uFolds; uniform float uFacet, uCreaseK, uThrough, uSheen;
out vec4 o;
${SHADE}
void main(){
  vec3 T = normalize(vT), B = normalize(vB), Ng = normalize(cross(T, B));
  // In the ball every facet is flat and every crease is sharp; as it opens, the bends become smooth.
  vec3 Nf = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(Nf, Ng) < 0.) Nf = -Nf;
  vec3 Nb = normalize(mix(Ng, Nf, uFacet));
  vec2 grain = texture(uGrain, vUv * vec2(2.6, 3.7)).rg - .5;
  vec2 lean = (texture(uCrease, vUv).rg - .5) * uCreaseK + grain * .035;
  // A letter fold leaves a line for good: the paper dips to it from both sides. uFolds is how firmly the top and bottom ones have been pressed.
  vec2 d = (vec2(1. / 3., 2. / 3.) - vUv.y) * ${H.toFixed(1)};
  lean.y += dot(uFolds, sign(d) * exp(-abs(d) / 2.6)) * .34 + dot(uFolds, sign(d) * exp(-abs(d) / 14.)) * .05;
  vec3 N = normalize(Nb - T * lean.x - B * lean.y);
  bool front = gl_FrontFacing;
  vec2 buv = vec2(vUv.x, 1. - vUv.y);
  vec3 face = front ? texture(uFront, vUv).rgb : texture(uBack, buv).rgb;
  vec3 rear = front ? texture(uBack, buv).rgb : texture(uFront, vUv).rgb;
  vec3 Nv = front ? N : -N;
  float nl = dot(Nv, uLight);
  float lit = lampPaper(vLp);
  float sky = .44 * (.72 + .28 * Nv.z);
  float shade = sky + .56 * max(nl, 0.) / uLight.z * lit;
  face *= 1. + grain.x * .03;
  vec3 c = face * min(shade, 1.14);
  // Paper is matt, but not perfectly: a broad, faint shine where a bend turns toward the lamp.
  vec3 V = normalize(uEye - vW);
  c += uSheen * pow(max(dot(Nv, normalize(uLight + V)), 0.), 22.) * lit * step(0., nl) * (.35 + .65 * dot(face, vec3(.3, .6, .1)));
  // Its back is to the lamp: some light comes through, coloured by whatever is printed on the far side.
  c += (face * .35 + face * rear * 1.5) * uThrough * max(-nl, 0.) / uLight.z * lit;
  o = vec4(c, 1.);
}`;
export function createView(canvas, crease) {
    const { lift } = crease;
    const gl = canvas.getContext("webgl2", {
        antialias: true,
        // See-through: behind the canvas is the page, which is the table the paper lies on.
        alpha: true,
        premultipliedAlpha: true,
        powerPreference: "high-performance",
    });
    if (!gl)
        return null;
    const program = (vs, fs) => {
        const p = gl.createProgram();
        for (const [type, src] of [
            [gl.VERTEX_SHADER, vs],
            [gl.FRAGMENT_SHADER, fs],
        ]) {
            const s = gl.createShader(type);
            gl.shaderSource(s, src);
            gl.compileShader(s);
            if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
                throw new Error(`${gl.getShaderInfoLog(s)}\n${src}`);
            gl.attachShader(p, s);
        }
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS))
            throw new Error(gl.getProgramInfoLog(p) ?? "The shaders did not link.");
        const u = {};
        for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
            const name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, "");
            u[name] = gl.getUniformLocation(p, name);
        }
        return { p, u };
    };
    const depth = program(VS, FS_DEPTH), table = program(VS, FS_TABLE), paper = program(VS, FS_PAPER);
    // The sheet is drawn finer than it is simulated: every square of the grid becomes four, curved through its neighbours,
    // so a bend is a curve and not a row of flat steps. What moves: place, and the two directions along the paper.
    // What does not: where on the page, and how far it stands off the table.
    const FC = COLS * 2 - 1, FR = ROWS * 2 - 1, FN = FC * FR, fat = (c, r) => r * FC + c;
    const fine = new Float32Array(FN * 3), moving = new Float32Array(FN * 9), fixed = new Float32Array(FN * 3), tris = [];
    for (let r = 0; r < FR; r++)
        for (let c = 0; c < FC; c++) {
            const n = fat(c, r), c0 = c >> 1, r0 = r >> 1, c1 = Math.min(COLS - 1, c0 + (c & 1)), r1 = Math.min(ROWS - 1, r0 + (r & 1));
            fixed[n * 3] = c / (FC - 1);
            fixed[n * 3 + 1] = r / (FR - 1);
            fixed[n * 3 + 2] = (lift[at(c0, r0)] + lift[at(c1, r0)] + lift[at(c0, r1)] + lift[at(c1, r1)]) / 4;
        }
    for (let r = 0; r + 1 < FR; r++)
        for (let c = 0; c + 1 < FC; c++) {
            const a = fat(c, r), b = fat(c + 1, r), d = fat(c, r + 1), e = fat(c + 1, r + 1);
            tris.push(a, d, b, b, d, e);
        }
    let round = 1; // 1: bends are curves. 0: bends are straight between particles, as in a hard-creased ball.
    const between = (p0, p1, p2, p3) => (p1 + p2) / 2 + (round * (p1 + p2 - p0 - p3)) / 16;
    function refine(P) {
        for (let r = 0; r < ROWS; r++)
            for (let c = 0; c < COLS; c++) {
                const i = at(c, r) * 3, o = fat(c * 2, r * 2) * 3;
                fine[o] = P[i];
                fine[o + 1] = P[i + 1];
                fine[o + 2] = P[i + 2];
            }
        for (let r = 0; r < FR; r += 2)
            for (let c = 1; c < FC; c += 2) {
                // along the rows
                const o = fat(c, r) * 3, b = fat(c - 1, r) * 3, d = fat(c + 1, r) * 3, a = c - 3 >= 0 ? fat(c - 3, r) * 3 : -1, e = c + 3 < FC ? fat(c + 3, r) * 3 : -1;
                for (let k = 0; k < 3; k++)
                    fine[o + k] = between(a < 0 ? 2 * fine[b + k] - fine[d + k] : fine[a + k], fine[b + k], fine[d + k], e < 0 ? 2 * fine[d + k] - fine[b + k] : fine[e + k]);
            }
        for (let r = 1; r < FR; r += 2)
            for (let c = 0; c < FC; c++) {
                // then down the columns
                const o = fat(c, r) * 3, b = fat(c, r - 1) * 3, d = fat(c, r + 1) * 3, a = r - 3 >= 0 ? fat(c, r - 3) * 3 : -1, e = r + 3 < FR ? fat(c, r + 3) * 3 : -1;
                for (let k = 0; k < 3; k++)
                    fine[o + k] = between(a < 0 ? 2 * fine[b + k] - fine[d + k] : fine[a + k], fine[b + k], fine[d + k], e < 0 ? 2 * fine[d + k] - fine[b + k] : fine[e + k]);
            }
        for (let r = 0; r < FR; r++)
            for (let c = 0; c < FC; c++) {
                const n = fat(c, r), l = fat(Math.max(0, c - 1), r) * 3, rt = fat(Math.min(FC - 1, c + 1), r) * 3, up = fat(c, Math.max(0, r - 1)) * 3, dn = fat(c, Math.min(FR - 1, r + 1)) * 3, v = n * 9;
                moving[v] = fine[n * 3];
                moving[v + 1] = fine[n * 3 + 1];
                moving[v + 2] = fine[n * 3 + 2];
                moving[v + 3] = fine[rt] - fine[l];
                moving[v + 4] = fine[rt + 1] - fine[l + 1];
                moving[v + 5] = fine[rt + 2] - fine[l + 2];
                moving[v + 6] = fine[up] - fine[dn];
                moving[v + 7] = fine[up + 1] - fine[dn + 1];
                moving[v + 8] = fine[up + 2] - fine[dn + 2];
            }
    }
    const sheetVao = gl.createVertexArray();
    gl.bindVertexArray(sheetVao);
    const movingBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, movingBuf);
    gl.bufferData(gl.ARRAY_BUFFER, moving, gl.DYNAMIC_DRAW);
    for (const [loc, off] of [
        [0, 0],
        [1, 12],
        [2, 24],
    ]) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 36, off);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, fixed, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 12, 0);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 1, gl.FLOAT, false, 12, 8);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(tris), gl.STATIC_DRAW);
    // The table: one very large square.
    const tableVao = gl.createVertexArray();
    gl.bindVertexArray(tableVao);
    const far = 6000, quad = new Float32Array([-far, -far, 0, far, -far, 0, -far, far, 0, far, far, 0]);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
    gl.vertexAttrib3f(1, 1, 0, 0);
    gl.vertexAttrib3f(2, 0, 1, 0);
    gl.vertexAttrib2f(3, 0, 0);
    gl.vertexAttrib1f(4, 0);
    gl.bindVertexArray(null);
    const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    const texture = (unit, { mip = true, repeat = false } = {}) => {
        const t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
        if (aniso && mip)
            gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
        return t;
    };
    // Units: 0 front, 1 back, 2 creases, 3 grain, 4 shadow.
    const sides = [texture(0), texture(1)], sizes = [
        [0, 0],
        [0, 0],
    ];
    for (const [unit, rgb] of [
        [0, [0xf7, 0xe2, 0x3c]],
        [1, [0x24, 0x40, 0xe6]],
    ]) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([...rgb, 255]));
    }
    texture(2, { mip: true });
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, crease.w, crease.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, crease.data);
    gl.generateMipmap(gl.TEXTURE_2D);
    texture(3, { repeat: true });
    {
        const n = 256, d = new Uint8Array(n * n * 4);
        let s = 9;
        for (let i = 0; i < d.length; i++) {
            s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
            d[i] = s >>> 24;
        }
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
        gl.generateMipmap(gl.TEXTURE_2D);
    }
    const shadowTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, MAP, MAP);
    for (const [k, v] of [
        [gl.TEXTURE_MIN_FILTER, gl.NEAREST],
        [gl.TEXTURE_MAG_FILTER, gl.NEAREST],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
        gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    const smoothed = gl.createSampler();
    gl.bindSampler(5, smoothed);
    for (const [k, v] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE],
        [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL],
    ])
        gl.samplerParameteri(smoothed, k, v);
    const shadowFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // The lamp looks down its own light at the middle of the table.
    const lampVP = (() => {
        const f = LIGHT.map((x) => -x), s = unit(cross(f, [0, 1, 0])), u = cross(s, f), eye = LIGHT.map((x) => x * (FAR / 2));
        const view = new Float32Array([
            s[0],
            u[0],
            -f[0],
            0,
            s[1],
            u[1],
            -f[1],
            0,
            s[2],
            u[2],
            -f[2],
            0,
            -(s[0] * eye[0] + s[1] * eye[1] + s[2] * eye[2]),
            -(u[0] * eye[0] + u[1] * eye[1] + u[2] * eye[2]),
            f[0] * eye[0] + f[1] * eye[1] + f[2] * eye[2],
            1,
        ]);
        const ortho = new Float32Array([1 / REACH, 0, 0, 0, 0, 1 / REACH, 0, 0, 0, 0, -2 / FAR, 0, 0, 0, -1, 1]);
        return mul(ortho, view);
    })();
    let cssW = 1, cssH = 1, VP = new Float32Array(16), inv = new Float32Array(16), eye = [0, 0, EYE];
    const view = {
        /** Mipmaps and angled filtering while the paper moves; at rest, the plain texel-for-pixel picture. */
        sharp(on) {
            for (const which of [0, 1]) {
                gl.activeTexture(gl.TEXTURE0 + which);
                gl.bindTexture(gl.TEXTURE_2D, sides[which]);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, on ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
                if (aniso)
                    gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, on ? 1 : 8);
            }
        },
        gl,
        canvas,
        /** The size of the canvas on the page, in CSS pixels. Its size in device pixels is set by whoever owns it. */
        size(w, h) {
            cssW = w || 1;
            cssH = h || 1;
        },
        /** The camera: the sheet's centre at (cx, cy) on the page, `scale` page pixels to a sheet unit, leaning back by `tilt`. */
        aim({ cx, cy, scale, tilt }) {
            const f = EYE / (cssH / 2), asp = cssW / cssH, near = 150, farZ = EYE * 4, c = Math.cos(-tilt), s = Math.sin(-tilt);
            const proj = new Float32Array([
                f / asp,
                0,
                0,
                0,
                0,
                f,
                0,
                0,
                -((cx / cssW) * 2 - 1),
                -(1 - (cy / cssH) * 2),
                (farZ + near) / (near - farZ),
                -1,
                0,
                0,
                (2 * farZ * near) / (near - farZ),
                0,
            ]);
            const cam = mul(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -EYE, 1]), new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]));
            VP = mul(mul(proj, cam), new Float32Array([scale, 0, 0, 0, 0, scale, 0, 0, 0, 0, scale, 0, 0, 0, 0, 1]));
            inv = invert(VP);
            eye = [0, (-Math.sin(tilt) * EYE) / scale, (Math.cos(tilt) * EYE) / scale];
        },
        /** The line under a point of the page, in the sheet's units: where it starts and which way it goes. */
        ray(px, py) {
            const x = (px / cssW) * 2 - 1, y = 1 - (py / cssH) * 2, un = (z) => {
                const w = inv[3] * x + inv[7] * y + inv[11] * z + inv[15];
                return [
                    (inv[0] * x + inv[4] * y + inv[8] * z + inv[12]) / w,
                    (inv[1] * x + inv[5] * y + inv[9] * z + inv[13]) / w,
                    (inv[2] * x + inv[6] * y + inv[10] * z + inv[14]) / w,
                ];
            };
            const a = un(-1), b = un(1);
            return { o: a, d: unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]) };
        },
        /** A side's picture: 0 the front, 1 the back. `upload` is given the bound texture and returns its size. */
        side(which, upload) {
            gl.activeTexture(gl.TEXTURE0 + which);
            gl.bindTexture(gl.TEXTURE_2D, sides[which]);
            upload(gl, sizes[which]);
            gl.generateMipmap(gl.TEXTURE_2D);
        },
        draw(P, look) {
            round = look.round;
            refine(P);
            gl.bindVertexArray(sheetVao);
            gl.bindBuffer(gl.ARRAY_BUFFER, movingBuf);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, moving);
            const common = (prog, pass) => {
                gl.useProgram(prog.p);
                gl.uniformMatrix4fv(prog.u.uVP, false, VP);
                gl.uniformMatrix4fv(prog.u.uLampVP, false, lampVP);
                gl.uniform1f(prog.u.uLift, look.lift);
                gl.uniform1i(prog.u.uPass, pass);
                gl.uniform3fv(prog.u.uLight, LIGHT);
                gl.uniform1f(prog.u.uStand, 0);
                if (prog.u.uShadow)
                    gl.uniform1i(prog.u.uShadow, 4);
                if (prog.u.uShadowCmp)
                    gl.uniform1i(prog.u.uShadowCmp, 5);
            };
            // 1. What the lamp sees.
            gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
            gl.viewport(0, 0, MAP, MAP);
            gl.enable(gl.DEPTH_TEST);
            gl.depthMask(true);
            gl.clearDepth(1);
            gl.clear(gl.DEPTH_BUFFER_BIT);
            gl.enable(gl.POLYGON_OFFSET_FILL);
            gl.polygonOffset(2, 4);
            common(depth, 0);
            gl.drawElements(gl.TRIANGLES, tris.length, gl.UNSIGNED_SHORT, 0);
            gl.disable(gl.POLYGON_OFFSET_FILL);
            // 2. The table.
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            gl.disable(gl.DEPTH_TEST);
            gl.bindVertexArray(tableVao);
            common(table, 1);
            gl.uniform3fv(table.u.uShade, look.shade);
            gl.uniform1f(table.u.uDeep, look.deep);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            // 3. The paper.
            gl.enable(gl.DEPTH_TEST);
            gl.bindVertexArray(sheetVao);
            common(paper, 1);
            gl.uniform1i(paper.u.uFront, 0);
            gl.uniform1i(paper.u.uBack, 1);
            gl.uniform1i(paper.u.uCrease, 2);
            gl.uniform1i(paper.u.uGrain, 3);
            gl.uniform1f(paper.u.uStand, 2.2);
            gl.uniform3fv(paper.u.uEye, eye);
            gl.uniform2f(paper.u.uFolds, look.folds[0], look.folds[1]);
            gl.uniform1f(paper.u.uSheen, look.sheen);
            gl.uniform1f(paper.u.uFacet, look.facet);
            gl.uniform1f(paper.u.uCreaseK, look.crease);
            gl.uniform1f(paper.u.uThrough, look.through);
            gl.drawElements(gl.TRIANGLES, tris.length, gl.UNSIGNED_SHORT, 0);
            gl.bindVertexArray(null);
        },
    };
    return view;
}
