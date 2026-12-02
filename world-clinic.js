// The clinic, built from pixels: a hand-made model for /lab/clinic/.
// World units: one unit is about 34 cm; x runs east, z runs south (toward the viewer), y is up; the floor top is y = 0.
// Large flat things (slab, floors, walls, trims) are plates: one box each, any size. Everything else is voxels on a
// fine grid, three to a world unit (about 11 cm), so furniture and people have real silhouettes. Fine cell i spans
// world [-0.5 + i/3, -0.5 + (i+1)/3] in x and z, and [j/3, (j+1)/3] in y. Things hung on a wall sit in the fine cell
// that touches its inner face: k = 2 on the north wall, i = 2 on the west wall.

export const PAL = {
  deep: 0x0f2db0, brand: 0x2358f2, mid: 0x5a8bff, light: 0x86b4ff, sky: 0xc4d7ff, pale: 0xe3eafb,
  tile: 0xf1f5fd, tile2: 0xe9effb, white: 0xffffff, ink: 0x14205a, steel: 0x9fb3e6, scrub: 0x3f74f7, navy: 0x1b3a9e,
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
  1: { az: 32, el: 38 },
  2: { az: 48, el: 36 },
  3: { az: 40, el: 40 },
  4: { az: 30, el: 40 },
};

const wx = (i) => -0.5 + (i + 0.5) / 3; // fine cell centre to world
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const wy = (j) => (j + 0.5) / 3;
const fb = (i) => -0.5 + i / 3; // fine boundary to world

// The pivots of the small actions, in world units.
export const ACTS = {
  turn: [fb(18.5), fb(38.5)], // front desk: the receptionist turns to the phone
  recline: [fb(61), 6 / 3], // treatment chair: back and patient recline a notch (x, y)
  door: [fb(49), fb(10)], // fridge door hinge (x, z): it opens the first time the room is in focus
  ajar: [fb(69), 11], // the door between the treatment and medication rooms, left ajar
};

