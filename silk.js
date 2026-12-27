// The hero's glass, alive (2026-12-26): the rendered picture is drawn again by a small shader that lets it drift a few
// pixels, slowly, like silk in still air, while a soft light passes over the blue. The picture itself is the page's image
// and stays under it, so without WebGL, or with reduced motion, nothing is missing. It never follows the pointer.
const FRAG = `precision mediump float;
varying vec2 v; uniform sampler2D s; uniform float t, k;
void main(){
  vec2 u = v;
  float e = smoothstep(0.0, 0.12, u.x)*smoothstep(0.0, 0.1, 1.0 - u.x)*smoothstep(0.0, 0.08, 1.0 - u.y);
  u.y += k*(0.011*sin(u.x*4.2 - t*0.42) + 0.006*sin(u.x*7.3 + u.y*3.0 + t*0.31))*mix(0.55, 1.0, e);
  u.x += k*0.007*sin(u.y*5.1 + t*0.27)*e;
  vec3 c = texture2D(s, u).rgb;
  float blue = clamp((c.b - c.r)*1.5, 0.0, 1.0);
  float d = u.x*0.92 + u.y*0.55 - mod(t*0.055, 2.6) + 0.55;
  c += k*blue*vec3(0.13, 0.12, 0.05)*exp(-d*d*16.0);
  gl_FragColor = vec4(c, 1.0);
}`;
const VERT = "attribute vec2 p; varying vec2 v; void main(){ v = vec2(p.x*0.5 + 0.5, 0.5 - p.y*0.5); gl_Position = vec4(p, 0.0, 1.0); }";
for (const box of document.querySelectorAll(".silk")) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) break;
  const img = box.querySelector("img");
  await img.decode().catch(() => {});
  if (!img.naturalWidth) continue;
  const c = document.createElement("canvas");
  c.setAttribute("aria-hidden", "true");
  const w = Math.min(img.naturalWidth, Math.round(innerWidth * Math.min(devicePixelRatio || 1, 1.75)), 2880);
  c.width = w; c.height = Math.round(w * img.naturalHeight / img.naturalWidth);
  const gl = c.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl) continue;
  const sh = (type, src) => { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); return x; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) continue;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [n, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, n, v);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
  const ut = gl.getUniformLocation(pr, "t"), uk = gl.getUniformLocation(pr, "k");
  let raf = 0, last = 0, t = 0, seen = false, gone = false;
  const draw = () => { gl.viewport(0, 0, c.width, c.height); gl.uniform1f(ut, t); gl.uniform1f(uk, Math.min(1, t / 5)); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const frame = (now) => { raf = 0; if (!seen || gone || document.hidden) return; t += Math.min(0.05, (now - last) / 1000); last = now; draw(); raf = requestAnimationFrame(frame); };
  const kick = () => { if (!raf && seen && !gone && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  c.addEventListener("webglcontextlost", () => { gone = true; c.remove(); });
  draw(); // the first frame is the picture itself, so nothing jumps when the canvas takes over
  box.append(c);
  new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; kick(); }).observe(box);
  document.addEventListener("visibilitychange", kick);
}
