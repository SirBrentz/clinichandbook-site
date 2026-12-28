// The walk on a state page (2026-12-28): the clinic scene of the home page (home-clinic.js, growth/clinic), where each room holds one
// question and this state's short answer. On a computer the camera comes round once when the scene scrolls into view, then rests.
// On a phone the scene stays whole until a room is tapped; the answer then opens under the picture. Every room is a plain link to its lines without this script.
const root = document.querySelector(".rw"), $ = (s) => root.querySelector(s), $$ = (s) => [...root.querySelectorAll(s)];
const still = $(".rw-still"), vid = $(".rw-v"), out = $(".rw-out");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, film = !calm && !navigator.connection?.saveData && vid.canPlayType('video/mp4; codecs="avc1.640028"');
const tall = matchMedia("(max-width: 760px)"), set = () => (tall.matches ? "s" : "l");
const pic = (n) => `/media/clinic/${n}-${tall.matches ? "s" : innerWidth * devicePixelRatio > 1400 ? "l" : "m"}.webp`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), clips = new Map();
const clip = (n) => { const k = `${n}-${set()}`; if (!clips.has(k)) clips.set(k, fetch(`/media/clinic/${k}.mp4`).then((r) => { if (!r.ok) throw 0; return r.blob(); }).then(URL.createObjectURL).catch(() => { clips.delete(k); return null; })); return clips.get(k); };
let room = "", want = "", busy = false;
const rest = async (n) => { const im = new Image(); im.src = pic(n); try { await im.decode(); } catch { return; } still.src = im.src; still.hidden = false; root.dataset.is = n; try { await still.decode(); } catch {} vid.classList.remove("is-on"); };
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
  root.classList.toggle("in-room", !!r); out.hidden = !r;
  for (const a of $$(".rw-bar a")) r === a.dataset.room ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
  for (const c of $$(".rw-card")) c.hidden = c.dataset.room !== r;
};
const go = async (r) => {
  want = r; show(r); if (busy) return; busy = true; root.classList.remove("is-ready");
  while (room !== want) {
    const to = want;
    if (room) { const from = room; await play(`${from}-back`, to ? 1.7 : 1.15); if (!to || !film) await rest("all"); room = ""; if (want === from) continue; }
    if (to && want === to) { await play(to); await rest(to); room = to; }
  }
  busy = false; root.classList.toggle("is-ready", !room);
};
const enter = (e) => { const a = e.target.closest("[data-room]"); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); const r = a.dataset.room; if (a.classList.contains("rw-pin")) requestAnimationFrame(() => $(`.rw-bar [data-room="${r}"]`).focus({ preventScroll: true })); go(r); };
const leave = () => { const was = want; if (!was) return; go("").then(() => { if (want) return; const pin = $(`.rw-pin[data-room="${was}"]`); (pin.offsetParent ? pin : $(`.rw-bar [data-room="${was}"]`)).focus({ preventScroll: true }); }); };
$(".rw-pins").addEventListener("click", enter); $(".rw-bar").addEventListener("click", enter); out.addEventListener("click", leave);
root.addEventListener("keydown", (e) => e.key === "Escape" && leave());
for (const a of $$(".rw-view [data-room]")) for (const ev of ["pointerenter", "pointerdown", "focus"]) a.addEventListener(ev, () => film && clip(a.dataset.room), { passive: true });
/* the first state: the whole clinic */
const begin = () => { vid.classList.remove("is-on"); still.hidden = true; room = want = ""; show(""); root.dataset.is = "all"; };
begin(); root.classList.add("is-open", "is-ready"); tall.addEventListener("change", () => busy || begin());
/* once a visit, when most of the scene is in view, the camera comes round */
let seen = 1; try { seen = sessionStorage.getItem("rw-seen"); } catch {}
if (film && !seen && !tall.matches) new IntersectionObserver(async ([e], io) => {
  if (!e.isIntersecting) return; io.disconnect(); if (busy || want || tall.matches) return;
  try { sessionStorage.setItem("rw-seen", "1"); } catch {}
  busy = true; root.classList.remove("is-ready"); await play("intro", 1, 3000); await rest("all"); busy = false;
  const w = want; if (w) { room = want = ""; go(w); } else root.classList.add("is-ready");
}, { threshold: 0.55 }).observe($(".rw-view"));
