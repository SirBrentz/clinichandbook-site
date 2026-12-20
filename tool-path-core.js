// Career path finder, the part with no DOM (sprint: tools, 2026-12-20). The build writes the first view with it and
// tool-path-finder.js redraws with it. It matches three picks against facts on record in content/careers.json (typical entry
// education, the roles each career page lists as a next step) and shows those facts. It names roles that match the picks;
// it never says which one a person should choose.

export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const usd = (n) => "$" + Math.round(n).toLocaleString("en-US");
const money = (v, unit) => (unit === "hourly" ? "$" + Number(v).toFixed(2) : usd(v));

// The picks. Each answer is a plain rule over the data, written out here so it can be read.
export const START = [
  ["none", "No license yet", "Not working in health care, or working without a license"],
  ["esthetician", "Esthetician license", "Licensed to do skin care"],
  ["licensed-practical-nurse", "LPN or LVN license", "A licensed practical or vocational nurse"],
  ["registered-nurse", "RN license", "A registered nurse"],
  ["advanced", "NP or PA license", "A nurse practitioner or physician assistant"],
];
// BLS's "typical entry-level education" values, lowest first. Each schooling answer reaches every level up to its own.
export const LEVELS = ["High school diploma or equivalent", "Postsecondary nondegree award", "Bachelor's degree", "Master's degree"];
export const SCHOOL = [
  ["0", "Training on the job", "Roles BLS says typically start with a high school diploma"],
  ["1", "A certificate or license program", "Up to a postsecondary nondegree award"],
  ["2", "A college degree", "Up to a bachelor's degree"],
  ["3", "A graduate degree", "Up to a master's degree"],
];
export const WORK = [
  ["care", "Caring for patients", ["medical-assistant", "licensed-practical-nurse", "registered-nurse", "nurse-practitioner", "physician-assistant"]],
  ["skin", "Skin care", ["esthetician"]],
  ["desk", "The front desk", ["front-desk"]],
  ["business", "Running the business", ["clinic-manager"]],
  ["any", "Not sure yet", null],
];

// Where a license puts you on the map, and every role the career pages list as a next step from there, step by step.
const reach = (D, from) => { const out = new Set([from]); let grow = true; while (grow) { grow = false; for (const s of [...out]) for (const n of D.roles.find((r) => r.slug === s)?.next || []) if (!out.has(n)) { out.add(n); grow = true; } } return out; };

export function model(D, sel) {
  const lvl = +sel.school;
  const kinds = WORK.find((w) => w[0] === sel.work)?.[2] || null;
  const here = sel.start === "advanced" ? ["nurse-practitioner", "physician-assistant"] : sel.start !== "none" ? [sel.start] : [];
  const pool = here.length ? new Set(here.flatMap((h) => [...reach(D, h)])) : new Set(D.roles.map((r) => r.slug));
  const why = {};
  const match = D.roles.filter((r) => {
    if (here.includes(r.slug)) { why[r.slug] = "Your license now"; return true; }
    if (!pool.has(r.slug)) return false;
    if (LEVELS.indexOf(r.edu.v) > lvl) return false;
    if (kinds && !kinds.includes(r.slug)) return false;
    why[r.slug] = here.length ? "On the path the career pages draw from your license, within the schooling you picked" : "Within the schooling and the kind of work you picked";
    return true;
  }).sort((a, z) => LEVELS.indexOf(a.edu.v) - LEVELS.indexOf(z.edu.v) || (here.includes(z.slug) ? 1 : 0) - (here.includes(a.slug) ? 1 : 0));
  const on = new Set(match.map((r) => r.slug));
  const edges = D.edges.map(([a, z]) => ({ a, z, on: on.has(a) && on.has(z) }));
  const others = match.filter((r) => !here.includes(r.slug)).length;
  const head = !match.length ? "No role on record matches all three picks" : here.length && !others ? "Only your own license matches these picks" : `${match.length} ${match.length === 1 ? "role matches" : "roles match"} what you picked`;
  return { match, here, why, on, edges, head };
}

const cite = (r, n) => { const s = r.src[n - 1]; return s ? `<sup class="cp-cite"><a href="${esc(s.u)}" rel="noopener nofollow" title="${esc(s.t)}, checked ${esc(s.c)}" aria-label="Source: ${esc(s.t)}">${n}</a></sup>` : ""; };
const withCites = (r, text) => esc(text).replace(/\s?\[(\d+)\]/g, (m, n) => "&nbsp;" + cite(r, +n));

// One role as a route: where it starts, the steps the handbook names, then pay and the state lines on record.
export function card(D, r, M) {
  const isHere = M.here.includes(r.slug);
  const st = r.lines ? `Official lines that name ${esc(r.lines.who)} are on record here for ${r.lines.n} states. The site has lines for ${D.onRecord} in all. A line can name a role to limit it, so read each one. <a href="/tools/state-rules-by-role/?role=${r.lines.key}" data-cta="role-lookup" data-placement="career-path-finder">Read them by state</a>.` : `The state lines on record here are matched to licensed clinical roles, not to this one. <a href="${r.page}" data-cta="career-page" data-placement="career-path-finder-rules">What the career page says</a>.`;
  return `<li class="cp-card${isHere ? " is-here" : ""}" data-r="${r.slug}">
<div class="cp-card-h"><p class="cp-why">${esc(M.why[r.slug] || "")}</p><h3><a href="${r.page}" data-cta="career-page" data-placement="career-path-finder">${esc(r.title)}</a></h3><p class="cp-sum">${esc(r.sum)}</p></div>
<ol class="cp-route">
<li class="cp-st cp-st--school"><span class="cp-k">Typical entry education</span><span class="cp-v">${esc(r.edu.v)}${cite(r, r.edu.c)}</span></li>
${r.steps.map((s, i) => `<li class="cp-st"><span class="cp-k">Step ${i + 1}</span><span class="cp-v">${withCites(r, s)}</span></li>`).join("")}
<li class="cp-st cp-st--pay"><span class="cp-k">Pay, national median</span><span class="cp-v"><b>${usd(r.wage.v)}</b> a year, ${esc(r.wage.asof)}${cite(r, r.wage.c)}${r.range ? `. The lowest 10 percent earned less than ${money(r.range.lo, r.range.unit)}${r.range.unit === "hourly" ? " an hour" : ""}, the highest 10 percent more than ${money(r.range.hi, r.range.unit)}${cite(r, r.range.c)}` : ""}. <a href="/tools/pay-explorer/?role=${r.slug}" data-cta="pay-explorer" data-placement="career-path-finder">Pay in every state</a></span></li>
<li class="cp-st cp-st--rules"><span class="cp-k">What states say</span><span class="cp-v">${st}</span></li>
</ol></li>`;
}

export const cards = (D, M) => (M.match.length ? `<ol class="cp-cards">${M.match.map((r) => card(D, r, M)).join("")}</ol>` : `<p class="cp-empty">No role on record matches all three picks. Try a wider kind of work or more schooling to see more of the map.</p>`);
