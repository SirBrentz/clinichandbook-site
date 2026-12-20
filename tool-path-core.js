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
  const from = START.find((x) => x[0] === sel.start) || START[0];
  return { match, here, why, on, edges, head, from: from[1] };
}

const cite = (r, n) => { const s = r.src[n - 1]; return s ? `<sup class="cp-cite"><a href="${esc(s.u)}" rel="noopener nofollow" title="${esc(s.t)}, checked ${esc(s.c)}" aria-label="Source: ${esc(s.t)}">${n}</a></sup>` : ""; };
const withCites = (r, text) => esc(text).replace(/\s?\[(\d+)\]/g, (m, n) => "&nbsp;" + cite(r, +n));

// One role as a route (tools-polish, 2026-12-20): the start picked and the role as the two ends of a path, with the education
// and the steps the career page lists as the stops between (with a license picked, labelled so: they are the role's general entry
// steps, not a route from that license). Beside it, the pay as bars (your license's role, if one was
// picked, and this one: BLS national medians a year) and the states whose lines name the role, as a small dot map.
const miniMap = (D, r) => {
  const lit = new Set(r.lines?.st || []);
  return `<svg class="cp-mini" viewBox="0 0 ${D.tiles.w * 4} ${D.tiles.h * 4}" aria-hidden="true" focusable="false">${D.tiles.list.map(([a, x, y]) => `<rect x="${x * 4}" y="${y * 4}" width="3" height="3" rx=".6"${lit.has(a) ? ' class="on"' : ""}/>`).join("")}</svg>`;
};
export function card(D, r, M) {
  const isHere = M.here.includes(r.slug);
  const st = r.lines ? `Official lines that name ${esc(r.lines.who)} are on record here for ${r.lines.n} states. The site has lines for ${D.onRecord} in all. A line can name a role to limit it, so read each one. <a href="/tools/state-rules-by-role/?role=${r.lines.key}" data-cta="role-lookup" data-placement="career-path-finder">Read them by state</a>.` : `The state lines on record here are matched to licensed clinical roles, not to this one. <a href="${r.page}" data-cta="career-page" data-placement="career-path-finder-rules">What the career page says</a>.`;
  // The bar pair: the role of the license you hold (when you hold one, and it is not this role), then this role.
  const mine = M.here.length && !isHere ? D.roles.find((x) => x.slug === M.here[0]) : null;
  const bars = [mine && [`${mine.name}, your license now`, mine.wage.v, "from"], [r.name, r.wage.v, "to"]].filter(Boolean);
  const top = Math.max(...bars.map((b) => b[1]));
  const pay = `<div class="cp-pay"><p class="cp-sk">Pay, national median a year</p><ul class="cp-bars">${bars.map(([n, v, k]) => `<li class="cp-bar cp-bar--${k}"><span class="cp-bn">${esc(n)}</span><span class="cp-bt" aria-hidden="true"><i style="transform:scaleX(${(v / top).toFixed(3)})"></i></span><span class="cp-bv">${usd(v)}</span></li>`).join("")}</ul></div>`;
  const chip = r.lines ? `<a class="cp-chip" href="/tools/state-rules-by-role/?role=${r.lines.key}" data-cta="role-lookup" data-placement="career-path-finder-map">${miniMap(D, r)}<span><b>${r.lines.n} states</b> have lines that name ${esc(r.lines.who)}</span></a>` : "";
  return `<li class="cp-card${isHere ? " is-here" : ""}" data-r="${r.slug}">
<div class="cp-card-h"><p class="cp-why">${esc(M.why[r.slug] || "")}</p><h3><a href="${r.page}" data-cta="career-page" data-placement="career-path-finder">${esc(r.title)}</a></h3><p class="cp-sum">${esc(r.sum)}</p></div>
<div class="cp-rgrid"><ol class="cp-route">
${isHere ? "" : `<li class="cp-end cp-end--from"><span class="cp-k">You start</span><span class="cp-v">${esc(M.from)}</span></li>`}
${isHere ? "" : `<li class="cp-st cp-st--school"><span class="cp-k">Typical entry education</span><span class="cp-v">${esc(r.edu.v)}${cite(r, r.edu.c)}</span></li>
${r.steps.map((s, i) => `<li class="cp-st"><span class="cp-k">${M.here.length ? `What the career page lists, step ${i + 1}` : `Step ${i + 1}`}</span><span class="cp-v">${withCites(r, s)}</span></li>`).join("")}`}
<li class="cp-end cp-end--to"><span class="cp-k">${isHere ? "Your license now" : "The role"}</span><span class="cp-v">${esc(r.title)}</span></li>
</ol>
<div class="cp-side">${pay}${chip}</div></div>
<ul class="cp-facts">
${isHere ? `<li class="cp-st cp-st--school"><span class="cp-k">Typical entry education</span><span class="cp-v">${esc(r.edu.v)}${cite(r, r.edu.c)}</span></li>` : ""}
<li class="cp-st cp-st--pay"><span class="cp-k">Pay, national median</span><span class="cp-v"><b>${usd(r.wage.v)}</b> a year, ${esc(r.wage.asof)}${cite(r, r.wage.c)}${r.range ? `. The lowest 10 percent earned less than ${money(r.range.lo, r.range.unit)}${r.range.unit === "hourly" ? " an hour" : ""}, the highest 10 percent more than ${money(r.range.hi, r.range.unit)}${cite(r, r.range.c)}` : ""}. <a href="/tools/pay-explorer/?role=${r.slug}" data-cta="pay-explorer" data-placement="career-path-finder">Pay in every state</a></span></li>
<li class="cp-st cp-st--rules"><span class="cp-k">What states say</span><span class="cp-v">${st}</span></li>
</ul></li>`;
}

export const cards = (D, M) => (M.match.length ? `<ol class="cp-cards">${M.match.map((r) => card(D, r, M)).join("")}</ol>` : `<p class="cp-empty">No role on record matches all three picks. Try a wider kind of work or more schooling to see more of the map.</p>`);
