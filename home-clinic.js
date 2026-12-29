// The walk through the clinic (2026-12-27; the second scene of the home page since 2026-12-29): a real scene, rendered in Blender
// (growth/clinic). It shows a still; when it comes into view the camera comes round once and rests. Choosing a room flies into it and shows one sourced rule or lesson for that room.
// Every room is a plain link without this script. With reduced motion or data saving the stills change with no film at all.
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const hero = $(".h-hero"), stage = $("#hc-stage"), first = $(".hc-now"), still = $(".hc-still"), vid = $(".hc-v"), out = $(".hc-out");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, save = navigator.connection?.saveData, film = !calm && !save && vid.canPlayType('video/mp4; codecs="avc1.640028"');
const tall = matchMedia("(max-width: 760px), (max-aspect-ratio: 11/10)"), set = () => (tall.matches ? "s" : "l");
const pic = (n) => `/media/clinic/${n}-${tall.matches ? "s" : innerWidth * devicePixelRatio > 1400 ? "l" : "m"}.webp`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), clips = new Map();
const clip = (n) => { const k = `${n}-${set()}`; if (!clips.has(k)) clips.set(k, fetch(`/media/clinic/${k}.mp4`).then((r) => { if (!r.ok) throw 0; return r.blob(); }).then(URL.createObjectURL).catch(() => { clips.delete(k); return null; })); return clips.get(k); };
let room = "", want = "", busy = false, back = 0;
/* put a still under the film, then let the film go */
const rest = async (n) => { const im = new Image(); im.src = pic(n); try { await im.decode(); } catch { return; } still.src = im.src; still.hidden = false; still.dataset.is = n; try { await still.decode(); } catch {} vid.classList.remove("is-on"); };
const play = async (n, rate = 1, patience = 1600) => {
  const url = film && (await Promise.race([clip(n), wait(patience)])); if (!url) return false;
  return new Promise((done) => {
    const end = (ok) => { clearTimeout(t); vid.onended = vid.onerror = vid.onplaying = null; done(ok); }, t = setTimeout(() => end(false), 6000);
    vid.onended = () => end(true); vid.onerror = () => end(false);
    vid.onplaying = () => { const on = () => vid.classList.add("is-on"); vid.requestVideoFrameCallback ? vid.requestVideoFrameCallback(on) : on(); };
    vid.src = url; vid.defaultPlaybackRate = vid.playbackRate = rate; vid.play().catch(() => end(false));
  });
};
const show = (r) => {
  clearTimeout(back); out.hidden = !r;
  if (r || !film || !room) hero.classList.toggle("in-room", !!r); else back = setTimeout(() => want || hero.classList.remove("in-room"), 720); // the words come back once the camera is outside
  for (const a of $$(".hc-bar a")) r === a.dataset.room ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
  for (const c of $$(".hc-card")) c.hidden = c.id !== `hc-${r}`;
};
const go = async (r) => {
  want = r; show(r); if (busy) return; busy = true;
  while (room !== want) {
    const to = want;
    if (room) { const from = room; await play(`${from}-back`, to ? 1.7 : 1.15); if (!to || !film) await rest("all"); room = ""; if (want === from) continue; }
    if (to && want === to) { await play(to); await rest(to); room = to; }
  }
  busy = false; hero.classList.toggle("is-ready", !room); if (!room) hero.classList.remove("in-room");
};
const enter = (e) => { const a = e.target.closest("[data-room]"); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); const r = a.dataset.room; if (a.classList.contains("hc-pin")) requestAnimationFrame(() => $(`.hc-bar [data-room="${r}"]`).focus({ preventScroll: true })); go(r); };
const leave = () => { const was = want; if (!was) return; go("").then(() => { if (want || !hero.contains(document.activeElement) && document.activeElement !== document.body) return; (tall.matches ? $(`.hc-bar [data-room="${was}"]`) : $(`.hc-pin[data-room="${was}"]`)).focus({ preventScroll: true }); }); };
stage.addEventListener("click", enter); $(".hc-bar").addEventListener("click", enter); out.addEventListener("click", leave);
hero.addEventListener("keydown", (e) => e.key === "Escape" && want && leave());
for (const a of $$("#walk [data-room]")) for (const ev of ["pointerenter", "pointerdown", "focus"]) a.addEventListener(ev, () => film && clip(a.dataset.room), { passive: true });
tall.addEventListener("change", () => { vid.classList.remove("is-on"); if (hero.classList.contains("is-open")) rest(room || "all"); });
/* the camera move: once, when most of the scene is in view; a slow line gets the still instead */
const open = async () => {
  busy = true;
  if (film) await play("intro", 1, 4000);
  if (!calm || first.currentSrc.includes("start")) await rest("all");
  busy = false; hero.classList.add("is-open", "is-ready"); if (want) { const w = want; want = ""; go(w); }
};
let begun = false;
const begin = () => { if (!begun) { begun = true; near.disconnect(); open(); } };
const near = new IntersectionObserver((x) => x.at(-1).isIntersecting && begin(), { threshold: 0.45 });
near.observe(hero);
hero.addEventListener("focusin", begin); hero.addEventListener("pointerdown", begin);
/* the first picture of the page: the lamps come on once per visit, room by room, when both pictures are here */
const dusk = $(".dh-p"), lit = $(".dh-on"), reveal = () => dusk?.classList.add("go");   // on a first visit the picture waits for "go" (style.css; it shows by itself after 2 s)
if (dusk && !calm && !save && document.documentElement.classList.contains("px-first")) {
  const off = new Image(); off.className = "dh-off"; off.alt = ""; off.decoding = "async";
  off.src = `/media/clinic/dusk-off-${tall.matches ? "s" : innerWidth * devicePixelRatio > 1400 ? "l" : "m"}.webp`;
  Promise.race([Promise.all([off.decode(), lit.decode()]).then(() => true), wait(1200).then(() => false)]).then((ok) => {
    if (!ok || scrollY > innerHeight / 3) return reveal();
    dusk.append(off); reveal(); requestAnimationFrame(() => setTimeout(() => off.classList.add("is-lit"), 350));
    setTimeout(() => off.remove(), 2800);
  }).catch(reveal);
} else reveal();
