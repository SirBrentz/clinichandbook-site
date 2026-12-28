import earcut from "/earcut.js?v=a7a6a699";
/* The atlas: every state as a lit slab, drawn in WebGL from US Census outlines. The glass pass bends the result.
   atlas(gl, shapes) returns { draw(view), pick(x, y), box[i], n } . Units: the map is about 975 wide, y points south. */
export const atlas = (g, US) => {
  const N = US.n.length, box = [], rings = [], top = [], edge = [];
  US.r.forEach((rs, id) => {
    const b = [1e9, 1e9, -1e9, -1e9]; rings[id] = [];
    const area = (r) => { let x = 0, y = 0, a = 0; for (let i = 0; i < r.length; i += 2) { const u = x + r[i], v = y + r[i + 1]; a += x * v - u * y; x = u; y = v; } return Math.abs(a) / 6400; }, big = Math.max(...rs.map((r) => area([...r, -r.filter((_, i) => i % 2 < 1).reduce((s, v) => s + v, 0), -r.filter((_, i) => i % 2).reduce((s, v) => s + v, 0)])));
    for (const r of rs) {
      const p = []; let x = 0, y = 0;
      for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; p.push(x / 80, y / 80); }
      rings[id].push(p);
      let a = 0; const n = p.length;
      for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; a += p[i] * p[j + 1] - p[j] * p[i + 1]; b[0] = Math.min(b[0], p[i]); b[1] = Math.min(b[1], p[i + 1]); b[2] = Math.max(b[2], p[i]); b[3] = Math.max(b[3], p[i + 1]); }
      const tag = Math.abs(a) < big * .3 ? id + .5 : id; // .5 marks an island: it stays low when heights mean something
      for (const k of earcut(p)) top.push(p[k * 2], p[k * 2 + 1], tag);
      { // edges in one direction, each end with a normal averaged along the coast so walls and rims read as smooth
        const q = []; for (let i = 0; i < n; i += 2) q.push([p[i], p[i + 1]]); if (a <= 0) q.reverse();
        const m = q.length, win = Math.min(3, Math.max(b[2] - b[0], b[3] - b[1]) * .035), E = q.map((v, i) => { const w = q[(i + 1) % m], x = w[0] - v[0], y = w[1] - v[1]; return [y, -x, Math.hypot(x, y)]; });
        const N2 = q.map((_, i) => { let x = 0, y = 0; for (const s of [1, -1]) { let d = 0; for (let k = s > 0 ? 0 : 1; k < m && d < win; k++) { const e = E[(i + (s > 0 ? k : -k) + m * 2) % m], t = Math.min(1, (win - d) / (e[2] || 1e-6)); x += e[0] * t; y += e[1] * t; d += e[2]; } } const l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
        for (let i = 0; i < m; i++) { const k = (i + 1) % m; edge.push(...q[i], ...q[k], tag, ...N2[i], ...N2[k]); }
      }
    }
    box[id] = b;
  });
  const HEAD = `#version 300 es
  precision highp float; precision highp int;
  uniform vec2 R, C, O; uniform vec4 V; uniform float H[${N}]; uniform float D, M;
  float hi(float i){ return H[int(i)] * (fract(i) > .2 ? M : 1.); }
  /* V: scale, sin tilt, cos tilt, yaw. cam gives x, y before the perspective divide and w; the GPU clips what is behind the camera */
  vec3 cam(vec2 p, float z){ vec2 q = p - C; float c = cos(V.w), s = sin(V.w); q = vec2(c*q.x - s*q.y, s*q.x + c*q.y) * V.x; z *= V.x;
    float P = 2.4 * max(R.x, R.y) / D; return vec3(q.x, q.y*V.z - z*V.y, 1. - (q.y*V.y + z*V.z) / P); }
  vec4 clip(vec3 c, float bias){ vec2 t = O*c.z + c.xy; return vec4(t.x*D/R.x*2. - c.z, c.z - t.y*D/R.y*2., 1.025*c.z - .2025 - bias*6e-5*c.z, c.z); }`;
  const FADE = `uniform vec4 F; uniform vec3 L; uniform vec2 R; uniform float D;
  vec3 haze(vec3 c){ vec2 p = vec2(gl_FragCoord.x, R.y - gl_FragCoord.y) / D; float a = smoothstep(F.x, F.y, p.y) * (1. - smoothstep(F.z, F.w, p.y)); a *= mix(L.y, 1., smoothstep(L.x - 200., L.x + 60., p.x)); return mix(vec3(1), c, a); }
  uniform sampler2D S; uniform vec4 W; vec2 at(vec2 w){ return (w - W.xy) / W.zw * .5 + .5; }`;
  const COL = `uniform vec4 Q[${N}]; /* rgb and how strongly it is chosen */`;
  const mk = (v, f) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(h)); g.attachShader(p, h); } g.linkProgram(p); const c = {}; return { p, u: (n) => (c[n] ??= g.getUniformLocation(p, n)) }; };
  const pTop = mk(`${HEAD} in vec3 a; ${COL} out vec2 w; flat out vec4 k; flat out float h; void main(){ int i = int(a.z); h = hi(a.z); k = Q[i]; w = a.xy; gl_Position = clip(cam(a.xy, h), 0.); }`,
    `#version 300 es
  precision highp float; in vec2 w; flat in vec4 k; flat in float h; out vec4 o; ${FADE}
  void main(){ float e = 0.; for (int i = 0; i < 6; i++) { float f = float(i); vec2 d = W.zw * (vec2(-.012, -.016) * (.4 + f * .32)); e += max(textureLod(S, at(w + d), 1.5 + f * .5).g - h / W.z * 4., 0.); }
    vec2 t = at(w); vec3 c = k.rgb * (1.045 - .12 * smoothstep(.2, .85, t.y) + .03 * (1. - t.x)); c = mix(c, c * vec3(.50, .60, .80), clamp(e * .42, 0., .62)); o = vec4(haze(c), 1); }`);
  const pWall = mk(`${HEAD} in vec4 a; in float b; in vec4 c; ${COL} out float t; out float l; flat out vec4 k; void main(){ int i = int(b); float s = float(gl_VertexID & 1), z = float(gl_VertexID >> 1); vec2 p = mix(a.xy, a.zw, s), n = normalize(mix(c.xy, c.zw, s) + 1e-6); k = Q[i]; t = z; l = dot(n, normalize(vec2(-.7, -.35))); gl_Position = clip(cam(p, hi(b) * z), -.5); }`,
    `#version 300 es
  precision highp float; in float t; in float l; flat in vec4 k; out vec4 o; ${FADE} void main(){ vec3 c = k.rgb * mix(vec3(.60, .68, .84), vec3(.86, .90, .97), .5 + .5 * l) * (.80 + .20 * t); o = vec4(haze(c), 1); }`);
  /* the rim: a thin light on the edges that face the light, a thin shade on the others */
  const pRim = mk(`${HEAD} in vec4 a; in float b; in vec4 c; uniform float T; ${COL} out float l; out float m; flat out vec4 k; void main(){ int i = int(b); float s = float(gl_VertexID & 1), v = float(gl_VertexID >> 1); vec3 A = cam(a.xy, hi(b)), B = cam(a.zw, hi(b)); if (min(A.z, B.z) < .12) { gl_Position = vec4(2, 2, 2, 1); return; } vec2 e = B.xy / B.z - A.xy / A.z, n = normalize(vec2(-e.y, e.x) + 1e-6); vec2 wn = normalize(mix(c.xy, c.zw, s) + 1e-6); vec3 P = s > .5 ? B : A; P.xy += (n * v * T + normalize(e + 1e-6) * (s - .5) * .5) * P.z; m = v; k = Q[i]; l = dot(wn, normalize(vec2(-.6, -.8))); gl_Position = clip(P, .8); }`,
    `#version 300 es
  precision highp float; in float l; in float m; flat in vec4 k; out vec4 o; ${FADE} void main(){ vec3 c = l > 0. ? mix(k.rgb, vec3(1), .35 + .6 * l) : mix(k.rgb, k.rgb * .8, -l); o = vec4(haze(c), (1. - m) * .95); }`);
  const pMask = mk(`#version 300 es
  precision highp float; in vec3 a; uniform vec4 W; uniform float H[${N}]; uniform float M; out float h; void main(){ h = H[int(a.z)] * (fract(a.z) > .2 ? M : 1.) / W.z * 4.; gl_Position = vec4((a.xy - W.xy) / W.zw, 0, 1); }`, `#version 300 es
  precision highp float; in float h; out vec4 o; void main(){ o = vec4(1, h, 0, 1); }`);
  const pGround = mk(`${HEAD} uniform vec4 W; out vec2 w; void main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; w = W.xy + q * W.zw; gl_Position = clip(cam(w, 0.), 0.); }`, `#version 300 es
  precision highp float; in vec2 w; out vec4 o; uniform float G; ${FADE} void main(){ float e = 0.; for (int i = 0; i < 7; i++) { float f = float(i); e += textureLod(S, at(w + W.zw * vec2(-.005, -.009) * f), 1.6 + f * .5).r; } o = vec4(haze(mix(vec3(1), vec3(.55, .65, .86), e / 7. * G)), 1); }`);
  const buf = (d) => { const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array(d), g.STATIC_DRAW); return b; };
  const bT = buf(top), bE = buf(edge), nT = top.length / 3, nE = edge.length / 9;
  const vao = (p, f) => { const v = g.createVertexArray(); g.bindVertexArray(v); f((n, b, s, st, of, div) => { const l = g.getAttribLocation(p.p, n); if (l < 0) return; g.bindBuffer(g.ARRAY_BUFFER, b); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, s, g.FLOAT, false, st, of); if (div) g.vertexAttribDivisor(l, 1); }); g.bindVertexArray(null); return v; };
  const tri = (a) => a("a", bT, 3, 12, 0), seg = (a) => { a("a", bE, 4, 36, 0, 1); a("b", bE, 1, 36, 16, 1); a("c", bE, 4, 36, 20, 1); };
  const vT = vao(pTop, tri), vM = vao(pMask, tri), vW = vao(pWall, seg), vR = vao(pRim, seg), v0 = g.createVertexArray();
  const SW = 768, SH = 768, tex = g.createTexture(), fb = g.createFramebuffer();
  g.bindTexture(g.TEXTURE_2D, tex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, SW, SH, 0, g.RGBA, g.UNSIGNED_BYTE, null); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
  g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tex, 0); g.bindFramebuffer(g.FRAMEBUFFER, null);
  let view = null;
  const draw = (v) => { /* v: w, h, d, c [x, y], o [x, y], k, tilt, yaw, H, Q, fade [4], left [3] */
    view = v; const cv = g.canvas, W = Math.round(v.w * v.d), Hh = Math.round(v.h * v.d); if (cv.width !== W || cv.height !== Hh) { cv.width = W; cv.height = Hh; }
    const st = Math.sin(v.tilt), ct = Math.cos(v.tilt), far = Math.max(v.w, v.h * 1.5 / ct) / v.k * .95 + 20, win = [v.c[0], v.c[1], Math.min(far, 640), Math.min(far, 640)];
    const set = (p) => { g.useProgram(p.p); g.uniform2f(p.u("R"), W, Hh); g.uniform2f(p.u("C"), ...v.c); g.uniform2f(p.u("O"), ...v.o); g.uniform4f(p.u("V"), v.k, st, ct, v.yaw); g.uniform1fv(p.u("H[0]"), v.H); g.uniform1f(p.u("D"), v.d); g.uniform4fv(p.u("Q[0]"), v.Q); g.uniform4f(p.u("F"), ...v.fade); g.uniform3f(p.u("L"), ...v.left); g.uniform4f(p.u("W"), ...win); g.uniform1f(p.u("M"), v.isl); g.uniform1f(p.u("G"), v.sea); g.uniform1i(p.u("S"), 0); };
    g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, null); g.disable(g.DEPTH_TEST); g.disable(g.BLEND); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.viewport(0, 0, SW, SH); g.clearColor(0, 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT); set(pMask); g.bindVertexArray(vM); g.drawArrays(g.TRIANGLES, 0, nT);
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.bindTexture(g.TEXTURE_2D, tex); g.generateMipmap(g.TEXTURE_2D); g.viewport(0, 0, W, Hh); g.clearColor(1, 1, 1, 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    set(pGround); g.bindVertexArray(v0); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); set(pWall); g.bindVertexArray(vW); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, nE); set(pTop); g.bindVertexArray(vT); g.drawArrays(g.TRIANGLES, 0, nT);
    g.enable(g.BLEND); g.blendFuncSeparate(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA, g.ONE, g.ONE); g.depthMask(false); set(pRim); g.uniform1f(pRim.u("T"), v.rim || 1.6); g.bindVertexArray(vR); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, nE); g.depthMask(true); g.bindVertexArray(null);
    return cv;
  };
  const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > y !== p[j + 1] > y && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
  const pick = (sx, sy) => { if (!view) return -1; const v = view, P = 2.4 * Math.max(v.w, v.h), st = Math.sin(v.tilt), ct = Math.cos(v.tilt), z = v.H[0] * v.k, X = sx - v.o[0], Y = sy - v.o[1], qy = (Y * (P - z * ct) + P * z * st) / (P * ct + Y * st), qx = X * (P - (qy * st + z * ct)) / P, c = Math.cos(-v.yaw), s = Math.sin(-v.yaw), x = (c * qx - s * qy) / v.k + v.c[0], y = (s * qx + c * qy) / v.k + v.c[1];
    let near = -1, m = 14 / v.k; for (let i = 0; i < N; i++) { if (rings[i].some((p) => inside(p, x, y))) return i; const b = box[i]; if (Math.max(b[2] - b[0], b[3] - b[1]) < 40) { const d = Math.hypot(x - (b[0] + b[2]) / 2, y - (b[1] + b[3]) / 2); if (d < m) { m = d; near = i; } } } return near; };
  return { draw, pick, box, n: N };
};
