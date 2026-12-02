// The clinic, built from pixels: a hand-made model for /lab/clinic/.
// World units: one unit is about 34 cm; x runs east, z runs south (toward the viewer), y is up; the floor top is y = 0.
// Large flat things (slab, floors, walls, the mark) are plates: one box each, any size. Everything else is voxels on
// a fine grid, three to a world unit (about 11 cm), so furniture and people have real silhouettes. Fine cell i spans
// world [-0.5 + i/3, -0.5 + (i+1)/3] in x and z, and [j/3, (j+1)/3] in y.

export const PAL = {
  deep: 0x0f2db0, brand: 0x2358f2, mid: 0x5a8bff, light: 0x86b4ff, sky: 0xc4d7ff, pale: 0xe3eafb,
  tile: 0xf1f5fd, tile2: 0xe9effb, white: 0xffffff, ink: 0x14205a, steel: 0x9fb3e6,
};

// Rooms: id, the words used for them on the page, and their floor area in world cells (inclusive).
export const ROOMS = [
  { id: 1, key: "front-desk", label: "Front desk", x0: 1, z0: 12, x1: 13, z1: 20 },
  { id: 2, key: "treatment-room", label: "Treatment room", x0: 15, z0: 12, x1: 24, z1: 20 },
  { id: 3, key: "medication-room", label: "Medication room", x0: 16, z0: 1, x1: 24, z1: 10 },
  { id: 4, key: "office", label: "Office", x0: 1, z0: 1, x1: 14, z1: 10 },
];

// Camera angles: the whole clinic, then each room (azimuth and elevation in degrees).
export const VIEWS = {
  clinic: { az: 42, el: 34 },
  1: { az: 34, el: 36 },
  2: { az: 50, el: 34 },
  3: { az: 46, el: 44 },
  4: { az: 34, el: 42 },
};

const wx = (i) => -0.5 + (i + 0.5) / 3; // fine cell centre to world
const wy = (j) => (j + 0.5) / 3;
const fb = (i) => -0.5 + i / 3; // fine boundary to world

// The pivots of the four small actions, in world units.
export const ACTS = {
  turn: [fb(18.5), fb(38.5)], // front desk: the figure turns to the phone
  recline: [fb(61), 6 / 3], // treatment chair: back and patient recline a notch (x, y)
  door: [fb(49), fb(10)], // fridge door hinge (x, z)
};

