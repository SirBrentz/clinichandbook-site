// The clinic, built from pixels: a hand-made voxel model for /lab/clinic/.
// One grid unit is about 34 cm. x runs east, z runs south (toward the viewer), y is up; floor cubes sit at y = 0.
// The model is a list of boxes (inclusive cell ranges) painted in order; a later box replaces an earlier cell and
// hole() clears cells. Each cube keeps its object, so the build can raise the clinic object by object.
// Phases, in the order a real build goes: 0 slab, 1 floor, 2 walls, 3 furniture, 4 people.

export const PAL = {
  deep: 0x0f2db0, brand: 0x2358f2, mid: 0x5a8bff, light: 0x86b4ff, sky: 0xc4d7ff, pale: 0xe3eafb,
  tile: 0xf1f5fd, tile2: 0xe9effb, white: 0xffffff, ink: 0x14205a,
};

// Rooms: id, the words used for them on the page, their floor area, and the camera view that frames them.
export const ROOMS = [
  { id: 1, key: "front-desk", label: "Front desk", x0: 1, z0: 12, x1: 13, z1: 20 },
  { id: 2, key: "treatment-room", label: "Treatment room", x0: 15, z0: 12, x1: 24, z1: 20 },
  { id: 3, key: "medication-room", label: "Medication room", x0: 16, z0: 1, x1: 24, z1: 10 },
  { id: 4, key: "office", label: "Office", x0: 1, z0: 1, x1: 14, z1: 10 },
];

// Camera views per beat: target, radius to fit, azimuth and elevation in degrees.
export const VIEWS = [
  null, // beat 0, the flat field, is set from the field itself
  { t: [12.5, 1.5, 10.5], r: 19.5, az: 45, el: 33 },
  { t: [7.5, 1.5, 15.5], r: 12.5, az: 36, el: 36 },
  { t: [19.5, 1.5, 15.5], r: 12, az: 52, el: 36 },
  { t: [20, 1.5, 6], r: 11.5, az: 50, el: 50 },
  { t: [7.5, 1.5, 6], r: 12.5, az: 38, el: 50 },
  null, // beat 6, the map, is set from the map
];

