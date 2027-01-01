// What this browser holds (2027-01-01): each row of the list on /privacy/ shows whether something is saved here and can clear it. Nothing is sent.
// A key no row knows lands in "calc" when it belongs to a tool, so a new tool is never left out; run.py checks every key the scripts use.
const PICKS = ["compare-states", "career-path-finder", "pay-explorer"].map((t) => `ch:/tools/${t}/`);
export const rowOf = (k) =>
  k === "ch:visited" || k === "ch:opened" ? "pages"
  : /^ch:(course:|shown:|cert-shown:|name$)/.test(k) ? "course"
  : k.startsWith("ch:/tools/launch-planner/") ? "plan"
  : k === "ch:/tools/compare-offers/" ? "offers"
  : PICKS.includes(k) ? "picks"
  : k.startsWith("ch:/tools/") ? "calc"
  : k.startsWith("ch-cl:") ? "checks"
  : k.startsWith("ch-rec:") ? "record"
  : k === "ch-sharps-log" ? "sharps" : null;
const keys = () => { try { return Object.keys(localStorage).filter(rowOf); } catch { return []; } };
const list = document.getElementById("kept");
if (list) {
  const rows = [...list.querySelectorAll("[data-kept]")], all = document.getElementById("kept-all"), sum = document.getElementById("kept-sum");
  const count = (ks) => { if (ks[0] !== "ch:visited" && !ks.includes("ch:visited")) return "Saved"; try { const n = JSON.parse(localStorage.getItem("ch:visited")).length; return `${n} ${n === 1 ? "page" : "pages"}`; } catch { return "Saved"; } };
  const draw = () => {
    const now = keys();
    let n = 0;
    for (const r of rows) {
      const mine = now.filter((k) => rowOf(k) === r.dataset.kept), on = mine.length > 0;
      n += on; r.classList.toggle("is-kept", on);
      r.querySelector(".kp-st").textContent = on ? count(mine) : "Nothing saved";
      r.querySelector("button").hidden = !on;
    }
    sum.textContent = n ? `This browser holds something in ${n} of ${rows.length} rows.` : "Nothing in this list is saved in this browser.";
    all.hidden = !n;
  };
  // What is cleared cannot be brought back, so the button asks once, in place: the second press within four seconds does it.
  const arm = (b, label, kinds, back) => {
    let t = 0;
    const name = b.getAttribute("aria-label"), say = (x) => { b.textContent = x; if (name) b.setAttribute("aria-label", name.replace(/^Clear/, x)); };
    const calm = () => { clearTimeout(t); t = 0; say(label); };
    b.addEventListener("click", () => {
      if (!t) { say("Press again to clear"); t = setTimeout(calm, 4000); return; }
      calm(); for (const k of keys()) if (!kinds || kinds === rowOf(k)) try { localStorage.removeItem(k); } catch {}
      draw(); back.tabIndex = -1; back.focus({ preventScroll: true });
    });
  };
  for (const r of rows) arm(r.querySelector("button"), "Clear", r.dataset.kept, r.querySelector("h3"));
  arm(all, "Clear everything", null, document.getElementById("saved"));
  addEventListener("storage", draw);
  addEventListener("load", draw); // site.js notes this page itself, maybe after this script
  draw();
}
