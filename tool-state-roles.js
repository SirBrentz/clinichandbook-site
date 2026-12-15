// State rules by role. Reads /state-roles.json, which the build writes from content/states.json. Each line already carries the
// roles it names (set at build time by a fixed rule); this script only filters and shows. It writes no verdict of its own.
const $ = (id) => document.getElementById(id);
const form = $("rl-form"), out = $("rl-out");
const fsel = { state: $("rl-state"), role: $("rl-role"), subject: $("rl-subject") };
const fmt = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const link = (href, text, attrs = {}) => { const a = el("a", "", text); a.href = href; for (const [k, v] of Object.entries(attrs)) a.setAttribute(k, v); return a; };
const VIA = { nurses: "This line says nurse or nurses. It does not name this license.", unlicensed: "This line speaks to unlicensed persons. It does not name medical assistants.", app: "This line says APP (advanced practice provider). It does not name the license; the medical board's notice names PAs and CRNPs as those who act under its approved protocol." };
const COV = { may_not: "A line says may not", named: "Named in a line (read its conditions)", aside: "Named only in a line about something else", silent: "No line on record yet" };
const NOTHING = "That is not permission and not a prohibition.";
let D = null;

// A link can name a role the way people write it (rn, np, ma, the career page slugs). The address keeps the short form.
const SHORT = { physician: "physician", NP: "np", PA: "pa", RN: "rn", LPN: "lpn", "medical assistant": "ma", esthetician: "esthetician" };
const ALIAS = { md: "physician", do: "physician", doctor: "physician", physicians: "physician", aprn: "NP", "nurse-practitioner": "NP", "physician-assistant": "PA", "registered-nurse": "RN", lvn: "LPN", "lpn-lvn": "LPN", "licensed-practical-nurse": "LPN", "medical-assistant": "medical assistant", aesthetician: "esthetician", cosmetologist: "esthetician" };
for (const [k, s] of Object.entries(SHORT)) { ALIAS[s] = k; ALIAS[k.toLowerCase().replace(/ /g, "-")] = k; }
const roleOf = (v) => ALIAS[String(v || "").trim().toLowerCase().replace(/[\s_+]+/g, "-")] || "";
const stateOf = (v) => String(v || "").trim().toLowerCase().replace(/[\s_+]+/g, "-");
const params = () => { const u = new URLSearchParams(location.search); return { state: stateOf(u.get("state")), role: roleOf(u.get("role")), subject: u.get("subject") || "" }; };
const save = (v) => { const u = new URLSearchParams(); for (const k of ["state", "role", "subject"]) if (v[k]) u.set(k, k === "role" ? SHORT[v[k]] || v[k] : v[k]); history.replaceState(null, "", location.pathname + (u.toString() ? "?" + u : "") + location.hash); };
// On a phone a long quote folds under one row, the way the state pages fold their lines; printing opens it (site.js).
const phone = matchMedia("(max-width: 560px)");
const LONG = 240;
const quoteEl = (quote) => {
  const bq = el("blockquote", "rl-quote", "“" + quote + "”");
  if (!phone.matches || quote.length <= LONG) return bq;
  const d = el("details", "rl-qd");
  const words = quote.split(/\s+/).length;
  d.append(el("summary", "", `Read the quote (${words} words)`), bq);
  return d;
};