export function clinic() {
  const P = PAL;
  const vox = new Map();
  const objs = [];
  const plates = [];
  let cur = null;
  const begin = (name, room, phase, extra = {}) => { cur = { name, room, phase, i: objs.length, ...extra }; objs.push(cur); return cur; };
  const key = (x, y, z) => x + "," + y + "," + z;
  const put = (x, y, z, top, side = top, act = cur.act || 0) => vox.set(key(x, y, z), { i: x, j: y, k: z, top, side, room: cur.room, phase: cur.phase, obj: cur.i, fig: cur.fig || 0, act });
  const B = (x0, y0, z0, x1, y1, z1, top, side = top, act) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) put(x, y, z, top, side, act); };
  const del = (x0, y0, z0, x1, y1, z1) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) vox.delete(key(x, y, z)); };
  // A plate: world box [x0,x1] x [y0,y1] x [z0,z1]. mode: 0 slab, 1 floor, 2 wall, 3 trim.
  const plate = (x0, y0, z0, x1, y1, z1, top, side, room, mode, extra = {}) => plates.push({ c: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], s: [x1 - x0, y1 - y0, z1 - z0], top, side, room, mode, order: plates.length, ...extra });

  // ---------------- plates ----------------
  plate(-1.5, -0.7, -1.5, 26.5, -0.2, 22.5, P.brand, P.deep, 0, 0);
  plate(-0.5, -0.2, -0.5, 25.5, -0.01, 21.5, P.pale, P.pale, 0, 1);
  for (const r of ROOMS) plate(r.x0 - 0.5, -0.2, r.z0 - 0.5, r.x1 + 0.5, 0, r.z1 + 0.5, P.tile, P.pale, r.id, 1, { tiles: 1 });
  plate(1.5, 0, 13.5, 4.5, 0.04, 19.5, P.pale, P.pale, 1, 3); // waiting-area rug
  plate(5.5, 0, 19.6, 8.5, 0.04, 21.0, P.sky, P.sky, 1, 3); // entrance mat
  const wall = (x0, z0, x1, z1, h, y0 = 0) => plate(x0, y0, z0, x1, h, z1, P.deep, P.white, 0, 2);
  const T = 0.25;
  // North wall, with the office window.
  wall(-0.5, -T, 2.5, T, 8); wall(7.5, -T, 25.5, T, 8); wall(2.5, -T, 7.5, T, 2); wall(2.5, -T, 7.5, T, 8, 5);
  // West wall, with the front desk window.
  wall(-T, T, T, 13.5, 8); wall(-T, 18.5, T, 21.5, 8); wall(-T, 13.5, T, 18.5, 2); wall(-T, 13.5, T, 18.5, 8, 5);
  // Partitions, cut low so the rooms show; doors left open.
  wall(T, 11 - T, 3.5, 11 + T, 3); wall(5.5, 11 - T, 20.5, 11 + T, 3); wall(22.5, 11 - T, 25 - T, 11 + T, 3);
  wall(14 - T, 11 + T, 14 + T, 16.5, 3); wall(14 - T, 18.5, 14 + T, 21 - T, 3);
  wall(15 - T, T, 15 + T, 11 - T, 3);
  // The low front edge, with the entrance.
  wall(T, 21 - T, 5.5, 21 + T, 1); wall(8.5, 21 - T, 25 + T, 21 + T, 1);
  wall(25 - T, T, 25 + T, 21 - T, 1);
  // Sills read pale, and each window gets a slim frame and a mullion.
  const trim = (x0, y0, z0, x1, y1, z1, top = P.white, side = P.sky) => plate(x0, y0, z0, x1, y1, z1, top, side, 0, 3);
  plates.filter((p) => p.mode === 2 && Math.abs(p.c[1] - 1) < 0.01 && p.s[1] === 2).forEach((p) => (p.top = P.pale));
  const f = 0.12;
  trim(2.5, 2, -T - 0.06, 7.5, 2 + f, T + 0.06, P.white, P.sky); trim(2.5, 5 - f, -T - 0.06, 7.5, 5, T + 0.06);
  trim(2.5, 2, -T - 0.06, 2.5 + f, 5, T + 0.06); trim(7.5 - f, 2, -T - 0.06, 7.5, 5, T + 0.06); trim(5 - f / 2, 2, -0.05, 5 + f / 2, 5, 0.05);
  trim(-T - 0.06, 2, 13.5, T + 0.06, 2 + f, 18.5); trim(-T - 0.06, 5 - f, 13.5, T + 0.06, 5, 18.5);
  trim(-T - 0.06, 2, 13.5, T + 0.06, 5, 13.5 + f); trim(-T - 0.06, 2, 18.5 - f, T + 0.06, 5, 18.5); trim(-0.05, 2, 16 - f / 2, 0.05, 5, 16 + f / 2);
  // Door frames: a slim post either side of each opening, standing a little proud of the cut wall.
  for (const [x, z, along] of [[3.5, 11, "x"], [5.5, 11, "x"], [20.5, 11, "x"], [22.5, 11, "x"], [14, 16.5, "z"], [14, 18.5, "z"]]) {
    if (along === "x") trim(x - (x % 1 ? 0.06 : 0) - 0.06, 0, z - T - 0.05, x + 0.06, 3.35, z + T + 0.05, P.deep, P.white);
    else trim(x - T - 0.05, 0, z - 0.06, x + T + 0.05, 3.35, z + 0.06, P.deep, P.white);
  }
  // The mark, on the inside of the north wall: the brand square with the white plus.
  plate(7.5, 2.2, T, 12.5, 7.2, T + 0.1, P.brand, P.brand, 0, 3, { mark: 1 });
  plate(9.6, 3.0, T + 0.1, 10.4, 6.4, T + 0.16, P.white, P.white, 0, 3, { mark: 1 });
  plate(8.3, 4.3, T + 0.1, 11.7, 5.1, T + 0.16, P.white, P.white, 0, 3, { mark: 1 });
  // Each wall knows the rooms it bounds (a bit per room), so a room in focus keeps its own walls sharp.
  for (const p of plates) {
    p.mask = 0;
    if (p.mode < 2) continue;
    for (const r of ROOMS) {
      const ox = p.c[0] + p.s[0] / 2 >= r.x0 - 1.4 && p.c[0] - p.s[0] / 2 <= r.x1 + 1.4, oz = p.c[2] + p.s[2] / 2 >= r.z0 - 1.4 && p.c[2] - p.s[2] / 2 <= r.z1 + 1.4;
      if (ox && oz) p.mask += 1 << (r.id - 1);
    }
  }

  // ---------------- people: no faces; legs, torso, arms, neck, head. 16 fine cells tall (about 1.8 m) ----------------
  const figs = [];
  const person = (role, room, x, z, along, kind, act = 0) => {
    const ff = begin("person", room, 4, { fig: figs.length + 1, act });
    const staff = kind === "staff";
    const legs = staff ? P.deep : P.mid, body = staff ? P.brand : P.light, arm = staff ? P.brand : P.light, skin = P.white;
    // a: across the body (7 wide with arms), b: front to back (3 deep)
    const at = (a, y, b, top, side) => (along === "x" ? put(x + a, y, z + b, top, side) : put(x + b, y, z + a, top, side));
    for (const a of [1, 2, 4, 5]) for (let y = 0; y <= 5; y++) for (const b of [0, 1]) at(a, y, b + 0.0, legs, legs);
    for (let a = 1; a <= 5; a++) for (let y = 6; y <= 11; y++) for (let b = 0; b <= 2; b++) at(a, y, b, body, body);
    for (const a of [0, 6]) for (let y = 6; y <= 11; y++) at(a, y, 1, arm, arm);
    for (const a of [0, 6]) at(a, 5, 1, skin, P.sky);
    at(3, 12, 1, skin, P.sky);
    for (let a = 2; a <= 4; a++) for (let y = 13; y <= 15; y++) for (let b = 0; b <= 2; b++) at(a, y, b, skin, P.sky);
    const cx = along === "x" ? x + 3.5 : x + 1.5, cz = along === "x" ? z + 1.5 : z + 3.5;
    figs.push({ id: ff.fig, role, room, obj: ff.i, head: [fb(cx), 15 / 3 + 0.6, fb(cz)] });
    return ff;
  };

  // ---------------- front desk (fine x 3..41, z 36..62) ----------------
  const R1 = 1;
  begin("reception counter", R1, 3);
  B(10, 0, 46, 30, 8, 47, P.white, P.brand); // front panel
  B(9, 9, 45, 31, 9, 48, P.white, P.deep); // counter top, its edge drawn deep
  B(30, 0, 40, 31, 8, 45, P.white, P.brand); // return
  B(30, 9, 40, 31, 9, 44, P.white, P.deep);
  B(10, 6, 42, 29, 6, 45, P.white, P.sky); // work surface behind
  B(10, 0, 42, 11, 5, 45, P.sky, P.sky);
  begin("monitor", R1, 3);
  B(18, 7, 43, 21, 7, 44, P.ink, P.ink); B(19, 8, 43, 20, 8, 43, P.ink, P.ink); B(16, 9, 43, 23, 13, 43, P.ink, P.ink);
  B(17, 7, 45, 22, 7, 45, P.light, P.sky); // keyboard
  begin("phone", R1, 3);
  B(25, 7, 43, 27, 7, 44, P.deep, P.ink); B(25, 8, 43, 25, 8, 44, P.deep, P.ink); B(27, 8, 43, 27, 8, 44, P.deep, P.ink);
  begin("waiting chairs", R1, 3);
  for (const z0 of [45, 50, 55]) {
    B(5, 4, z0, 8, 4, z0 + 3, P.light, P.brand); B(4, 5, z0, 4, 10, z0 + 3, P.brand, P.brand);
    for (const [x, z] of [[5, z0], [8, z0], [5, z0 + 3], [8, z0 + 3]]) B(x, 0, z, x, 3, z, P.deep, P.deep);
  }
  begin("side table", R1, 3);
  B(4, 5, 60, 7, 5, 62, P.white, P.sky); B(5, 0, 61, 6, 4, 61, P.sky, P.sky); B(5, 6, 61, 5, 6, 61, P.light, P.light);
  const plantAt = (x, z, room) => {
    begin("plant", room, 3);
    B(x, 0, z, x + 2, 3, z + 2, P.white, P.sky);
    B(x + 1, 4, z + 1, x + 1, 7, z + 1, P.deep, P.deep);
    for (let dx = -1; dx <= 3; dx++) for (let dy = 7; dy <= 11; dy++) for (let dz = -1; dz <= 3; dz++) {
      const r = (dx - 1) ** 2 + ((dy - 9) * 1.2) ** 2 + (dz - 1) ** 2;
      if (r <= 5.2 && (dx * 7 + dy * 3 + dz * 5) % 4) put(x + dx, dy, z + dz, (dx + dz + dy) % 3 ? P.light : P.mid, (dx + dy) % 2 ? P.mid : P.brand);
    }
  };
  plantAt(37, 58, R1);
  person("front-desk", R1, 15, 37, "x", "staff", 1);
  person("patient", R1, 17, 52, "x", "patient");

  // ---------------- treatment room (fine x 45..74, z 36..62) ----------------
  const R2 = 2;
  begin("cabinet", R2, 3);
  B(46, 0, 37, 63, 8, 40, P.white, P.sky); B(46, 9, 37, 63, 9, 41, P.white, P.white);
  for (const x of [49, 55, 61]) put(x, 6, 41, P.deep, P.deep);
  B(48, 10, 38, 50, 11, 39, P.brand, P.brand); B(53, 10, 38, 53, 12, 38, P.light, P.light); B(58, 10, 38, 60, 10, 39, P.sky, P.sky);
  begin("treatment chair", R2, 3);
  B(55, 0, 50, 58, 1, 53, P.deep, P.ink); B(56, 2, 51, 57, 3, 52, P.deep, P.ink); // base and column
  B(48, 4, 49, 60, 5, 54, P.white, P.sky); // seat
  B(45, 2, 49, 47, 3, 54, P.white, P.sky); // footrest
  B(55, 7, 48, 60, 7, 48, P.white, P.steel); B(55, 7, 55, 60, 7, 55, P.white, P.steel); // arms
  B(59, 5, 48, 59, 6, 48, P.deep, P.deep); B(59, 5, 55, 59, 6, 55, P.deep, P.deep);
  B(61, 4, 49, 63, 5, 54, P.white, P.sky);
  B(61, 6, 49, 63, 15, 54, P.white, P.sky, 2); // back, reclines
  B(62, 16, 50, 63, 18, 53, P.sky, P.steel, 2); // headrest
  begin("lamp", R2, 3);
  B(68, 0, 40, 71, 0, 43, P.white, P.sky); B(69, 1, 41, 70, 21, 42, P.white, P.sky);
  B(62, 21, 41, 68, 21, 42, P.white, P.sky); B(61, 20, 41, 62, 21, 46, P.white, P.sky);
  B(59, 18, 45, 63, 19, 48, P.white, P.light);
  begin("stool", R2, 3);
  B(66, 0, 55, 68, 0, 57, P.deep, P.deep); B(67, 1, 56, 67, 3, 56, P.deep, P.deep); B(66, 4, 55, 68, 4, 57, P.brand, P.brand);
  plantAt(70, 58, R2);
  // The patient in the chair: legs along the seat, back and head against the rest (they recline with it).
  const sp = begin("person", R2, 4, { fig: 0 });
  sp.fig = figs.length + 1;
  for (const z of [50, 51, 52, 53]) { B(48, 6, z, 57, 7, z, P.mid, P.mid); }
  del(48, 6, 51, 57, 7, 52); B(48, 6, 50, 57, 7, 51, P.mid, P.mid); B(48, 6, 52, 57, 7, 53, P.mid, P.mid);
  B(58, 6, 49, 60, 12, 54, P.light, P.light, 2);
  B(57, 8, 48, 59, 8, 48, P.light, P.light); B(57, 8, 55, 59, 8, 55, P.light, P.light);
  B(59, 13, 51, 59, 13, 52, P.white, P.sky, 2);
  B(58, 14, 50, 60, 16, 53, P.white, P.sky, 2);
  for (const v of vox.values()) if (v.obj === sp.i) v.fig = sp.fig;
  figs.push({ id: sp.fig, role: "patient", room: R2, obj: sp.i, head: [fb(59.5), 17 / 3 + 0.6, fb(51.5)] });
  person("injector", R2, 49, 58, "x", "staff");

  // ---------------- medication room (fine x 48..74, z 3..32) ----------------
  const R3 = 3;
  begin("fridge", R3, 3);
  B(49, 0, 4, 54, 17, 8, P.white, P.sky);
  begin("fridge door", R3, 3, { act: 3 });
  B(49, 0, 9, 54, 17, 9, P.white, P.white);
  B(49, 12, 9, 54, 12, 9, P.white, P.sky); // the line between freezer and fridge
  B(53, 6, 10, 53, 10, 10, P.deep, P.deep); B(53, 14, 10, 53, 16, 10, P.deep, P.deep); // handles
  begin("shelves", R3, 3);
  B(58, 0, 4, 58, 20, 7, P.white, P.white); B(70, 0, 4, 70, 20, 7, P.white, P.white);
  for (const y of [6, 13, 20]) B(59, y, 4, 69, y, 7, P.white, P.sky);
  const boxes = [[60, 7, 2, 2, P.brand], [63, 7, 1, 3, P.light], [65, 7, 2, 1, P.sky], [68, 7, 1, 2, P.deep], [59, 14, 2, 1, P.sky], [62, 14, 1, 2, P.brand], [64, 14, 3, 1, P.light], [68, 14, 1, 3, P.brand], [60, 0, 3, 3, P.light], [65, 0, 3, 4, P.sky]];
  for (const [x, y, w, h, c] of boxes) B(x, y, 5, x + w - 1, y + h - 1, 6, c, c);
  begin("counter", R3, 3);
  B(69, 0, 12, 74, 8, 29, P.white, P.sky); B(68, 9, 11, 74, 9, 30, P.white, P.deep);
  for (const z of [16, 22, 27]) put(68, 6, z, P.deep, P.deep);
  begin("sharps box", R3, 3);
  B(71, 10, 25, 73, 12, 27, P.white, P.white); B(71, 13, 25, 73, 13, 27, P.deep, P.deep); B(71, 11, 28, 73, 11, 28, P.brand, P.brand);
  begin("trays", R3, 3);
  B(70, 10, 13, 73, 10, 18, P.light, P.sky); put(71, 11, 14, P.brand, P.brand); put(72, 11, 16, P.deep, P.deep); put(71, 11, 17, P.brand, P.brand);
  begin("cabinet", R3, 3);
  B(49, 0, 18, 51, 9, 29, P.white, P.sky);
  put(52, 6, 21, P.deep, P.deep); put(52, 6, 26, P.deep, P.deep);
  person("nurse", R3, 61, 14, "z", "staff");

  // ---------------- office (fine x 3..44, z 3..32) ----------------
  const R4 = 4;
  begin("desk", R4, 3);
  B(12, 7, 11, 27, 7, 17, P.white, P.sky); B(12, 0, 11, 13, 6, 17, P.sky, P.sky); B(26, 0, 11, 27, 6, 17, P.sky, P.sky);
  const mon = begin("monitor", R4, 3);
  B(18, 8, 12, 21, 8, 14, P.ink, P.ink); B(19, 9, 12, 20, 9, 12, P.ink, P.ink); B(15, 10, 12, 24, 16, 12, P.ink, P.ink);
  B(16, 8, 15, 23, 8, 16, P.light, P.sky); put(25, 8, 15, P.white, P.sky);
  // Three rows of pixels on the screen fill in once, the first time the office is in focus.
  let ord = 0;
  for (const [y, n] of [[15, 7], [13, 5], [11, 6]]) for (let i = 0; i < n; i++) { const v = vox.get(key(16 + i, y, 12)); v.act = 4; v.ord = ord++; v.lit = y === 15 ? P.light : P.sky; }
  begin("desk chair", R4, 3);
  B(17, 0, 21, 22, 0, 21, P.deep, P.deep); B(19, 0, 18, 20, 0, 24, P.deep, P.deep); B(19, 1, 21, 20, 3, 21, P.deep, P.deep);
  B(17, 4, 19, 22, 4, 23, P.light, P.brand); B(17, 5, 23, 22, 10, 23, P.brand, P.brand);
  begin("bookshelf", R4, 3);
  B(3, 0, 6, 6, 20, 23, P.white, P.white); del(5, 1, 7, 6, 5, 22); del(5, 7, 7, 6, 12, 22); del(5, 14, 7, 6, 19, 22);
  const books = [P.brand, P.light, P.deep, P.sky, P.mid];
  for (const [y0, y1] of [[1, 5], [7, 12], [14, 19]]) for (let z = 7; z <= 22; z++) { const h = y0 + 2 + ((z * 7 + y0) % 3); if ((z + y0) % 6 === 0) continue; B(5, y0, z, 5, Math.min(y1, h), z, books[(z + y0) % 5], books[(z * 3 + y0) % 5]); }
  begin("files", R4, 3);
  B(38, 0, 3, 44, 9, 5, P.white, P.sky); for (const y of [3, 6, 9]) put(41, y - 1, 6, P.deep, P.deep);
  begin("table", R4, 3);
  B(31, 7, 17, 39, 7, 25, P.white, P.sky); del(31, 7, 17, 31, 7, 17); del(39, 7, 17, 39, 7, 17); del(31, 7, 25, 31, 7, 25); del(39, 7, 25, 39, 7, 25);
  B(34, 0, 20, 36, 6, 22, P.sky, P.sky);
  begin("chairs", R4, 3);
  B(41, 4, 19, 43, 4, 23, P.light, P.brand); B(43, 5, 19, 43, 10, 23, P.brand, P.brand);
  for (const [x, z] of [[41, 19], [41, 23], [43, 19], [43, 23]]) B(x, 0, z, x, 3, z, P.deep, P.deep);
  plantAt(40, 28, R4);
  person("manager", R4, 22, 26, "x", "staff");
  person("owner", R4, 31, 27, "x", "patient");

  // ---------------- out: hollow voxels dropped, occlusion and build layers added ----------------
  const has = (i, j, k) => vox.has(key(i, j, k));
  const out = [];
  const layers = new Map();
  for (const v of vox.values()) { const L = layers.get(v.obj) || [1e9, -1e9]; L[0] = Math.min(L[0], v.j); L[1] = Math.max(L[1], v.j); layers.set(v.obj, L); }
  for (const v of vox.values()) {
    if (has(v.i + 1, v.j, v.k) && has(v.i - 1, v.j, v.k) && has(v.i, v.j + 1, v.k) && has(v.i, v.j - 1, v.k) && has(v.i, v.j, v.k + 1) && has(v.i, v.j, v.k - 1)) continue;
    let n = 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (has(v.i + dx, v.j + 1, v.k + dz)) n++;
    const L = layers.get(v.obj);
    out.push({ x: wx(v.i), y: wy(v.j), z: wx(v.k), top: v.top, side: v.side, room: v.room, phase: v.phase, obj: v.obj, fig: v.fig, act: v.act || 0, ord: v.ord || 0, lit: v.lit, ao: Math.min(0.16, n * 0.05) + (v.j === 0 ? 0 : 0), layer: (v.j - L[0]) / Math.max(1, L[1] - L[0] + 1) });
  }
  // Hit boxes for the people.
  for (const f of figs) {
    const vs = out.filter((v) => v.fig === f.id);
    f.box = vs.reduce((b, v) => [Math.min(b[0], v.x - 0.17), Math.min(b[1], v.y - 0.17), Math.min(b[2], v.z - 0.17), Math.max(b[3], v.x + 0.17), Math.max(b[4], v.y + 0.17), Math.max(b[5], v.z + 0.17)], [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]);
  }
  return { vox: out, plates, objs, figs };
}
