// Raw WebGL, no library: one triangle that covers the canvas, and the fragment shader below. fieldAt() is the pixel field
// (its numbers match what three.js drew before 2026-12-20); glass() and main() add the liquid glass on top (2026-12-26).
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Colours: three.js read a CSS colour as sRGB, stored it linear, then turned it back to sRGB for the shader. Its curve back
// is not the exact inverse, so the same two steps are kept here. The shader then gets the same numbers as before.
const toLinear = (c) => (c < 0.04045 ? 0.0773993808 * c : Math.pow(0.9478672986 * c + 0.0521327014, 2.4));
const toSRGB = (c) => (c < 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 0.41666) - 0.055);
const css = (n) => {
  const v = getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  let c = [0, 0, 0], m;
  if ((m = /^#([0-9a-f]{6})$/i.exec(v))) { const x = parseInt(m[1], 16); c = [(x >> 16 & 255) / 255, (x >> 8 & 255) / 255, (x & 255) / 255]; }
  else if ((m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(v))) c = [parseInt(m[1], 16) / 15, parseInt(m[2], 16) / 15, parseInt(m[3], 16) / 15];
  else if ((m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(v))) c = [m[1], m[2], m[3]].map((x) => Math.min(255, parseInt(x, 10)) / 255);
  return c.map((x) => toSRGB(toLinear(x)));
};

// The pointer: cells near a mouse lift one or two steps toward the light blue, and the pixel edge reaches a little toward
// it; once the mouse rests the lift eases back over about 600 ms. A tap (not a scroll) sends one soft ring out from it.
// Both are worked out per cell (stepped, never a smooth glow) and cost nothing once settled.
const FRAG = /* glsl */ `
precision highp float;
uniform vec2 uRes, uMouse, uPtr;
uniform float uTime, uCell, uHover, uBase, uBand, uText, uAmp, uPtrK, uRad;
uniform vec3 uA, uB, uC, uRip;
uniform vec4 uDock;          // the glass dock behind the buttons: centre and half size
uniform vec3 uDrops[5];      // glass drops: centre and radius (0 = none); the last one follows the mouse
uniform float uDockR, uPx;   // the dock's corner radius; device pixels in one CSS pixel
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), f.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), f.x), f.y); }
vec4 fieldAt(vec2 frag){
  vec2 cell = floor(frag/uCell);
  vec2 cc = (cell + 0.5)*uCell;
  vec2 cuv = cc/uRes;
  float asp = uRes.x/uRes.y;
  float x = cuv.x*asp, y = cuv.y;
  float h = uBase + uAmp*(0.43*sin(x*1.5 + uTime*0.33) + 0.24*sin(x*3.7 - uTime*0.21) + 0.67*(noise(vec2(x*1.2, uTime*0.11)) - 0.5));
  float mx = uMouse.x*asp;
  // A square by multiplication: pow() of a negative base is undefined in GLSL, and WebKit drew it as yellow-green specks.
  float dx = x - mx;
  h -= uHover*0.5*uAmp*exp(-dx*dx/0.07);
  float lift = 0.0;
  if (uPtrK > 0.001) { float d = length(cc - uPtr)/uRad; lift = uPtrK*clamp(1.0 - d*d, 0.0, 1.0); }
  if (uRip.z >= 0.0) { float r = uRip.z*uRad*2.4; float dr = abs(length(cc - uRip.xy) - r)/(uCell*3.0); lift = max(lift, (1.0 - uRip.z)*clamp(1.0 - dr, 0.0, 1.0)); }
  lift = floor(lift*3.0 + 0.35)/3.0;
  float cover = clamp((y - h)/uBand, 0.0, 1.0);
  float th = hash(cell*0.731);
  th = clamp(th + 0.09*sin(uTime*1.25 + hash(cell + 3.1)*6.2831), 0.02, 0.98);
  float solid = smoothstep(0.55, 1.0, cover);
  float on = step(th, cover*1.03 + lift*0.2*(1.0 - solid));
  vec2 f = fract(frag/uCell);
  float gap = 1.25/uCell;
  float sq = step(gap, f.x)*step(gap, f.y);
  // Full blue from the lowest line of text upward, so white text reads; it turns pale only between the text and the edge.
  vec3 col = mix(uC, uB, smoothstep(0.0, clamp(uText - h, 0.07, 0.42), y - h));
  col = mix(col, uA, smoothstep(0.3, 1.0, y));
  col += 0.035*(noise(vec2(x*2.0 + uTime*0.05, y*2.0)) - 0.5);
  col = mix(col, uC, lift*mix(0.36, 0.12, solid));
  float a = on*mix(sq, mix(sq, 1.0, 0.9), solid);
  // Premultiplied output must keep each colour at or under alpha; the noise can lift a colour past 1.
  return vec4(clamp(col, 0.0, 1.0)*a, a);
}
// Liquid glass (2026-12-26). One distance field joins the dock and the drops, so pieces that come close melt together.
// x = distance to the edge (negative inside), y = how wide the curved rim is at that place.
vec2 join(vec2 a, vec2 b){ float k = 26.0*uPx, h = clamp(0.5 + 0.5*(b.x - a.x)/k, 0.0, 1.0); return vec2(mix(b.x, a.x, h) - k*h*(1.0 - h), mix(b.y, a.y, h)); }
vec2 glass(vec2 p){
  vec2 q = abs(p - uDock.xy) - uDock.zw + uDockR;
  vec2 d = vec2(length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uDockR, min(uDockR, 16.0*uPx));
  for (int i = 0; i < 5; i++) if (uDrops[i].z > 1.0) d = join(d, vec2(length(p - uDrops[i].xy) - uDrops[i].z, uDrops[i].z*0.7));
  return d;
}
vec3 behind(vec2 p){ vec4 c = fieldAt(p); return c.rgb + (1.0 - c.a); }
void main(){
  vec2 p = gl_FragCoord.xy;
  vec4 o = fieldAt(p);
  vec2 g = glass(p);
  if (g.x < 60.0*uPx) {
    // A soft blue shadow under the glass, so it lifts off the white page as well as off the field.
    float sh = 0.26*exp(-max(glass(p + vec2(0.0, 9.0*uPx)).x, 0.0)/(13.0*uPx))*smoothstep(0.0, 34.0*uPx, p.y);
    o = vec4(o.rgb*(1.0 - sh) + uA*0.55*sh, o.a + sh*(1.0 - o.a));
    if (g.x < 1.0) {
      vec2 e = vec2(1.0, 0.0);
      vec2 n = vec2(glass(p + e.xy).x - glass(p - e.xy).x, glass(p + e.yx).x - glass(p - e.yx).x);
      n /= max(length(n), 1e-4);
      float i = 1.0 - clamp(-g.x/g.y, 0.0, 1.0);
      // The rim bends what is behind it like a lens; blue bends a little more than red.
      float k = i*i*i*0.8*g.y;
      vec3 c = k > 0.6*uPx ? vec3(behind(p - n*k*0.97).r, behind(p - n*k).g, behind(p - n*k*1.03).b) : behind(p - n*k);
      float l = dot(n, vec2(-0.55, 0.83));
      float s = pow(abs(l), 2.4)*(l > 0.0 ? 1.0 : 0.7);
      c = mix(c, uA, 0.14*(1.0 - smoothstep(0.55, 0.9, c.g)));  // smoked a touch over blue, so white words on it read; clear over white
      c *= 1.0 - 0.16*i*i*(1.0 - 0.7*s);
      c += i*i*i*0.2*s;
      c = mix(c, vec3(1.0), smoothstep(2.0*uPx, 0.5*uPx, -g.x)*(0.12 + 0.76*s));
      o = mix(o, vec4(clamp(c, 0.0, 1.0), 1.0), smoothstep(0.7, -0.7, g.x));
    }
  }
  gl_FragColor = o;
}`;

const VERT = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }";
const NAMES = ["uRes", "uMouse", "uPtr", "uTime", "uCell", "uHover", "uBase", "uBand", "uText", "uAmp", "uPtrK", "uRad", "uA", "uB", "uC", "uRip", "uDock", "uDockR", "uDrops", "uPx"];

// Build the program and the one triangle (again after a lost context comes back). Returns null if WebGL fails.
function setup(gl) {
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.bindAttribLocation(prog, 0, "p");
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.useProgram(prog);
  // No blending and no depth test, as before: each pixel is the shader's premultiplied colour as it is.
  gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);
  return Object.fromEntries(NAMES.map((n) => [n, gl.getUniformLocation(prog, n)]));
}

