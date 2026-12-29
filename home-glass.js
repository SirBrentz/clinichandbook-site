// The glass on the home page: a WebGL2 pass that bends a picture behind real buttons, and the springs that move them.
// scene(id, { els, look, paint, frame }) draws on the canvas inside #id. It draws only while something moves and the part is on screen.
const $=(s,e=document)=>e.querySelector(s),$$=(s,e=document)=>[...e.querySelectorAll(s)];
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,dpr=()=>slowPc.v?.6:Math.min(devicePixelRatio||1,2);
const VS=`#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0,1);}`;
const GLASS=`#version 300 es
precision highp float;uniform vec2 R,B;uniform float D,S,K;uniform sampler2D X;uniform int N;uniform vec4 P[12];uniform vec4 Q[12];uniform vec4 A,E;uniform vec3 TC;uniform float AM;out vec4 o;
vec3 bg(vec2 p,float r){vec2 v=(p+vec2(0,S))/B;if(r<.4)return textureLod(X,v,0.).rgb;
float l=max(log2(r*D*.55),0.);vec3 c=vec3(0);for(int i=0;i<14;i++){float f=float(i)+.5,g=f*2.39996,m=sqrt(f/14.)*r;c+=textureLod(X,v+vec2(cos(g),sin(g))*m/B,l).rgb;}return c/14.;}
float box(vec2 p,vec4 b,float r){vec2 q=abs(p-b.xy)-b.zw+r;float n=mix(2.,2.,smoothstep(.8,1.,r/min(b.z,b.w)));vec2 m=max(q,1e-4);return pow(pow(m.x,n)+pow(m.y,n),1./n)+min(max(q.x,q.y),0.)-r;}
vec2 fld(vec2 p,float L){vec2 a=vec2(1e4,20);for(int i=0;i<12;i++){if(i>=N)break;if(Q[i].y!=L)continue;vec2 b=vec2(box(p,P[i],Q[i].x),Q[i].z);
float h=clamp(.5+.5*(b.x-a.x)/K,0.,1.);a=vec2(mix(b.x,a.x,h)-K*h*(1.-h),mix(b.y,a.y,h));}return a;}
vec2 nrm(vec2 p,float L){vec2 e=vec2(.6,0);vec2 g=vec2(fld(p+e.xy,L).x-fld(p-e.xy,L).x,fld(p+e.yx,L).x-fld(p-e.yx,L).x);return g/max(length(g),1e-4);}
vec3 lit(vec3 c,float d,vec2 n,float t,float tint,float dim){
c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.18);c=mix(c,TC,tint);
float a=dot(n,normalize(vec2(-.55,-.83))),s=pow(abs(a),2.5)*(a>0.?1.:.72),i=1.-t;
c*=1.-dim*i*i*(1.-.6*s);
c+=i*i*i*.16*s;
float r=smoothstep(2.1,.5,-d);c=mix(c,vec3(1),r*(.10+.78*s));return c;}
float lens(float t){float i=1.-t;return 1.-sqrt(max(1.-i*i,0.));}
vec3 L0(vec2 p){vec3 c=bg(p,0.);vec2 f=fld(p,0.);float d=f.x;
float sh=fld(p-vec2(0,9),0.).x;c*=1.-AM*(E.w*exp(-max(sh,0.)/17.)+.09*exp(-max(d,0.)/2.5))*vec3(1.,.80,.36);
if(d<1.){vec2 n=nrm(p,0.);float t=clamp(-d/f.y,0.,1.),k=lens(t)*A.y*f.y;vec3 g;
if(k>.3){g=vec3(bg(p-n*k*.93,A.x).r,bg(p-n*k,A.x).g,bg(p-n*k*1.07,A.x).b);}else g=bg(p-n*k,A.x);
c=mix(c,lit(g,d,n,t,A.z,A.w),smoothstep(.6,-.6,d)*AM);}return c;}
void main(){vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/D;vec2 f=fld(p,1.);float d=f.x;vec3 c;
if(d<12.){float h=exp(-max(d,0.)/5.)*E.z;if(d<1.){vec2 n=nrm(p,1.);float t=clamp(-d/f.y,0.,1.);vec3 g=L0(p-n*lens(t)*E.x*f.y);g=lit(g,d,n,t,E.y,.12);
c=d<-.6?g:mix(L0(p)*(1.-h*vec3(1.,.80,.36)),g,smoothstep(.6,-.6,d));}else c=L0(p)*(1.-h*vec3(1.,.80,.36));}else c=L0(p);
c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;o=vec4(c,1);}`;
const prog=(gl,fs)=>{const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,fs]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}
gl.linkProgram(p);gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const l=gl.getAttribLocation(p,'a');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);const c={};return n=>c[n]??=gl.getUniformLocation(p,n)};
/* springs */
const sp=(v,k=190,c=21)=>({v,t:v,d:0,k,c});
const step=(s,dt)=>{if(calm||slowPc.v){s.v=s.t;s.d=0;return false}for(let i=0;i<4;i++){s.d+=(s.k*(s.t-s.v)-s.c*s.d)*dt/4;s.v+=s.d*dt/4}if(Math.abs(s.t-s.v)+Math.abs(s.d)*.05<.004){s.v=s.t;s.d=0;return false}return true};
/* a computer that cannot draw the map in time (no graphics card): the slow swell stops, so the page stays quick */
const slowPc={v:!document.createElement('canvas').getContext('webgl2',{failIfMajorPerformanceCaveat:true}),n:0};const all=[];let raf=0,last=0;
const wake=()=>{raf||=requestAnimationFrame(loop)};
const loop=now=>{if(last&&!slowPc.v){slowPc.n=now-last>250?slowPc.n+3:now-last>90?slowPc.n+1:0;if(slowPc.n>5)slowPc.v=true}const dt=Math.min((now-last)/1000||.016,.034);last=now;raf=0;let m=false;for(const s of all)if(s.on&&(s.dirty||s.busy)){s.dirty=false;s.busy=s.draw(dt,now);m||=s.busy}if(m)wake();else last=0};
function scene(id,o){const el=$('#'+id),cv=$('canvas',el),gl=cv.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'});
if(!gl){el.classList.add('nogl')}else{gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT)} // white, not black, until the first drawing
let u=gl&&prog(gl,GLASS);cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>{u=prog(gl,GLASS);s.tex=null;s.w=0;s.size()});const s={el,gl,on:false,dirty:true,w:0,h:0,bh:0,scr:$('.scr',el),poke(){s.dirty=true;if(s.on)wake()}};
const press=(o.els?o.els():$$(o.press||'.g',el)).map(e=>{const k=sp(1,420,22);e._k=k;e.addEventListener('pointerdown',()=>{k.t=o.grow||1.05;s.poke()});for(const x of['pointerup','pointerleave','pointercancel'])e.addEventListener(x,()=>{k.t=1;s.poke()});return[e,k]});
s.shape=(e,r,L=0,z)=>{const a=el.getBoundingClientRect(),b=e.getBoundingClientRect(),h=b.height/2,w=b.width/2;r=Math.min(r,h,w);return[b.left-a.left+w,b.top-a.top+h,w,h,r,L,Math.min(z||26,r)]};
s.size=()=>{const w=el.clientWidth,h=el.clientHeight,d=dpr();if(w===s.w&&h===s.h&&d===s.d)return;s.w=w;s.h=h;s.d=d;o.layout?.(s);if(!gl||gl.isContextLost())return;cv.width=Math.round(w*d);cv.height=Math.round(h*d);s.bh=o.tall?.(s)||h;if(s.scr)s.scr.firstElementChild.style.height=s.bh+'px';
const b=document.createElement('canvas');b.width=Math.round(w*d);b.height=Math.round(s.bh*d);const c=b.getContext('2d');c.scale(d,d);o.paint(c,w,s.bh,d,s);
gl.bindTexture(gl.TEXTURE_2D,s.tex||=gl.createTexture());gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,b);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);for(const x of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,x,gl.MIRRORED_REPEAT);s.draw(.001,performance.now());s.poke()};
s.draw=(dt,now)=>{let m=false;for(const[e,k]of press){if(step(k,dt))m=true;e.style.scale=k.v}
const r=o.frame(s,dt,now);m=r.move||m;if(!gl||gl.isContextLost())return m;const q=r.shapes,l=o.look();gl.viewport(0,0,cv.width,cv.height);
gl.uniform1f(u('AM'),s.am??1);gl.uniform2f(u('R'),cv.width,cv.height);gl.uniform2f(u('B'),s.w,s.bh);gl.uniform1f(u('D'),s.d);gl.uniform1f(u('S'),s.scr?s.scr.scrollTop:0);gl.uniform1f(u('K'),l.k||.01);gl.uniform1i(u('N'),q.length);
if(q.length)gl.uniform4fv(u('P[0]'),q.flatMap(x=>x.slice(0,4)));if(q.length)gl.uniform4fv(u('Q[0]'),q.flatMap(x=>[x[4],x[5],x[6],0]));gl.uniform4fv(u('A'),l.a);gl.uniform4fv(u('E'),l.e);gl.uniform3fv(u('TC'),l.c||[1,1,1]);gl.drawArrays(gl.TRIANGLES,0,3);return m};
s.scr?.addEventListener('scroll',()=>s.poke(),{passive:true});
const ro=new ResizeObserver(()=>s.size());/* without a graphics card a part is drawn only once it is well in view */
s.start=()=>{let up=false;const go=()=>{if(up)return;up=true;s.size();ro.observe(el)};if(!slowPc.v)go();const io=new IntersectionObserver(x=>{s.on=x.at(-1).isIntersecting;if(s.on){go();s.poke()}},slowPc.v?{rootMargin:'-20% 0px'}:{});io.observe(el)};
all.push(s);return s}
export { $, $$, calm, slowPc, dpr, sp, step, scene, all, wake };
