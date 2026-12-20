// Pay explorer, the part with no DOM (sprint: tools, 2026-12-20). The build imports this file to write the first view into
// the page (so the page reads the same without JavaScript and nothing moves on load); tool-pay-explorer.js imports it to
// redraw on each change. Every figure it shows is a BLS figure on record in content/data/pay.json or content/careers.json.
// The only arithmetic is a difference of two figures (labelled as one) and where a bar ends (its figure over the largest).

// The words of a bar's label: the state's name and its figure.
export const barLabel = (D, i, v) => `${D.states[i].s === "district-of-columbia" ? "D.C." : D.states[i].n} ${typeof v === "number" ? usd(v) : "no figure"}`;
export const usd = (n) => "$" + Math.round(n).toLocaleString("en-US");
export const usd2 = (n) => "$" + Number(n).toFixed(2);
export const seriesUrl = (id) => `https://data.bls.gov/timeseries/${id}`;
// Series IDs as pay.json lays them out: OE + U + S + state FIPS + 00000 + industry 000000 + SOC + datatype.
export const sid = (fips, soc, dt) => `OEUS${fips}00000000000${soc.replace("-", "")}${dt}`;

// Five pay bands for the map: equal steps of whole thousands from the lowest state median to the highest.
export const bands = (vals) => {
  const ok = vals.filter((v) => v != null);
  if (!ok.length) return [];
  const lo = Math.floor(Math.min(...ok) / 1000) * 1000, hi = Math.ceil(Math.max(...ok) / 1000) * 1000;
  const step = Math.max(1000, Math.ceil((hi - lo) / 5 / 1000) * 1000);
  return [0, 1, 2, 3, 4].map((k) => [lo + k * step, k === 4 ? Math.max(hi, lo + 5 * step) : lo + (k + 1) * step - 1]);
};
export const bandOf = (b, v) => (v == null ? -1 : Math.max(0, b.findIndex(([a, z]) => v >= a && v <= z)));

const nmOf = (st) => (st.s === "district-of-columbia" ? "the District of Columbia" : st.n);

