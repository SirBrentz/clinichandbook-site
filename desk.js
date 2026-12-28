// The course table (2026-12-28): one thing for each module. Each thing is a picture of its own over the bare table, so it can be picked up.
// Point at a thing, or tap it once, and it lifts and says its module; press again to open it. The next module's thing is up when the page rests.
// Without this script the table is one still picture and the line under it opens module 1.
const root = document.querySelector(".dk"), $ = (s) => root.querySelector(s), links = [...root.querySelectorAll(".dk-a")], cap = $(".dk-cap");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, course = root.dataset.table, data = JSON.parse(document.getElementById("course-data").textContent);
let passed = {}; try { const s = JSON.parse(localStorage.getItem("ch:course:" + course)); if (s && s.v === data.version) passed = s.m || {}; } catch {}
const next = Math.max(0, data.modules.findIndex((m) => !passed[m.slug])); let up = -1, timer = 0, busy = true;
const lift = (k) => {
  if (k === up) return; up = k;
  root.querySelectorAll("[data-k]").forEach((e) => e.classList.toggle("is-up", +e.dataset.k === k));
  const m = data.modules[k]; cap.href = m.href; cap.querySelector(".dk-n").textContent = `Module ${k + 1}`; cap.querySelector(".dk-t").textContent = m.title;
};
const rest = () => { clearTimeout(timer); timer = setTimeout(() => lift(next), 900); };
const pick = (k) => { busy = false; clearTimeout(timer); lift(k); };
links.forEach((a, k) => {
  let was = -1;
  a.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && pick(k)); a.addEventListener("focus", () => a.matches(":focus-visible") && pick(k));
  a.addEventListener("pointerdown", () => { was = up; });
  a.addEventListener("click", (e) => { if (e.pointerType && e.pointerType !== "mouse" && was !== k) { e.preventDefault(); pick(k); } });
});
root.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && rest()); root.addEventListener("focusout", (e) => root.contains(e.relatedTarget) || rest());
document.querySelectorAll(".modules li").forEach((li, k) => { li.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && pick(k)); li.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && rest()); });
lift(next);
/* the layers come after the page, all at once, and take the place of the still picture */
const stage = $(".dk-stage"), boxes = JSON.parse(root.dataset.boxes), P = "/media/desk/" + course, make = (src, cls, b, k) => { const i = new Image(); i.alt = ""; i.className = cls; i.src = src; if (b) { i.dataset.k = k; i.style.cssText = `left:${b[0]}%;top:${b[1]}%;width:${b[2]}%;height:${b[3]}%`; } return i; };
const go = async () => {
  const all = [make(P + "-t.webp", "dk-table")]; for (const q of [0, 1]) boxes.forEach((b, k) => all.push(make(`${P}-${"so"[q]}${k + 1}.webp`, q ? "dk-o" : "dk-s", b[q], k)));
  try { await Promise.all(all.map((i) => i.decode())); } catch { return; }
  stage.append(...all); root.classList.add("is-live"); const now = up; up = -1;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  if (!calm && !document.hidden) { await wait(250); for (let k = 0; k < links.length && busy; k++) { lift(k); await wait(260); } if (busy) lift(next); else if (up < 0) lift(now); } else lift(now);
  busy = false;
};
if (navigator.connection?.saveData) root.classList.add("is-flat"); else (window.requestIdleCallback || setTimeout)(go, { timeout: 1200 });