export function clinic() {
  const cells = new Map();
  const objs = [];
  let cur = null;
  const begin = (name, room, phase, extra = {}) => { cur = { name, room, phase, i: objs.length, ...extra }; objs.push(cur); return cur; };
  const key = (x, y, z) => x + "," + y + "," + z;
  const put = (x, y, z, top, side = top) => cells.set(key(x, y, z), { x, y, z, top, side, room: cur.room, phase: cur.phase, obj: cur.i, fig: cur.fig || 0 });
  const box = (x0, y0, z0, x1, y1, z1, top, side = top) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) put(x, y, z, top, side); };
  const hole = (x0, y0, z0, x1, y1, z1) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) cells.delete(key(x, y, z)); };
  const P = PAL;

  // ---- slab: the field's own blue, one cube thick, a cell wider than the floor all round
  begin("slab", 0, 0);
  box(-1, -1, -1, 26, -1, 22, P.brand, P.deep);

  // ---- floors, a faint tile in each room
  const inRoom = (x, z) => ROOMS.find((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);
  for (const r of [{ id: 0 }, ...ROOMS]) {
    begin("floor", r.id, 1);
    for (let x = 0; x <= 25; x++) for (let z = 0; z <= 21; z++) {
      const rr = inRoom(x, z);
      if ((rr ? rr.id : 0) !== r.id) continue;
      put(x, 0, z, (x + z) % 2 ? P.tile : P.tile2, P.pale);
    }
  }

  // ---- walls: tall at the back (north and west), cut low at the front so the rooms show; the cut tops are drawn deep
  begin("north wall", 0, 2);
  box(0, 1, 0, 25, 8, 0, P.white, P.white);
  begin("west wall", 0, 2);
  box(0, 1, 1, 0, 8, 21, P.white, P.white);
  hole(0, 3, 14, 0, 5, 18); // front desk window
  hole(3, 3, 0, 7, 5, 0); // office window
  begin("partitions", 0, 2);
  box(1, 1, 11, 24, 3, 11, P.white, P.white); // between the front rooms and the back rooms
  hole(4, 1, 11, 5, 3, 11); // door: front desk to office
  hole(21, 1, 11, 22, 3, 11); // door: treatment to medication
  box(14, 1, 12, 14, 3, 20, P.white, P.white); // front desk | treatment
  hole(14, 1, 17, 14, 3, 18); // door
  box(15, 1, 1, 15, 3, 10, P.white, P.white); // office | medication
  begin("front edge", 0, 2);
  box(1, 1, 21, 25, 1, 21, P.white, P.white);
  box(25, 1, 0, 25, 1, 20, P.white, P.white);
  hole(6, 1, 21, 8, 1, 21); // the entrance

  // ---- front desk
  const R1 = 1;
  begin("rug", R1, 1); box(2, 0, 14, 4, 0, 19, P.pale, P.pale); box(6, 0, 20, 8, 0, 21, P.sky, P.sky);
  begin("reception counter", R1, 3, { label: "Front desk" });
  box(3, 1, 15, 9, 3, 15, P.white, P.brand);
  box(9, 1, 13, 9, 3, 14, P.white, P.brand);
  box(3, 1, 14, 8, 2, 14, P.white, P.sky);
  begin("monitor", R1, 3);
  box(5, 3, 14, 6, 4, 14, P.ink, P.ink);
  begin("waiting chairs", R1, 3);
  for (const z of [15, 16, 17]) { box(2, 1, z, 2, 1, z, P.light, P.brand); box(1, 1, z, 1, 2, z, P.brand, P.brand); }
  begin("side table", R1, 3);
  box(2, 1, 18, 2, 1, 18, P.white, P.sky);
  box(2, 2, 18, 2, 2, 18, P.light, P.light);
  begin("plant", R1, 3);
  box(2, 1, 20, 2, 1, 20, P.white, P.sky);
  box(2, 2, 20, 2, 4, 20, P.brand, P.brand);
  put(1, 3, 20, P.light, P.mid); put(3, 3, 20, P.light, P.mid); put(2, 3, 19, P.light, P.mid); put(2, 5, 20, P.light, P.mid); put(3, 4, 20, P.mid, P.brand);
  begin("frame", 0, 2);
  box(0, 6, 15, 0, 6, 17, P.deep, P.deep);

  // ---- treatment room
  const R2 = 2;
  begin("cabinet", R2, 3);
  box(15, 1, 12, 20, 2, 12, P.white, P.sky);
  put(16, 3, 12, P.brand, P.brand); put(18, 3, 12, P.light, P.light); put(19, 3, 12, P.sky, P.light);
  begin("treatment chair", R2, 3, { label: "Treatment room" });
  box(17, 1, 16, 18, 1, 17, P.white, P.sky);
  box(15, 2, 16, 19, 2, 17, P.light, P.brand);
  box(20, 2, 16, 20, 5, 17, P.light, P.brand);
  begin("lamp", R2, 3);
  box(23, 1, 13, 23, 6, 13, P.white, P.sky);
  box(21, 7, 13, 23, 7, 13, P.white, P.sky);
  box(20, 6, 14, 20, 7, 14, P.white, P.light);
  begin("stool", R2, 3);
  box(22, 1, 18, 22, 1, 18, P.deep, P.deep); box(22, 2, 18, 22, 2, 18, P.brand, P.brand);
  begin("plant", R2, 3);
  box(24, 1, 20, 24, 1, 20, P.white, P.sky); box(24, 2, 20, 24, 3, 20, P.brand, P.brand); put(24, 4, 20, P.light, P.mid); put(23, 3, 20, P.light, P.mid); put(24, 3, 19, P.light, P.mid);

  // ---- medication room
  const R3 = 3;
  begin("fridge", R3, 3, { label: "Medication room" });
  box(16, 1, 1, 17, 6, 2, P.white, P.sky);
  box(17, 3, 2, 17, 4, 2, P.sky, P.deep);
  box(16, 5, 2, 17, 5, 2, P.white, P.light);
  begin("shelves", R3, 3);
  box(19, 1, 1, 19, 6, 1, P.white, P.white); box(23, 1, 1, 23, 6, 1, P.white, P.white);
  for (const y of [2, 4, 6]) box(20, y, 1, 22, y, 1, P.white, P.white);
  const stock = [[P.brand, P.light, P.sky], [P.light, 0, P.brand], [P.sky, P.deep, P.light]];
  [1, 3, 5].forEach((y, r) => stock[r].forEach((c, i) => c && put(20 + i, y, 1, c, c)));
  begin("counter", R3, 3);
  box(23, 1, 4, 24, 2, 9, P.white, P.sky);
  begin("sharps box", R3, 3);
  box(24, 3, 8, 24, 4, 8, P.white, P.deep);
  begin("trays", R3, 3);
  put(23, 3, 5, P.light, P.light); put(24, 3, 5, P.sky, P.sky); put(23, 3, 6, P.brand, P.brand);
  begin("cabinet", R3, 3);
  box(16, 1, 6, 16, 3, 9, P.white, P.sky);
  box(16, 2, 7, 16, 2, 8, P.white, P.deep);

  // ---- office
  const R4 = 4;
  begin("desk", R4, 3, { label: "Office" });
  box(4, 2, 4, 8, 2, 5, P.white, P.sky);
  for (const [x, z] of [[4, 4], [4, 5]]) put(x, 1, z, P.white, P.sky);
  box(8, 1, 4, 8, 1, 5, P.sky, P.sky);
  begin("monitor", R4, 3);
  box(5, 3, 4, 6, 4, 4, P.ink, P.ink);
  begin("desk chair", R4, 3);
  put(6, 1, 7, P.light, P.brand); box(6, 1, 8, 6, 2, 8, P.brand, P.brand);
  begin("bookshelf", R4, 3);
  box(1, 1, 2, 1, 6, 7, P.white, P.white);
  const books = [P.brand, P.light, P.deep, P.sky, P.brand, P.light];
  for (const y of [2, 4]) for (let z = 2; z <= 7; z++) if ((z + y) % 4) put(1, y, z, books[(z + y) % 6], books[(z * 3 + y) % 6]);
  begin("files", R4, 3);
  box(13, 1, 1, 14, 3, 1, P.white, P.sky);
  box(13, 2, 1, 14, 2, 1, P.white, P.light);
  begin("the mark", 0, 2);
  box(8, 3, 0, 12, 7, 0, P.brand, P.brand);
  box(10, 4, 0, 10, 6, 0, P.white, P.white); box(9, 5, 0, 11, 5, 0, P.white, P.white);
  begin("table", R4, 3);
  put(12, 1, 7, P.sky, P.sky);
  box(11, 2, 6, 13, 2, 8, P.white, P.sky);
  begin("chairs", R4, 3);
  put(10, 1, 7, P.light, P.brand); box(9, 1, 7, 9, 2, 7, P.brand, P.brand);
  put(14, 1, 7, P.light, P.brand);
  begin("plant", R4, 3);
  box(14, 1, 10, 14, 1, 10, P.white, P.sky); box(14, 2, 10, 14, 3, 10, P.brand, P.brand); put(14, 4, 10, P.light, P.mid); put(13, 3, 10, P.light, P.mid); put(14, 3, 9, P.light, P.mid);

  // ---- people: no faces, 9 cubes each. Two wide, one deep; the head sits centred on the shoulders.
  const figs = [];
  const person = (role, room, x, z, along, kind, y0 = 1) => {
    const f = begin("person", room, 4, { fig: figs.length + 1 });
    const staff = kind === "staff";
    const legs = staff ? P.deep : P.mid, body = staff ? P.brand : P.light;
    const at = (a, y, b, c) => (along === "x" ? put(x + a, y0 + y, z + b, c, c) : put(x + b, y0 + y, z + a, c, c));
    for (const a of [0, 1]) { at(a, 0, 0, legs); at(a, 1, 0, legs); at(a, 2, 0, body); at(a, 3, 0, body); }
    figs.push({ id: f.fig, role, room, obj: f.i, head: along === "x" ? [x + 0.5, y0 + 4, z] : [x, y0 + 4, z + 0.5] });
    return f;
  };
  person("front-desk", R1, 5, 13, "x", "staff");
  person("patient", R1, 5, 17, "x", "patient");
  person("injector", R2, 16, 19, "x", "staff");
  person("nurse", R3, 19, 4, "x", "staff");
  person("manager", R4, 7, 9, "x", "staff");
  person("owner", R4, 11, 9, "x", "patient");

  // A seated patient in the treatment chair: legs along the seat, back against the rest.
  const sp = begin("person", R2, 4, { fig: figs.length + 1 });
  for (const z of [16, 17]) { put(17, 3, z, P.mid, P.mid); put(18, 3, z, P.mid, P.mid); put(19, 3, z, P.light, P.light); put(19, 4, z, P.light, P.light); }
  figs.push({ id: sp.fig, role: "patient", room: R2, obj: sp.i, head: [19, 5, 16.5] });

  // The cut: wherever a wall ends, its top face is drawn deep, like the solid fill of a plan section.
  for (const c of cells.values()) if (c.phase === 2 && !cells.has(key(c.x, c.y + 1, c.z))) c.top = P.deep;
  // Each wall knows the rooms it bounds (a bit per room), so a room in focus keeps its own walls sharp.
  for (const c of cells.values()) {
    c.mask = 0;
    if (c.phase !== 2) continue;
    for (const r of ROOMS) if (c.x >= r.x0 - 1 && c.x <= r.x1 + 1 && c.z >= r.z0 - 1 && c.z <= r.z1 + 1) c.mask += 1 << (r.id - 1);
  }
  const out = [...cells.values()];
  // Heads go in after the grid pass: they sit half a cell over, centred on the shoulders.
  for (const f of figs) {
    const o = objs[f.obj];
    out.push({ x: f.head[0], y: f.head[1], z: f.head[2], top: P.white, side: P.sky, room: o.room, phase: 4, obj: o.i, fig: f.id, mask: 0 });
  }
  return { cubes: out, objs, figs, has: (x, y, z) => cells.has(key(x, y, z)) };
}