// sel: { role, state, mode: "none" | "state" | "role", vs, vsRole }
export function model(D, sel) {
  const R = D.roles.find((r) => r.slug === sel.role) || D.roles[0];
  const si = D.states.findIndex((s) => s.s === sel.state);
  const st = si >= 0 ? D.states[si] : null;
  const val = (r, i) => { const x = D.v[r.slug][i]; return x && typeof x[0] === "number" ? x[0] : null; };
  const status = (r, i) => { const x = D.v[r.slug][i]; return !x ? "missing" : typeof x[0] === "number" ? "ok" : x[0]; };
  const vals = D.states.map((_, i) => val(R, i));
  const max = Math.max(...vals.filter((v) => v != null), R.nat.v);
  const b = bands(vals);
  // Sorted order, highest first; states with no figure go last, in name order.
  const order = D.states.map((s, i) => i).sort((a, z) => (vals[z] ?? -1) - (vals[a] ?? -1) || D.states[a].n.localeCompare(D.states[z].n));
  const rank = new Array(D.states.length);
  order.forEach((i, k) => (rank[i] = k));
  const mode = sel.mode === "state" || sel.mode === "role" ? sel.mode : "none";
  const vi = mode === "state" ? D.states.findIndex((s) => s.s === sel.vs) : -1;
  const R2 = mode === "role" ? D.roles.find((r) => r.slug === sel.vsRole && r.slug !== R.slug) || null : null;

  const who = R.who;
  const series = (r, i, dt) => sid(D.states[i].fips, r.soc, dt);
  const row = (kind, r, i) => {
    if (kind === "nat") return { kind, name: mode === "role" && R2 ? `National median, ${r.short.toLowerCase()}` : "National median", v: r.nat.v, href: r.nat.url, src: `BLS Occupational Outlook Handbook, ${r.nat.asof}` };
    const v = val(r, i), s = status(r, i);
    return { kind, name: mode === "role" ? `${r.short}, ${D.states[i].abbr}` : D.states[i].n, v, href: s === "ok" ? seriesUrl(series(r, i, "13")) : "", src: s === "ok" ? `BLS OEWS, ${D.year}, series ${series(r, i, "13")}` : s === "not published" ? "Not published by BLS" : "No BLS series for this state" };
  };
  const rows = [];
  if (st) rows.push({ ...row("a", R, si), on: "a" });
  if (vi >= 0 && vi !== si) rows.push({ ...row("b", R, vi), on: "b" });
  if (R2 && st) rows.push({ ...row("b", R2, si), on: "b" });
  rows.push({ ...row("nat", R), on: "n" });
  if (R2) rows.push({ ...row("nat", R2), on: "n2" });
  const rmax = Math.max(...rows.map((x) => x.v || 0), 1);
  for (const x of rows) x.w = x.v ? x.v / rmax : 0;

  // The headline: the picked state, or the national median when no state is picked.
  let big, label, hourly = "", jobs = "";
  if (st) {
    const v = val(R, si), s = status(R, si);
    if (v != null) {
      big = usd(v);
      label = `a year: the median pay of ${who} in ${nmOf(st)}, ${D.year}`;
      const x = D.v[R.slug][si];
      if (R.hourly && typeof x[2] === "number") hourly = `${usd2(x[2])} an hour`;
      if (typeof x[1] === "number") jobs = `${x[1].toLocaleString("en-US")} jobs in BLS's count for ${nmOf(st)}`;
    } else { big = "No figure"; label = s === "not published" ? `BLS did not publish a ${D.year} median for ${who} in ${nmOf(st)}` : `BLS has no ${D.year} series for ${who} in ${nmOf(st)}`; }
  } else { big = usd(R.nat.v); label = `a year: the national median pay of ${who}, ${R.nat.asof}`; }

  // Differences: one figure minus another, said as such.
  const diff = [];
  const say = (a, an, z, zn) => { if (a == null || z == null) return; const d = a - z; diff.push(d === 0 ? `${an} and ${zn} are the same figure.` : `${an} is ${usd(Math.abs(d))} ${d > 0 ? "above" : "below"} ${zn}.`); };
  if (st) say(val(R, si), `${st.n}'s median`, R.nat.v, "the national median");
  if (vi >= 0 && vi !== si && st) say(val(R, vi), `${D.states[vi].n}'s median`, val(R, si), `${st.n}'s`);
  if (vi >= 0 && !st) say(val(R, vi), `${D.states[vi].n}'s median`, R.nat.v, "the national median");
  if (R2) { if (st) say(val(R2, si), `In ${nmOf(st)}, the median for ${R2.who}`, val(R, si), `the median for ${R.who}`); else say(R2.nat.v, `The national median for ${R2.who}`, R.nat.v, `the national median for ${R.who}`); }

  const tiles = D.states.map((s, i) => ({ s: s.s, band: bandOf(b, vals[i]), on: i === si ? "a" : i === vi ? "b" : "" }));
  const cols = D.states.map((s, i) => ({ s: s.s, band: bandOf(b, vals[i]), i: rank[i], v: vals[i] == null ? 0 : vals[i] / max, on: i === si ? "a" : i === vi ? "b" : "" }));
  const okN = vals.filter((v) => v != null).length, top = order[0], low = order[okN - 1];
  // Labels at the bars (tools-polish): the two ends of the scale and the picked states. An end label gives way to a picked
  // state's label within six bars of it, so two labels never sit on each other; labels near an edge align to that edge.
  const picked = cols.filter((c) => c.on).map((c) => c.i);
  for (const c of cols) {
    const end = okN && c.i === 0 ? "top" : okN && c.i === okN - 1 ? "low" : "";
    c.lab = c.on ? c.on : end && !picked.some((k) => k !== c.i && Math.abs(k - c.i) <= 6) ? end : "";
    c.al = c.i < 4 ? "l" : c.i > D.states.length - 5 ? "r" : "c";
  }
  const words = okN ? `State medians for ${who} in ${D.year} run from ${usd(vals[low])} in ${nmOf(D.states[low])} to ${usd(vals[top])} in ${nmOf(D.states[top])}, across ${okN} places with a published figure. The national median is ${usd(R.nat.v)}.` : "";
  const title = st ? `${R.short} pay in ${st.n}` : `${R.short} pay, state by state`;
  // The national line's label sits above the line at the right end; when a bar label there (the lowest state, or a picked
  // state) would reach it, it moves to the middle, then to the left end: the first of the three with no label near the line.
  const N = D.states.length, nv = R.nat.v / max;
  // Where the line's label would sit, in bars: right end, middle, or just after the first bar. A labelled bar conflicts when
  // its label would reach the line's label (labels span about six bars), or when its own bar rises through the label.
  const span = { r: [N - 7, N - 1], m: [Math.floor(N / 2) - 3, Math.floor(N / 2) + 3], l: [1, 7] };
  const clear = (z) => { const [a, b] = span[z]; return !cols.some((c) => c.lab && ((c.i >= a - 4 && c.i <= b + 4 && c.v > nv - 0.09 && c.v < nv + 0.075) || (c.i >= a && c.i <= b && c.v > nv))); };
  const natSide = ["r", "m", "l"].find(clear) || "r";
  return { R, R2, st, si, vi, mode, big, label, hourly, jobs, rows, diff, bands: b, tiles, cols, natSide, natV: R.nat.v / max, natLabel: `National median ${usd(R.nat.v)}`, words, title, max };
}