export function clinic() {
  const P = PAL;
  const vox = new Map();
  // Half-size voxels (six to a world unit) for heads, hands and feet, so people have rounder silhouettes.
  const vox2 = new Map();
  const objs = [];
  const plates = [];
  let cur = null;
  const begin = (name, room, phase, extra = {}) => { cur = { name, room, phase, i: objs.length, ...extra }; objs.push(cur); return cur; };
  const key = (x, y, z) => x + "," + y + "," + z;
  const put = (x, y, z, top, side = top, act = cur.act || 0) => vox.set(key(x, y, z), { i: x, j: y, k: z, top, side, room: cur.room, phase: cur.phase, obj: cur.i, fig: cur.fig || 0, act });
  const put2 = (x, y, z, top, side = top) => vox2.set(key(x, y, z), { i: x, j: y, k: z, top, side, room: cur.room, phase: cur.phase, obj: cur.i, fig: cur.fig || 0, act: cur.act || 0 });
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
  // Baseboards: a slim pale band where each inside wall meets the floor.
  const bb = 0.22, bt = 0.05;
  for (const p of plates.filter((q) => q.mode === 2 && q.s[1] >= 1.9 && q.c[1] - q.s[1] / 2 < 0.01)) {
    const alongX = p.s[0] > p.s[2], x0 = p.c[0] - p.s[0] / 2, x1 = p.c[0] + p.s[0] / 2, z0 = p.c[2] - p.s[2] / 2, z1 = p.c[2] + p.s[2] / 2;
    const north = Math.abs(p.c[2]) < 0.3, west = Math.abs(p.c[0]) < 0.3;
    if (alongX) { if (!north) plate(x0, 0, z0 - bt, x1, bb, z0, P.white, P.sky, 0, 3); plate(x0, 0, z1, x1, bb, z1 + bt, P.white, P.sky, 0, 3); }
    else { if (!west) plate(x0 - bt, 0, z0, x0, bb, z1, P.white, P.sky, 0, 3); plate(x1, 0, z0, x1 + bt, bb, z1, P.white, P.sky, 0, 3); }
  }
  // Sills read pale, and each window gets a slim frame, a mullion and a sill inside.
  const trim = (x0, y0, z0, x1, y1, z1, top = P.white, side = P.sky) => plate(x0, y0, z0, x1, y1, z1, top, side, 0, 3);
  plates.filter((p) => p.mode === 2 && Math.abs(p.c[1] - 1) < 0.01 && p.s[1] === 2).forEach((p) => (p.top = P.pale));
  const f = 0.12;
  trim(2.5, 2, -T - 0.06, 7.5, 2 + f, T + 0.06, P.white, P.sky); trim(2.5, 5 - f, -T - 0.06, 7.5, 5, T + 0.06);
  trim(2.5, 2, -T - 0.06, 2.5 + f, 5, T + 0.06); trim(7.5 - f, 2, -T - 0.06, 7.5, 5, T + 0.06); trim(5 - f / 2, 2, -0.05, 5 + f / 2, 5, 0.05);
  trim(2.35, 1.9, T, 7.65, 2.06, T + 0.4, P.white, P.sky);
  trim(-T - 0.06, 2, 13.5, T + 0.06, 2 + f, 18.5); trim(-T - 0.06, 5 - f, 13.5, T + 0.06, 5, 18.5);
  trim(-T - 0.06, 2, 13.5, T + 0.06, 5, 13.5 + f); trim(-T - 0.06, 2, 18.5 - f, T + 0.06, 5, 18.5); trim(-0.05, 2, 16 - f / 2, 0.05, 5, 16 + f / 2);
  trim(T, 1.9, 13.35, T + 0.4, 2.06, 18.65, P.white, P.sky);
  // Door frames: a slim post either side of each opening, standing a little proud of the cut wall.
  for (const [x, z, along] of [[3.5, 11, "x"], [5.5, 11, "x"], [20.5, 11, "x"], [22.5, 11, "x"], [14, 16.5, "z"], [14, 18.5, "z"]]) {
    if (along === "x") trim(x - (x % 1 ? 0.06 : 0) - 0.06, 0, z - T - 0.05, x + 0.06, 3.35, z + T + 0.05, P.deep, P.white);
    else trim(x - T - 0.05, 0, z - 0.06, x + T + 0.05, 3.35, z + 0.06, P.deep, P.white);
  }
  // The mark, on the inside of the north wall: the brand square with the white plus.
  plate(7.5, 2.2, T, 12.5, 7.2, T + 0.1, P.brand, P.brand, 0, 3, { mark: 1 });
  plate(9.6, 3.0, T + 0.1, 10.4, 6.4, T + 0.16, P.white, P.white, 0, 3, { mark: 1 });
  plate(8.3, 4.3, T + 0.1, 11.7, 5.1, T + 0.16, P.white, P.white, 0, 3, { mark: 1 });
  // Each wall knows the rooms it bounds (a bit per room), so a room in focus keeps its own walls.
  for (const p of plates) {
    p.mask = 0;
    if (p.mode < 2) continue;
    for (const r of ROOMS) {
      const ox = p.c[0] + p.s[0] / 2 >= r.x0 - 1.4 && p.c[0] - p.s[0] / 2 <= r.x1 + 1.4, oz = p.c[2] + p.s[2] / 2 >= r.z0 - 1.4 && p.c[2] - p.s[2] / 2 <= r.z1 + 1.4;
      if (ox && oz) p.mask += 1 << (r.id - 1);
    }
  }

  // ---------------- people: no faces. Each one posed for the work they do ----------------
  // Local frame in fine cells: a runs across the body (0..6 with the arms at 0 and 6), b front to back (the front is +b;
  // the body is b 0..2, a seated person's thighs reach to b 4), y up. face: +1 when +b points along +x or +z. Body,
  // legs and arms are fine voxels; the head, hands and feet are half-size voxels (a2, y2, b2 in half cells).
  // pose: { sit: seat height in fine cells (0 = standing), left, right: "down" | "fwd" | "lap" | "side" | "ear" | "clip", headset }
  const figs = [];
  const person = (role, room, x, z, along, face, look, pose = {}) => {
    const ff = begin("person", room, 4, { fig: figs.length + 1, act: pose.act || 0 });
    const { top, legs, hair, shoes = P.ink, longHair = false, short = false, coat = false, bun = false, shirt = 0 } = look;
    const skin = P.white, skinS = P.sky;
    const at = (a, y, b, c, s = c) => { const bb = face > 0 ? b : 2 - b; return along === "x" ? put(x + a, y, z + bb, c, s) : put(x + bb, y, z + a, c, s); };
    const at2 = (a, y, b, c, s = c) => { const bb = face > 0 ? b : 5 - b; return along === "x" ? put2(2 * x + a, y, 2 * z + bb, c, s) : put2(2 * x + bb, y, 2 * z + a, c, s); };
    const box = (a0, y0, b0, a1, y1, b1, c, s = c) => { for (let a = a0; a <= a1; a++) for (let y = y0; y <= y1; y++) for (let b = b0; b <= b1; b++) at(a, y, b, c, s); };
    const box2 = (a0, y0, b0, a1, y1, b1, c, s = c) => { for (let a = a0; a <= a1; a++) for (let y = y0; y <= y1; y++) for (let b = b0; b <= b1; b++) at2(a, y, b, c, s); };
    const del1 = (a, y, b) => { const bb = face > 0 ? b : 2 - b; vox.delete(along === "x" ? key(x + a, y, z + bb) : key(x + bb, y, z + a)); };
    const del2 = (a, y, b) => { const bb = face > 0 ? b : 5 - b; vox2.delete(along === "x" ? key(2 * x + a, y, 2 * z + bb) : key(2 * x + bb, y, 2 * z + a)); };
    const sit = pose.sit || 0;
    // Legs and shoes. Feet are rounded at the toe.
    const shoe = (y2, b0) => { for (const [a0, a1] of [[2, 5], [8, 11]]) { box2(a0, y2, b0, a1, y2 + 1, b0 + 4, shoes); del2(a0, y2 + 1, b0 + 4); del2(a1, y2 + 1, b0 + 4); } };
    let yS;
    if (!sit) {
      shoe(0, 1);
      box(1, 1, 0, 2, 5, 1, legs); box(4, 1, 0, 5, 5, 1, legs); box(1, 6, 0, 5, 7, 1, legs);
      box(1, 8, 0, 5, 12, 2, top);
      // A long white coat: it hangs to the knee, wider than the legs, open at the front over the scrubs.
      if (coat) { box(1, 4, 0, 5, 7, 2, P.white); box(3, 9, 2, 3, 12, 2, coat); box(3, 4, 2, 3, 7, 2, coat); }
      yS = 12;
    } else {
      // Seated: thighs forward along the seat, shins down, feet flat on the floor.
      box(1, sit, 0, 5, sit + 1, 1, legs); box(1, sit, 2, 2, sit + 1, 4, legs); box(4, sit, 2, 5, sit + 1, 4, legs);
      box(1, 1, 3, 2, sit - 1, 4, legs); box(4, 1, 3, 5, sit - 1, 4, legs);
      shoe(0, 6);
      box(1, sit + 2, 0, 5, sit + 6, 2, top);
      yS = sit + 6;
    }
    // A shirt showing at the front of a jacket.
    if (shirt) box(3, yS - 3, 2, 3, yS, 2, shirt);
    // Shoulders rounded: the top corners of the top step in.
    for (const a of [1, 5]) for (const b of [0, 2]) del1(a, yS, b);
    // Arms: the sleeve from the shoulder, then the forearm (skin when the sleeves are short), then the hand.
    const sleeve = (n) => (short && n > 1 ? [skin, skinS] : [top, top]);
    const arm = (side, kind) => {
      const a = side ? 6 : 0, out = side ? 1 : -1, h0 = side ? 12 : 0;
      const [fc, fs] = sleeve(2);
      if (kind === "down") { box(a, yS - 1, 1, a, yS, 1, top); box(a, yS - 3, 1, a, yS - 2, 1, fc, fs); box2(h0, 2 * (yS - 3) - 2, 2, h0 + 1, 2 * (yS - 3) - 1, 3, skin, skinS); }
      else if (kind === "fwd" || kind === "lap" || kind === "read") {
        const yf = kind === "lap" ? sit + 2 : kind === "read" ? yS - 2 : yS - 3;
        box(a, yf + 1, 1, a, yS, 1, top); box(a, yf, 1, a, yf, 3, fc, fs); box2(h0, 2 * yf, 8, h0 + 1, 2 * yf + 1, 9, skin, skinS);
      } else if (kind === "side") {
        // Reaching out to the side at waist height: the forearm points away from the body.
        box(a, yS - 2, 1, a, yS, 1, top); box(a + out, yS - 3, 1, a + out * 2, yS - 3, 1, fc, fs);
        box2(side ? 18 : -6, 2 * (yS - 3), 2, side ? 19 : -5, 2 * (yS - 3) + 1, 3, skin, skinS);
      } else if (kind === "reach") {
        box(a, yS - 1, 1, a, yS, 1, top); box(a + out, yS - 1, 1, a + out, yS - 1, 1, fc, fs);
        box2(side ? 16 : -4, 2 * (yS - 1), 2, side ? 17 : -3, 2 * (yS - 1) + 1, 3, skin, skinS);
      } else if (kind === "ear") {
        // The hand up at the headset: elbow out, forearm up beside the head.
        box(a, yS - 1, 1, a, yS + 1, 1, top);
        box2(side ? 10 : 2, 2 * yS + 4, 2, side ? 11 : 3, 2 * yS + 7, 3, fc, fs);
        box2(side ? 9 : 4, 2 * yS + 7, 2, side ? 9 : 4, 2 * yS + 8, 3, skin, skinS);
      } else if (kind === "clip") {
        box(a, yS - 2, 1, a, yS, 1, top); box(a, yS - 3, 1, a, yS - 3, 2, fc, fs);
        box2(side ? 10 : 2, 2 * (yS - 3), 6, side ? 11 : 3, 2 * (yS - 3) + 1, 7, skin, skinS);
      }
    };
    arm(0, pose.left || "down"); arm(1, pose.right || "down");
    if (pose.left === "read") {
      // A magazine held open in both hands: pages toward the reader, the brand cover with a white masthead outward.
      const y0 = 2 * (yS - 2) + 1;
      box2(3, y0, 9, 10, y0 + 6, 9, P.white, P.sky); box2(3, y0, 10, 10, y0 + 6, 10, P.brand, P.deep); box2(4, y0 + 5, 11, 9, y0 + 5, 11, P.white, P.white);
    }
    if (pose.syringe) {
      // A syringe upright in the working hand: white barrel, brand plunger.
      const yf = 2 * (yS - 3), side = pose.right === "side", ha = side ? 19 : 12, hb = side ? 2 : 9;
      box2(ha, yf + 2, hb, ha, yf + 6, hb, P.white, P.sky); box2(ha, yf + 7, hb, ha, yf + 7, hb, P.brand, P.brand); box2(ha, yf - 1, hb, ha, yf - 1, hb, P.steel, P.steel);
    }
    if (pose.left === "clip" || pose.right === "clip") {
      // A clipboard held in both hands, tipped up toward the reader: white sheet, a deep clip at the far edge.
      const yc = 2 * (yS - 3) + 2;
      box2(4, yc, 6, 9, yc, 8, P.white, P.sky); box2(4, yc + 1, 9, 9, yc + 1, 9, P.white, P.sky);
      box2(6, yc + 2, 9, 7, yc + 2, 9, P.deep, P.deep); box2(5, yc, 7, 8, yc, 7, P.light, P.sky);
    }
    // Neck and head: a rounded block of half voxels, hair on top and at the back.
    at(3, yS + 1, 1, skin, skinS);
    const h = 2 * yS + 4;
    box2(5, h, 1, 8, h + 4, 4, skin, skinS);
    box2(5, h + 4, 1, 8, h + 4, 4, hair); box2(5, h + 1, 1, 8, h + 4, 1, hair); box2(5, h + 3, 2, 5, h + 4, 3, hair); box2(8, h + 3, 2, 8, h + 4, 3, hair);
    if (longHair) { box2(5, h - 3, 0, 8, h + 3, 0, hair); box2(5, h + 1, 2, 5, h + 2, 2, hair); box2(8, h + 1, 2, 8, h + 2, 2, hair); }
    for (const a of [5, 8]) for (const b of [1, 4]) for (const y of [h, h + 4]) del2(a, y, b);
    if (bun) { box2(6, h + 2, 0, 7, h + 3, 0, hair); }
    if (pose.headset) {
      // A white band over the hair, a deep earpiece, and the microphone boom out to the mouth: readable from far off.
      const e = side2(pose.headset), inward = e < 6 ? 1 : -1;
      box2(5, h + 5, 2, 8, h + 5, 2, P.white, P.sky); box2(e, h + 2, 2, e, h + 4, 3, P.deep, P.deep);
      box2(e, h + 1, 4, e, h + 1, 5, P.white, P.sky); box2(e + inward, h + 1, 6, e + 2 * inward, h + 1, 6, P.white, P.sky);
    }
    const cx = along === "x" ? x + 3.5 : x + 1.5, cz = along === "x" ? z + 1.5 : z + 3.5;
    // They walk in toward the way they face.
    const step = (along === "x" ? 2 : 1) * face;
    figs.push({ id: ff.fig, role, room, obj: ff.i, step, head: [fb(cx), (h + 5) / 6 + 0.6, fb(cz)] });
    return ff;
  };
  // The headset's earpiece sits on the side of the head away from the raised hand.
  const side2 = (s) => (s === "left" ? 4 : 9);
  const NURSE = { top: P.scrub, legs: P.navy, hair: P.deep, short: true, longHair: true };

  // ---------------- front desk (fine x 3..41, z 36..62) ----------------
  const R1 = 1;
  begin("reception counter", R1, 3);
  B(10, 0, 46, 30, 8, 47, P.white, P.brand); // front panel
  B(9, 9, 45, 31, 9, 48, P.white, P.deep); // counter top, its edge drawn deep
  B(30, 0, 40, 31, 8, 45, P.white, P.brand); // return
  B(30, 9, 40, 31, 9, 44, P.white, P.deep);
  B(10, 6, 42, 29, 6, 45, P.white, P.sky); // work surface behind
  B(10, 0, 42, 11, 5, 45, P.sky, P.sky);
  B(10, 0, 48, 30, 0, 48, P.sky, P.sky); // kick plate
  begin("monitor", R1, 3);
  B(13, 7, 43, 16, 7, 44, P.ink, P.ink); B(14, 8, 43, 15, 8, 43, P.ink, P.ink); B(11, 9, 43, 18, 13, 43, P.ink, P.ink);
  B(13, 7, 45, 18, 7, 45, P.light, P.sky); // keyboard
  begin("phone", R1, 3, { pin: "phone" });
  B(26, 7, 43, 28, 7, 44, P.deep, P.ink); B(26, 8, 43, 26, 8, 44, P.deep, P.ink); B(28, 8, 43, 28, 8, 44, P.deep, P.ink);
  begin("papers", R1, 3);
  B(12, 10, 46, 14, 10, 47, P.white, P.sky); put(28, 10, 46, P.brand, P.deep); put(28, 11, 46, P.light, P.light);
  begin("waiting chairs", R1, 3, { pin: "waiting" });
  for (const z0 of [45, 50, 55]) {
    B(5, 4, z0, 8, 4, z0 + 3, P.white, P.sky); B(4, 5, z0, 4, 10, z0 + 3, P.sky, P.light);
    if (z0 !== 50) { B(5, 6, z0, 7, 6, z0, P.deep, P.deep); B(5, 6, z0 + 3, 7, 6, z0 + 3, P.deep, P.deep); } // arms (the middle chair is taken)
    for (const [x, z] of [[5, z0], [8, z0], [5, z0 + 3], [8, z0 + 3]]) B(x, 0, z, x, 3, z, P.deep, P.deep);
  }
  begin("side table", R1, 3);
  B(4, 5, 60, 7, 5, 62, P.white, P.sky); B(5, 0, 61, 6, 4, 61, P.sky, P.sky); B(5, 6, 61, 5, 6, 61, P.light, P.light); B(6, 6, 60, 7, 6, 61, P.white, P.sky);
  begin("coat hooks", R1, 3);
  for (const k of [58, 61]) { put(2, 16, k, P.deep, P.deep); put(3, 16, k, P.deep, P.deep); }
  B(2, 10, 58, 3, 15, 59, P.light, P.mid); B(2, 9, 58, 2, 9, 58, P.light, P.mid);
  B(2, 11, 61, 3, 15, 62, P.navy, P.deep);
  const plantAt = (x, z, room) => {
    begin("plant", room, 3);
    B(x, 0, z, x + 2, 3, z + 2, P.white, P.sky); B(x, 3, z, x + 2, 3, z + 2, P.navy, P.white);
    B(x + 1, 4, z + 1, x + 1, 7, z + 1, P.deep, P.deep);
    for (let dx = -1; dx <= 3; dx++) for (let dy = 7; dy <= 11; dy++) for (let dz = -1; dz <= 3; dz++) {
      const r = (dx - 1) ** 2 + ((dy - 9) * 1.2) ** 2 + (dz - 1) ** 2;
      if (r <= 5.2 && (dx * 7 + dy * 3 + dz * 5) % 4) put(x + dx, dy, z + dz, (dx + dz + dy) % 3 ? P.light : P.mid, (dx + dy) % 2 ? P.mid : P.brand);
    }
  };
  plantAt(37, 58, R1);
  begin("desk chair", R1, 3);
  // A tall counter chair (the counter is high), so the receptionist sits up above it and is seen from the door.
  B(19, 6, 39, 23, 6, 41, P.light, P.brand); B(19, 7, 38, 23, 11, 38, P.brand, P.brand); B(20, 12, 38, 22, 12, 38, P.brand, P.brand);
  B(21, 1, 40, 21, 5, 40, P.steel, P.steel); B(19, 0, 40, 23, 0, 40, P.deep, P.deep); B(21, 0, 38, 21, 0, 42, P.deep, P.deep);
  B(20, 3, 39, 22, 3, 39, P.steel, P.steel); B(20, 3, 41, 22, 3, 41, P.steel, P.steel); // the foot ring
  // The receptionist, seated up at the counter, one hand on the headset and one at the keyboard.
  person("front-desk", R1, 18, 39, "x", 1, { top: P.brand, legs: P.navy, hair: P.deep }, { sit: 7, left: "fwd", right: "ear", headset: "right" }).pin = "receptionist";
  // A patient waiting in the middle chair, reading a magazine.
  person("patient", R1, 5, 48, "z", 1, { top: P.mid, legs: P.navy, hair: P.deep }, { sit: 5, left: "read", right: "read" });

  // ---------------- treatment room (fine x 45..74, z 36..62) ----------------
  const R2 = 2;
  begin("cabinet", R2, 3, { pin: "sheets" });
  B(46, 0, 37, 63, 8, 40, P.white, P.sky); B(46, 9, 37, 63, 9, 41, P.white, P.white);
  for (const x of [49, 55, 61]) { put(x, 6, 41, P.deep, P.deep); B(x - 2, 1, 41, x + 2, 1, 41, P.sky, P.sky); }
  B(48, 10, 38, 50, 11, 39, P.brand, P.brand); B(53, 10, 38, 53, 12, 38, P.light, P.light); B(54, 10, 38, 54, 11, 38, P.white, P.sky); B(58, 10, 38, 60, 10, 39, P.sky, P.sky);
  begin("treatment chair", R2, 3, { pin: "chair" });
  B(54, 0, 50, 59, 0, 53, P.ink, P.ink); del(54, 0, 50, 54, 0, 50); del(59, 0, 50, 59, 0, 50); del(54, 0, 53, 54, 0, 53); del(59, 0, 53, 59, 0, 53); // base
  B(56, 1, 51, 57, 3, 52, P.steel, P.steel); // column
  B(48, 4, 49, 60, 4, 54, P.white, P.steel); B(49, 5, 50, 59, 5, 53, P.white, P.sky); // seat and cushion
  B(47, 3, 49, 47, 4, 54, P.white, P.steel); B(46, 2, 49, 46, 3, 54, P.white, P.steel); B(45, 1, 49, 45, 2, 54, P.white, P.steel); // the foot section, sloping down
  B(54, 7, 48, 60, 7, 48, P.light, P.steel); B(54, 7, 55, 60, 7, 55, P.light, P.steel); // armrests
  B(59, 5, 48, 59, 6, 48, P.deep, P.deep); B(59, 5, 55, 59, 6, 55, P.deep, P.deep); B(55, 5, 48, 55, 6, 48, P.deep, P.deep); B(55, 5, 55, 55, 6, 55, P.deep, P.deep);
  B(61, 4, 49, 63, 5, 54, P.white, P.steel);
  B(61, 6, 49, 63, 15, 54, P.white, P.sky, 2); // back, reclines
  B(62, 16, 50, 63, 18, 53, P.sky, P.steel, 2); // headrest
  begin("lamp", R2, 3);
  B(68, 0, 40, 71, 0, 43, P.white, P.sky); B(69, 1, 41, 70, 21, 42, P.white, P.sky);
  B(62, 21, 41, 68, 21, 42, P.white, P.sky); B(61, 20, 41, 62, 21, 46, P.white, P.sky);
  B(59, 18, 45, 63, 19, 48, P.white, P.light);
  begin("stool", R2, 3);
  B(46, 0, 58, 52, 0, 58, P.deep, P.deep); B(49, 0, 55, 49, 0, 61, P.deep, P.deep); // the star base
  for (const [x, z] of [[46, 58], [52, 58], [49, 55], [49, 61]]) put(x, 0, z, P.ink, P.ink); // casters
  B(49, 1, 58, 49, 3, 58, P.steel, P.steel); // gas column
  B(47, 4, 56, 51, 4, 60, P.brand, P.deep); del(47, 4, 56, 47, 4, 56); del(51, 4, 56, 51, 4, 56); del(47, 4, 60, 47, 4, 60); del(51, 4, 60, 51, 4, 60);
  // The tray cart, beside the chair, within the injector's reach.
  begin("cart", R2, 3);
  B(65, 0, 57, 68, 0, 60, P.deep, P.deep); for (const [x, z] of [[65, 57], [68, 57], [65, 60], [68, 60]]) B(x, 1, z, x, 7, z, P.steel, P.steel);
  B(65, 4, 57, 68, 4, 60, P.white, P.sky); B(65, 8, 57, 68, 8, 60, P.white, P.sky);
  put(68, 9, 60, P.white, P.sky); put(68, 10, 60, P.brand, P.brand); put(67, 9, 59, P.light, P.light); put(67, 5, 58, P.sky, P.sky);
  plantAt(71, 44, R2);
  // The patient in the chair: legs along the seat, back and head against the rest (they recline with it).
  const sp = begin("person", R2, 4, { fig: 0 });
  sp.fig = figs.length + 1;
  B(48, 6, 50, 57, 7, 51, P.mid, P.mid); B(48, 6, 52, 57, 7, 53, P.mid, P.mid);
  B(47, 6, 50, 47, 8, 51, P.ink, P.ink); B(47, 6, 52, 47, 8, 53, P.ink, P.ink); // shoes
  B(58, 6, 49, 60, 12, 54, P.light, P.light, 2);
  B(57, 8, 48, 59, 8, 48, P.white, P.sky); B(57, 8, 55, 59, 8, 55, P.white, P.sky); // hands on the armrests
  B(59, 13, 51, 59, 13, 52, P.white, P.sky, 2);
  B(58, 14, 50, 60, 16, 53, P.white, P.sky, 2);
  B(61, 14, 50, 61, 17, 53, P.deep, P.deep, 2); B(58, 17, 50, 60, 17, 53, P.deep, P.deep, 2); // hair
  for (const v of vox.values()) if (v.obj === sp.i) v.fig = sp.fig;
  figs.push({ id: sp.fig, role: "patient", room: R2, obj: sp.i, step: 0, head: [fb(59.5), 17 / 3 + 0.6, fb(51.5)] });
  // The injector, in a long white coat over the scrubs, standing at the chair, facing the patient, a syringe up in the
  // hand held out toward the tray.
  person("injector", R2, 57, 57, "x", -1, { top: P.white, legs: P.navy, hair: P.ink, coat: P.scrub }, { right: "side", syringe: 1 }).pin = "injector";
  // The door to the medication room, left ajar into this room, with its handle.
  begin("door", R2, 3, { act: 5 });
  B(63, 0, 34, 68, 7, 34, P.white, P.sky); B(63, 8, 34, 68, 8, 34, P.sky, P.sky);
  put(64, 3, 33, P.deep, P.deep); put(64, 3, 35, P.deep, P.deep);

  // ---------------- medication room (fine x 48..74, z 3..32) ----------------
  const R3 = 3;
  begin("fridge", R3, 3, { pin: "fridge" });
  B(49, 0, 4, 54, 17, 8, P.white, P.sky);
  del(50, 1, 5, 53, 11, 8); del(50, 13, 5, 53, 16, 8); // hollow: shelves show when the door opens
  B(50, 1, 5, 53, 11, 5, P.pale, P.pale); B(50, 13, 5, 53, 16, 5, P.pale, P.pale);
  B(50, 4, 6, 53, 4, 8, P.sky, P.sky); B(50, 8, 6, 53, 8, 8, P.sky, P.sky);
  B(50, 1, 6, 51, 2, 7, P.brand, P.deep); B(52, 1, 7, 53, 1, 8, P.light, P.light);
  for (const x of [50, 51, 52, 53]) { put(x, 5, 7, P.white, P.sky); put(x, 6, 7, x % 2 ? P.brand : P.deep, P.deep); }
  B(50, 9, 6, 52, 10, 7, P.light, P.mid); put(53, 9, 7, P.white, P.sky);
  B(50, 13, 6, 53, 14, 7, P.white, P.sky);
  begin("fridge door", R3, 3, { act: 3 });
  B(49, 0, 9, 54, 17, 9, P.white, P.white);
  B(49, 12, 9, 54, 12, 9, P.white, P.sky); // the line between freezer and fridge
  B(53, 6, 10, 53, 10, 10, P.deep, P.deep); B(53, 14, 10, 53, 16, 10, P.deep, P.deep); // handles
  begin("clock", R3, 3);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
    if ((i === 0 || i === 4) && (j === 0 || j === 4)) continue;
    const rim = i === 0 || i === 4 || j === 0 || j === 4;
    put(49 + i, 19 + j, 2, rim ? P.deep : P.white, rim ? P.deep : P.sky);
  }
  put(51, 21, 3, P.ink, P.ink); put(51, 22, 3, P.ink, P.ink); put(52, 21, 3, P.ink, P.ink);
  begin("shelves", R3, 3, { pin: "shelf" });
  B(58, 0, 4, 58, 20, 7, P.white, P.white); B(70, 0, 4, 70, 20, 7, P.white, P.white);
  for (const y of [6, 13, 20]) B(59, y, 4, 69, y, 7, P.white, P.sky);
  const boxes = [[60, 7, 2, 2, P.brand], [63, 7, 1, 3, P.light], [65, 7, 2, 1, P.sky], [68, 7, 1, 2, P.deep], [59, 14, 2, 1, P.sky], [62, 14, 1, 2, P.brand], [64, 14, 3, 1, P.light], [68, 14, 1, 3, P.brand], [60, 0, 3, 3, P.light], [65, 0, 3, 4, P.sky]];
  for (const [x, y, w, h, c] of boxes) B(x, y, 5, x + w - 1, y + h - 1, 6, c, c);
  begin("counter", R3, 3);
  B(69, 0, 12, 74, 8, 29, P.white, P.sky); B(68, 9, 11, 74, 9, 30, P.white, P.deep);
  for (const z of [16, 22, 27]) put(68, 6, z, P.deep, P.deep);
  B(68, 0, 12, 68, 0, 29, P.sky, P.sky);
  begin("sharps box", R3, 3, { pin: "sharps" });
  B(71, 10, 25, 73, 12, 27, P.white, P.sky); B(71, 11, 28, 73, 11, 28, P.brand, P.brand); // body and its band
  B(70, 13, 24, 73, 13, 28, P.deep, P.navy); del(71, 13, 26, 71, 13, 26); put(71, 12, 26, P.ink, P.ink); // the lid, with its opening
  begin("tray", R3, 3);
  B(70, 10, 13, 73, 10, 18, P.light, P.sky);
  for (const [x, z, c] of [[70, 14, P.brand], [70, 16, P.deep], [72, 14, P.brand], [72, 16, P.mid], [71, 18, P.brand], [73, 18, P.deep]]) { put(x, 11, z, P.white, P.sky); put(x, 12, z, c, c); }
  begin("cabinet", R3, 3);
  B(49, 0, 18, 51, 9, 29, P.white, P.sky); B(49, 10, 17, 52, 10, 30, P.white, P.deep);
  put(52, 6, 21, P.deep, P.deep); put(52, 6, 26, P.deep, P.deep); B(52, 1, 18, 52, 1, 29, P.sky, P.sky);
  B(49, 11, 20, 50, 12, 22, P.sky, P.light); put(50, 11, 26, P.brand, P.brand); put(50, 12, 26, P.white, P.sky);
  // The nurse at the fridge, one hand on its open door.
  person("nurse", R3, 53, 12, "x", -1, { ...NURSE, legs: P.scrub, longHair: false, bun: true }, { left: "side" });

  // ---------------- office (fine x 3..44, z 3..32) ----------------
  const R4 = 4;
  begin("desk", R4, 3);
  B(12, 7, 11, 27, 7, 17, P.white, P.sky); B(12, 0, 11, 13, 6, 17, P.sky, P.sky); B(26, 0, 11, 27, 6, 17, P.sky, P.sky);
  B(14, 3, 11, 25, 6, 11, P.white, P.sky); // modesty panel
  begin("monitor", R4, 3, { pin: "screen" });
  B(18, 8, 12, 21, 8, 14, P.ink, P.ink); B(19, 9, 12, 20, 9, 12, P.ink, P.ink); B(15, 10, 12, 24, 16, 12, P.ink, P.ink);
  B(16, 8, 15, 23, 8, 16, P.light, P.sky); put(25, 8, 15, P.white, P.sky);
  // Three rows of pixels on the screen fill in once, the first time the office is in focus.
  let ord = 0;
  for (const [y, n] of [[15, 7], [13, 5], [11, 6]]) for (let i = 0; i < n; i++) { const v = vox.get(key(16 + i, y, 12)); v.act = 4; v.ord = ord++; v.lit = y === 15 ? P.light : P.sky; }
  begin("desk chair", R4, 3);
  B(17, 0, 21, 22, 0, 21, P.deep, P.deep); B(19, 0, 20, 20, 0, 24, P.deep, P.deep); for (const [x, z] of [[17, 21], [22, 21], [19, 20], [20, 24]]) put(x, 0, z, P.ink, P.ink);
  B(19, 1, 21, 20, 3, 21, P.steel, P.steel);
  // A low back, so the manager's shoulders and head show over it.
  B(17, 4, 19, 22, 4, 23, P.light, P.brand); B(18, 6, 23, 21, 7, 23, P.light, P.mid); B(19, 5, 23, 20, 5, 23, P.steel, P.steel);
  begin("bookshelf", R4, 3);
  B(3, 0, 6, 6, 20, 23, P.white, P.white); del(5, 1, 7, 6, 5, 22); del(5, 7, 7, 6, 12, 22); del(5, 14, 7, 6, 19, 22);
  const books = [P.brand, P.light, P.deep, P.sky, P.mid];
  for (const [y0, y1] of [[1, 5], [7, 12], [14, 19]]) for (let z = 7; z <= 22; z++) { const h = y0 + 2 + ((z * 7 + y0) % 3); if ((z + y0) % 6 === 0) continue; B(5, y0, z, 5, Math.min(y1, h), z, books[(z + y0) % 5], books[(z * 3 + y0) % 5]); }
  begin("certificate", R4, 3);
  for (let k = 26; k <= 31; k++) for (let j = 12; j <= 18; j++) {
    const rim = k === 26 || k === 31 || j === 12 || j === 18;
    put(2, j, k, rim ? P.navy : P.white, rim ? P.deep : P.white);
  }
  B(2, 16, 28, 2, 16, 29, P.sky, P.sky); B(2, 14, 27, 2, 14, 30, P.sky, P.sky); put(2, 13, 29, P.brand, P.brand);
  begin("files", R4, 3);
  B(38, 0, 3, 44, 9, 5, P.white, P.sky); for (const y of [3, 6, 9]) put(41, y - 1, 6, P.deep, P.deep);
  B(39, 10, 4, 40, 11, 4, P.brand, P.brand); B(42, 10, 3, 43, 10, 5, P.white, P.sky);
  begin("table", R4, 3);
  B(31, 7, 17, 39, 7, 25, P.white, P.sky); del(31, 7, 17, 31, 7, 17); del(39, 7, 17, 39, 7, 17); del(31, 7, 25, 31, 7, 25); del(39, 7, 25, 39, 7, 25);
  B(34, 0, 20, 36, 6, 22, P.sky, P.sky); B(33, 0, 19, 37, 0, 23, P.steel, P.steel);
  B(33, 8, 19, 35, 8, 20, P.white, P.sky); put(37, 8, 22, P.brand, P.deep); // papers and a cup
  begin("chairs", R4, 3);
  B(41, 4, 19, 43, 4, 23, P.light, P.brand); B(43, 5, 19, 43, 10, 23, P.brand, P.brand);
  for (const [x, z] of [[41, 19], [41, 23], [43, 19], [43, 23]]) B(x, 0, z, x, 3, z, P.deep, P.deep);
  plantAt(9, 28, R4);
  // The manager at the desk, hands at the keyboard; the owner standing by the table with a clipboard, in a jacket.
  person("manager", R4, 17, 20, "x", -1, { top: P.navy, legs: P.ink, hair: P.deep }, { sit: 5, left: "fwd", right: "fwd" }).pin = "manager";
  person("owner", R4, 31, 27, "x", 1, { top: P.mid, legs: P.navy, hair: P.ink, longHair: true, shirt: P.white }, { left: "clip", right: "clip" }).pin = "owner";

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
    // Which of the six neighbours belong to the same object: a face's edge is drawn as a hairline only where the
    // object ends, so every object gets a crisp outline and no grid of voxel seams.
    let nb = 0;
    [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach(([dx, dy, dz], b) => { const o = vox.get(key(v.i + dx, v.j + dy, v.k + dz)); if (o && o.obj === v.obj) nb |= 1 << b; });
    out.push({ nb, x: wx(v.i), y: wy(v.j), z: wx(v.k), top: v.top, side: v.side, room: v.room, phase: v.phase, obj: v.obj, fig: v.fig, act: v.act || 0, ord: v.ord || 0, lit: v.lit, ao: Math.min(0.16, n * 0.05), layer: (v.j - L[0]) / Math.max(1, L[1] - L[0] + 1) });
  }
  // Half-size voxels: the same, on the grid of six to a unit.
  const has2 = (i, j, k) => vox2.has(key(i, j, k));
  for (const v of vox2.values()) {
    if (has2(v.i + 1, v.j, v.k) && has2(v.i - 1, v.j, v.k) && has2(v.i, v.j + 1, v.k) && has2(v.i, v.j - 1, v.k) && has2(v.i, v.j, v.k + 1) && has2(v.i, v.j, v.k - 1)) continue;
    let nb = 0;
    [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach(([dx, dy, dz], b) => { const o = vox2.get(key(v.i + dx, v.j + dy, v.k + dz)); if (o && o.obj === v.obj) nb |= 1 << b; });
    const L = layers.get(v.obj) || [0, 1];
    out.push({ nb, half: 1, x: -0.5 + (v.i + 0.5) / 6, y: (v.j + 0.5) / 6, z: -0.5 + (v.k + 0.5) / 6, top: v.top, side: v.side, room: v.room, phase: v.phase, obj: v.obj, fig: v.fig, act: v.act || 0, ord: 0, ao: 0, layer: clamp01((v.j / 2 - L[0]) / Math.max(1, L[1] - L[0] + 1)) });
  }
  // Hit boxes for every object, and the people.
  const boxOf = new Map();
  for (const v of out) { const r = v.half ? 1 / 12 : 1 / 6, b = boxOf.get(v.obj) || [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; b[0] = Math.min(b[0], v.x - r); b[1] = Math.min(b[1], v.y - r); b[2] = Math.min(b[2], v.z - r); b[3] = Math.max(b[3], v.x + r); b[4] = Math.max(b[4], v.y + r); b[5] = Math.max(b[5], v.z + r); boxOf.set(v.obj, b); }
  for (const o of objs) o.box = boxOf.get(o.i);
  for (const f of figs) f.box = boxOf.get(f.obj);
  // Pins: the objects that stand for a page, with the point a pin hangs from (just above the object).
  const pins = objs.filter((o) => o.pin && o.box).map((o) => ({ key: o.pin, room: o.room, obj: o.i, at: [(o.box[0] + o.box[3]) / 2, o.box[4] + 0.45, (o.box[2] + o.box[5]) / 2] }));
  return { vox: out, plates, objs, figs, pins };
}