function render() {
  const v = { state: fsel.state.value, role: fsel.role.value, subject: fsel.subject.value };
  save(v);
  out.replaceChildren();
  if (!v.state || !v.role) { out.hidden = true; return; }
  out.hidden = false;
  const st = D.states.find((s) => s.s === v.state), role = D.roles.find((r) => r[0] === v.role);
  if (!st || !role) { out.hidden = true; return; }
  const subLabel = Object.fromEntries(D.subjects);
  const h = el("h2", "rl-h", `${role[1]} in ${st.n}`);
  h.id = "rl-result"; h.tabIndex = -1;
  out.append(h);
  const page = `/rules/${st.s}/`;
  if (!st.l) {
    const p = el("p", "rl-empty");
    p.append(el("strong", "", `No rule lines for ${st.n} are on record yet. `), NOTHING + " ");
    p.append(link(page, `${st.n}: its boards`, { "data-cta": "state-page", "data-placement": "role-lookup-result" }));
    out.append(p);
    return;
  }
  const lines = st.l.filter((l) => (!v.subject || l[0] === v.subject));
  const mine = lines.filter((l) => l[9].some(([r]) => r === v.role));
  const frame = el("p", "notice notice--frame");
  frame.append(el("strong", "", "Conditions, not permission. "), "These lines name this role. A line can name a role to limit it. Read each quote. Your board decides.");
  out.append(frame);
  const cv = st.c && st.c[v.role] && (!v.subject || v.subject === "who_may_inject");
  if (cv) {
    const [status, why] = st.c[v.role];
    const box = el("p", "rl-cov");
    box.append(el("span", "rl-cov-k", `${st.n} who-may-inject summary: `), el("strong", "", COV[status] || status), why ? ` (${why})` : "", ". ");
    box.append(link(`${page}#r-who_may_inject`, "See the summary"));
    out.append(box);
    // The state's own note on its who-may-inject lines (what a line speaks to, what is not on record) travels with the summary.
    if (st.cn) out.append(el("p", "rl-note", st.cn));
  }
  const head = el("p", "rl-count");
  head.textContent = mine.length ? `${mine.length} ${mine.length === 1 ? "line" : "lines"} on record ${mine.length === 1 ? "names" : "name"} this role${v.subject ? ` under ${subLabel[v.subject]}` : ""}.` : "";
  if (mine.length) out.append(head);
  if (!mine.length) {
    const p = el("p", "rl-empty");
    p.append(el("strong", "", `Nothing on record for this role here${v.subject ? ` under ${subLabel[v.subject]}` : ""}. `), NOTHING);
    out.append(p);
  }
  for (const [key, label] of D.subjects) {
    const ls = mine.filter((l) => l[0] === key);
    if (!ls.length) continue;
    const sec = el("section", "rl-sub");
    sec.append(el("h3", "", label));
    // A note the state page shows under this subject (for example, that a section is about nonablative procedures only).
    if (st.sn && st.sn[key]) sec.append(el("p", "rl-note", st.sn[key]));
    const ul = el("ul", "rl-lines");
    for (const l of ls) {
      const [, pick, text, quote, sname, stitle, url, checked, general, roles] = l;
      const li = el("li");
      li.append(el("p", "rl-text", text));
      const via = roles.find(([r]) => r === v.role)[1];
      if (via !== "name" || general) {
        const tags = el("p", "rl-tags");
        if (via !== "name") tags.append(el("span", "rl-via", VIA[via] || via));
        if (general) tags.append(el("span", "gen-tag", "General law"));
        li.append(tags);
      }
      li.append(quoteEl(quote));
      const src = el("p", "rl-src");
      src.append(link(url, sname, { rel: "noopener nofollow" }), `. ${stitle}. Checked ${fmt(checked)}. `, link(`${page}#l-${key}-${pick}`, `On the ${st.n} page`));
      li.append(src);
      ul.append(li);
    }
    // The IV therapy lines are a separate service: on a phone they fold under one row, as they do on the state page.
    if (key === "iv_therapy" && phone.matches && !v.subject) {
      const d = el("details", "rl-fold");
      d.append(el("summary", "", `Read the ${ls.length} IV ${ls.length === 1 ? "line" : "lines"}`), ul);
      sec.append(d);
    } else sec.append(ul);
    out.append(sec);
  }
  const rest = lines.length - mine.length;
  const end = el("p", "rl-end");
  end.append(rest ? `${rest} other ${rest === 1 ? "line" : "lines"} on record for ${st.n}${v.subject ? ` under ${subLabel[v.subject]}` : ""} ${rest === 1 ? "names" : "name"} other roles or no license type. ` : "", link(rest ? `${page}#on-record` : page, `Read every ${st.n} line on its page`, { "data-cta": "state-page", "data-placement": "role-lookup-result" }));
  out.append(end);
}

async function start() {
  try {
    const r = await fetch("/state-roles.json");
    if (!r.ok) throw new Error("HTTP " + r.status);
    D = await r.json();
  } catch (e) {
    out.hidden = false;
    out.replaceChildren(el("p", "rl-empty", "The lookup could not load its data. The tables below still count every line and link to each state page."));
    return;
  }
  const p = params();
  for (const k of ["state", "role", "subject"]) if (p[k] && [...fsel[k].options].some((o) => o.value === p[k])) fsel[k].value = p[k];
  form.addEventListener("change", () => { render(); });
  form.addEventListener("submit", (e) => { e.preventDefault(); render(); });
  render();
}
start();