// What the address bar carries, so a view can be shared or linked.
export const toQuery = (sel) => { const u = new URLSearchParams(); u.set("role", sel.role); if (sel.state) u.set("state", sel.state); if (sel.mode === "state" && sel.vs) u.set("vs", sel.vs); if (sel.mode === "role" && sel.vsRole) u.set("vsrole", sel.vsRole); return "?" + u; };
export const fromQuery = (D, q, base) => {
  const u = new URLSearchParams(q), has = (k, list, f) => (list.some((x) => x[f] === u.get(k)) ? u.get(k) : "");
  const sel = { ...base };
  if (has("role", D.roles, "slug")) sel.role = u.get("role");
  if (u.has("state")) sel.state = has("state", D.states, "s");
  if (has("vs", D.states, "s")) { sel.mode = "state"; sel.vs = u.get("vs"); }
  if (has("vsrole", D.roles, "slug")) { sel.mode = "role"; sel.vsRole = u.get("vsrole"); }
  return sel;
};

// The two national blocks under the chart, written the same way by the build and by the browser.
export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const money = (v, unit) => (unit === "hourly" ? usd2(v) : usd(v));
const per = (unit) => (unit === "hourly" ? "an hour" : "a year");
const ext = (href, text) => `<a href="${esc(href)}" rel="noopener nofollow">${text}</a>`;
export function rangeHtml(R) {
  const g = R.range;
  if (!g) return "";
  const med = g.med, pos = (((med - g.lo) / (g.hi - g.lo)) * 100).toFixed(1);
  const fig = (v, id) => (id ? ext("https://data.bls.gov/timeseries/" + id, money(v, g.unit)) : money(v, g.unit));
  return `<h3>National pay range, ${esc(g.asof)}</h3>
<p class="pe-x-lead">${g.kind === "series" ? `BLS's national 10th and 90th percentile wages for ${esc(R.who)}` : `The lowest and highest 10 percent of ${esc(R.who)}, from BLS's handbook`}. Figures ${per(g.unit)}.</p>
<div class="pe-range" role="img" aria-label="${esc(`The lowest 10 percent of ${R.who} earned less than ${money(g.lo, g.unit)} ${per(g.unit)} and the highest 10 percent more than ${money(g.hi, g.unit)}. The median was ${money(med, g.unit)}.`)}"><span class="pe-rbar"></span><span class="pe-rmed" style="left:${pos}%"></span><span class="pe-rlab" style="left:${pos}%">Median ${money(med, g.unit)}</span></div>
<div class="pe-rends"><span><b>${fig(g.lo, g.loId)}</b> lowest 10 percent earned less</span><span><b>${fig(g.hi, g.hiId)}</b> highest 10 percent earned more</span></div>
<p class="pe-src">Source: ${ext(g.url, g.kind === "series" ? "BLS OEWS national series" : "BLS Occupational Outlook Handbook, " + esc(R.bookTitle))}, checked ${esc(g.checked)}.</p>`;
}
export function indHtml(R) {
  if (!R.ind || !R.ind.length) return `<h3>Pay by where they work</h3><p class="pe-x-lead">BLS's handbook page for ${esc(R.who)} gives no table of industries that this site has on record.</p>`;
  const rows = [...R.ind.map((x) => ({ ...x, all: false })), { n: `All ${R.who}`, v: R.indMed, all: true }];
  const top = Math.max(...rows.map((x) => x.v));
  return `<h3>Pay by where they work, ${esc(R.indAsof)}</h3>
<p class="pe-x-lead">National medians ${per(R.indUnit)} in some of the top industries BLS lists for ${esc(R.who)}.</p>
<ul class="pe-ind">${rows.map((x) => `<li${x.all ? ' class="pe-all"' : ""}><span class="pe-in">${esc(x.n)}</span><span class="pe-ib" aria-hidden="true"><i style="transform:scaleX(${(x.v / top).toFixed(3)})"></i></span><span class="pe-iv">${money(x.v, R.indUnit)}</span></li>`).join("")}</ul>
<p class="pe-src">Source: ${ext(R.indUrl, "BLS Occupational Outlook Handbook, " + esc(R.bookTitle))}, checked ${esc(R.indChecked)}. Every employer in each industry, not clinic pay.</p>`;
}
export function alsoHtml(R) {
  return R.also ? `<p class="pe-also"><strong>${esc(R.also.h)}</strong> ${esc(R.also.t)} <a href="${R.also.href}" data-cta="career-page" data-placement="pay-explorer-title">${esc(R.also.go)}</a></p>` : "";
}