// Wait for a frame: the browser then does its first style and layout pass in its own task, and the WebGL setup below runs
// in a separate one, so the two never stack into one long block of main-thread time. The CSS panel shows meanwhile.
await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
const canvases = [...document.querySelectorAll("canvas.field")];
// Then wait for the text in each panel to finish sliding in (one second at most). The field measures where the lowest
// line of text sits, and a line still on its way would move the dissolve on each visit. With three.js the 670 KB
// download used to cover this wait on a first visit.
await Promise.race([
  new Promise((r) => setTimeout(r, 1000)),
  Promise.all(canvases.flatMap((c) => (c.parentElement.getAnimations ? c.parentElement.getAnimations({ subtree: true }) : []))
    .filter((a) => a.effect && isFinite(a.effect.getComputedTiming().endTime)).map((a) => a.finished.catch(() => {}))),
]);
let raf = 0, last = performance.now();
const opts = { alpha: true, antialias: false, premultipliedAlpha: true, depth: false, stencil: false, preserveDrawingBuffer: false };
const gls = canvases.map((c) => c.getContext("webgl2", opts) || c.getContext("webgl", opts));
const locs = gls.map((gl) => gl && setup(gl));
// Without WebGL nothing more runs: the page keeps the CSS panel (no field-on class), as it always has.
const fields = locs.every(Boolean) ? canvases.map((canvas, idx) => {
  const host = canvas.parentElement;
  const gl = gls[idx];
  let loc = locs[idx];
  const u = {
    uRes: [1, 1], uMouse: [0.5, 0.5], uTime: idx * 37, uCell: 7, uHover: 0, uBase: 0.09, uBand: 0.2, uText: 0.4, uAmp: 0.105,
    uA: css("--deep"), uB: css("--brand"), uC: css("--light"), uPtr: [-1e4, -1e4], uPtrK: 0, uRad: 90, uRip: [0, 0, -1],
    uDock: [-1e4, -1e4, 1, 1], uDockR: 1, uDrops: new Float32Array(15),
  };
  const st = { seen: true, hover: 0, tx: 0.5, moved: -1e9, rip: -1, dpr: 1, w: 1, h: 1, lost: false, gx: 0, gy: 0, gr: 0, n: 0 };
  const draw = () => {
    if (st.lost || gl.isContextLost()) return;
    gl.viewport(0, 0, Math.floor(st.w * st.dpr), Math.floor(st.h * st.dpr));
    gl.uniform2f(loc.uRes, u.uRes[0], u.uRes[1]); gl.uniform2f(loc.uMouse, u.uMouse[0], u.uMouse[1]); gl.uniform2f(loc.uPtr, u.uPtr[0], u.uPtr[1]);
    gl.uniform1f(loc.uTime, u.uTime); gl.uniform1f(loc.uCell, u.uCell); gl.uniform1f(loc.uHover, u.uHover); gl.uniform1f(loc.uBase, u.uBase);
    gl.uniform1f(loc.uBand, u.uBand); gl.uniform1f(loc.uText, u.uText); gl.uniform1f(loc.uAmp, u.uAmp); gl.uniform1f(loc.uPtrK, u.uPtrK); gl.uniform1f(loc.uRad, u.uRad);
    gl.uniform3f(loc.uA, ...u.uA); gl.uniform3f(loc.uB, ...u.uB); gl.uniform3f(loc.uC, ...u.uC); gl.uniform3f(loc.uRip, ...u.uRip);
    gl.uniform4f(loc.uDock, ...u.uDock); gl.uniform1f(loc.uDockR, u.uDockR); gl.uniform3fv(loc.uDrops, u.uDrops); gl.uniform1f(loc.uPx, st.dpr);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  // A lost context draws nothing until it comes back; then the program is built again and the field drawn.
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); st.lost = true; }, false);
  canvas.addEventListener("webglcontextrestored", () => { loc = setup(gl); st.lost = !loc; draw(); kick(); }, false);
  // The glass: the dock takes the place of the button row (its box plus a rim of its own); two or three drops rest where
  // the field dissolves, clear of the text; one more follows a mouse and melts into whatever it meets.
  const dockEl = host.querySelector(".actions");
  const dock = () => {
    if (!dockEl) return;
    const r = dockEl.getBoundingClientRect(), b = host.getBoundingClientRect(), pad = st.w < 700 ? 9 : 10, k = st.dpr;
    const hw = r.width / 2 + pad, hh = r.height / 2 + pad;
    u.uDock = [(r.left - b.left + r.width / 2) * k, (b.bottom - r.top - r.height / 2) * k, hw * k, hh * k];
    u.uDockR = Math.min(hh, 36) * k;
  };
  const drops = () => {
    const w = st.w, small = w < 700, y = st.h * (u.uBase + u.uBand * 0.45), t = u.uTime;
    const set = small ? [[w * 0.13, y + 12, 25], [w * 0.13 + 40, y + 20, 11], [w * 0.88, y + 12, 18], [0, 0, 0]]
      : [[w * 0.1, y + 26, 54], [w * 0.1 + 88, y + 22, 22], [w * 0.8, y + 22, 38], [w * 0.8 - 62, y + 48, 14]];
    set.forEach(([x, yy, r], i) => { const a = small ? 5 : 12; u.uDrops.set([(x + a * Math.sin(t * 0.37 + i * 2.1)) * st.dpr, (yy + a * 0.8 * Math.cos(t * 0.29 + i * 1.7)) * st.dpr, r * st.dpr], i * 3); });
    u.uDrops.set([st.gx * st.dpr, st.gy * st.dpr, st.gr * st.dpr], 12);
  };
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    st.dpr = dpr; st.w = w; st.h = h;
    // The drawing buffer is the box size times the pixel ratio, rounded down; the CSS size stays with the stylesheet.
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    u.uRes = [w * dpr, h * dpr];
    u.uCell = Math.round((w < 700 ? 5 : 7) * dpr);
    u.uRad = (w < 700 ? 70 : 96) * dpr;
    // Keep the dissolve below the text: the field must be solid from the lowest line of text upward.
    const base = host.classList.contains("end") ? 0.16 : 0.09;
    const inner = host.querySelector(".hero-in, .end-in");
    let clear = 1;
    if (inner && h) {
      const top = host.getBoundingClientRect().top;
      let low = 0;
      for (const el of inner.querySelectorAll("h1, h2, p, li, a")) low = Math.max(low, el.getBoundingClientRect().bottom - top);
      clear = 1 - (low + 36) / h;
      u.uText = 1 - (low + 4) / h;
    }
    // The whole dissolve (wave, the reach toward the mouse, the dither band) must fit in the room under the text and
    // never dip under the panel's foot, where it would be cut off in a flat line. So the wave shrinks with the room.
    const amp = Math.max(0.012, Math.min(0.105, clear * 0.24));
    const floor = 1.5 * amp + 0.012;
    const b = Math.min(Math.max(base, floor), Math.max(floor, clear - amp - 0.03));
    u.uAmp = amp;
    u.uBase = b;
    u.uBand = Math.max(0.03, Math.min(0.2, clear - amp - b));
    dock(); drops();
    if (reduce) draw();
  };
  new ResizeObserver(resize).observe(host);
  if (dockEl) new ResizeObserver(() => { dock(); if (reduce) draw(); }).observe(dockEl);
  resize();
  // Pointer handlers only store where the pointer is (passive); the frame that is already running reads it.
  const at = (e) => { const r = host.getBoundingClientRect(); return [(e.clientX - r.left) * st.dpr, (r.bottom - e.clientY) * st.dpr, (e.clientX - r.left) / r.width]; };
  if (!reduce) {
    host.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      const [px, py, tx] = at(e);
      u.uPtr = [px, py]; st.tx = tx; st.hover = 1; st.moved = performance.now();
      kick();
    }, { passive: true });
    host.addEventListener("pointerleave", () => { st.hover = 0; });
    host.addEventListener("pointerup", (e) => {
      if (e.pointerType !== "touch") return;
      const [px, py] = at(e);
      u.uRip = [px, py, 0]; st.rip = performance.now();
      kick();
    }, { passive: true });
  }
  new IntersectionObserver((es) => { st.seen = es[es.length - 1].isIntersecting; kick(); }).observe(host);
  return { u, st, draw, dock, drops };
}) : [];

