const form = document.querySelector("[data-quiz]");
const record = document.getElementById("record");
const scoreEl = document.getElementById("quiz-score");
const key = "ch:quiz:" + form.dataset.quiz;
const nameKey = "ch:quiz:name";
const qs = [...form.querySelectorAll(".q")];
const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }, del: (k) => { try { localStorage.removeItem(k); } catch (e) {} } };
const today = () => new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

function grade(show) {
  let right = 0, answered = 0;
  for (const q of qs) {
    const pick = q.querySelector("input:checked");
    const ok = pick && pick.value === q.dataset.a;
    if (pick) answered++;
    if (ok) right++;
    if (!show) continue;
    q.classList.toggle("is-right", !!ok);
    q.classList.toggle("is-wrong", !ok);
    q.querySelector(".q-why").hidden = false;
    for (const l of q.querySelectorAll("label")) l.classList.toggle("is-answer", l.querySelector("input").value === q.dataset.a);
  }
  return { right, answered };
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const { right, answered } = grade(false);
  if (answered < qs.length) {
    scoreEl.textContent = `Answer all ${qs.length} questions first. ${qs.length - answered} left.`;
    const first = qs.find((q) => !q.querySelector("input:checked"));
    first.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    return;
  }
  grade(true);
  const pct = Math.round((right / qs.length) * 100);
  const pass = pct >= 80;
  scoreEl.textContent = `${right} of ${qs.length} correct (${pct}%).${pass ? "" : " Read the notes under each question, then start over. 80% opens the study record."}`;
  store.set(key, JSON.stringify(qs.map((q) => q.querySelector("input:checked").value)));
  record.hidden = !pass;
  if (pass) {
    document.getElementById("rec-score").textContent = `${right} of ${qs.length} (${pct}%)`;
    document.getElementById("rec-date").textContent = today();
  }
});

form.addEventListener("reset", () => {
  store.del(key);
  record.hidden = true;
  scoreEl.textContent = "";
  for (const q of qs) { q.classList.remove("is-right", "is-wrong"); q.querySelector(".q-why").hidden = true; for (const l of q.querySelectorAll("label")) l.classList.remove("is-answer"); }
});

const nameInput = document.getElementById("rec-name");
nameInput.value = store.get(nameKey) || "";
nameInput.addEventListener("input", () => store.set(nameKey, nameInput.value));

try {
  const saved = JSON.parse(store.get(key) || "null");
  if (Array.isArray(saved) && saved.length === qs.length) qs.forEach((q, i) => { const el = q.querySelector(`input[value="${saved[i]}"]`); if (el) el.checked = true; });
} catch (e) {}