// One frame loop for the fields, running only while a field is on screen, the tab is visible and motion is allowed.
// Off screen or hidden it stops outright (no idle frames); it starts again when a field comes back.
const live = () => !reduce && !document.hidden && fields.some((f) => f.st.seen);
function kick() { if (!raf && live()) { last = performance.now(); raf = requestAnimationFrame(frame); } }
function frame(now) {
  raf = 0;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const f of fields) {
    if (!f.st.seen) continue;
    const u = f.u, st = f.st;
    u.uTime += dt;
    u.uMouse[0] += (st.tx - u.uMouse[0]) * Math.min(1, dt * 3);
    u.uHover += (st.hover - u.uHover) * Math.min(1, dt * 2.5);
    // Up fast while the mouse moves, then back to nothing over about 600 ms once it rests.
    const moving = now - st.moved < 90;
    u.uPtrK = moving ? Math.min(1, u.uPtrK + dt * 9) : Math.max(0, u.uPtrK - dt / 0.6);
    if (st.rip >= 0) { const t = (now - st.rip) / 600; if (t >= 1) { st.rip = -1; u.uRip[2] = -1; } else u.uRip[2] = t; }
    // The mouse drop trails the pointer, grows when it comes in and shrinks away when it leaves.
    const px = u.uPtr[0] / st.dpr, py = u.uPtr[1] / st.dpr;
    if (st.hover && st.gr < 1) { st.gx = px; st.gy = py; }
    if (st.hover) { const e = 1 - Math.exp(-dt * 11); st.gx += (px - st.gx) * e; st.gy += (py - st.gy) * e; }
    st.gr += ((st.hover ? 40 : 0) - st.gr) * (1 - Math.exp(-dt * 8));
    if (st.n++ % 20 === 0) f.dock();
    f.drops();
    f.draw();
  }
  if (live()) raf = requestAnimationFrame(frame);
}
document.addEventListener("visibilitychange", kick);
if (fields.length) { for (const f of fields) f.draw(); kick(); document.documentElement.classList.add("field-on"); }
