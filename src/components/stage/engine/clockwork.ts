import * as THREE from "three";
import { hasCoat, inkMaterial, toTexture } from "@/components/world/three/build";
import { FLOOR } from "./contract";
import {
  around,
  Board,
  C,
  disc,
  dots,
  INK,
  joined,
  lacquered,
  petal,
  tinted,
  welded,
} from "./flats";
import { chance, TAU } from "./time";

/*
 * Plan of the works, seen from above. Every wheel lies flat and turns about an upright arbor.
 * All teeth are cut to MODULE, so two wheels mesh when their centres are half the sum of
 * their teeth apart.
 */
const MODULE = 0.09;
const LID = -0.62;
const BRASS = "#f4b840";
const PALE = "#ffd987";
const BRONZE = "#f0964a";
const STEEL = "#cfd9e2";
const BLUED = "#3f55d6";

type Spot = [x: number, z: number];
type Arbor = { at: Spot; mesh: THREE.Object3D; phase: number; rate: number };

const pitch = (teeth: number) => (MODULE * teeth) / 2;
/** Angles on the plan: 0 along +x, growing the way rotation.y grows. */
const bearing = (from: Spot, to: Spot) => Math.atan2(-(to[1] - from[1]), to[0] - from[0]);
const beside = (from: Spot, a: number, teethA: number, teethB: number): Spot => {
  const d = pitch(teethA) + pitch(teethB);
  return [from[0] + Math.cos(a) * d, from[1] - Math.sin(a) * d];
};
const deg = (v: number) => (v * Math.PI) / 180;

/** Where wheel B must stand so that its gaps meet the teeth of wheel A, for A at rest. */
function meshed(a: Arbor, teethA: number, at: Spot, teethB: number) {
  const dir = bearing(a.at, at);
  const tooth = (teethA * (dir - a.phase)) / TAU;
  return {
    phase: dir + Math.PI - (TAU / teethB) * (0.5 - tooth),
    rate: (-a.rate * teethA) / teethB,
  };
}

const extrude = (shape: THREE.Shape, thick: number, bevel = 0.012) =>
  new THREE.ExtrudeGeometry(shape, {
    depth: thick - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 1,
    curveSegments: 10,
  })
    .translate(0, 0, bevel)
    .rotateX(-Math.PI / 2);

/** A toothed wheel lying flat, first tooth on +x, its underside on y = 0. */
function gear(teeth: number, thick: number, spokes: number, bore = 0.09) {
  const r = pitch(teeth);
  const add = MODULE * 0.92;
  const root = r - MODULE * 1.12;
  const tip = r + add;
  const step = TAU / teeth;
  const at = (a: number, q: number) => new THREE.Vector2(Math.cos(a) * q, Math.sin(a) * q);
  const line: THREE.Vector2[] = [];
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    // Root, flank swelling out like an involute, rounded tip.
    line.push(at(a - step * 0.31, root), at(a - step * 0.25, r - MODULE * 0.3));
    line.push(at(a - step * 0.2, r + add * 0.35), at(a - step * 0.11, tip));
    line.push(at(a + step * 0.11, tip), at(a + step * 0.2, r + add * 0.35));
    line.push(at(a + step * 0.25, r - MODULE * 0.3), at(a + step * 0.31, root));
  }
  const shape = new THREE.Shape(line);
  const hole = new THREE.Path();
  hole.absarc(0, 0, bore, 0, TAU, true);
  shape.holes.push(hole);
  const rim = root - Math.max(0.09, r * 0.13);
  const hub = Math.max(bore + 0.09, r * 0.24);
  if (spokes)
    for (let s = 0; s < spokes; s++) {
      const mid = ((s + 0.5) / spokes) * TAU;
      const half = Math.PI / spokes;
      const o = half - 0.075 / rim;
      const i = Math.max(0.12, half - 0.09 / hub);
      const w = new THREE.Path();
      // Curved spokes: the windows lean, like the wheels of an old musical movement.
      const lean = 0.16;
      w.absarc(0, 0, rim, mid - o + lean, mid + o + lean, false);
      const p = at(mid + i, hub);
      const c = at(mid + o * 0.75, (rim + hub) / 2);
      w.quadraticCurveTo(c.x, c.y, p.x, p.y);
      w.absarc(0, 0, hub, mid + i, mid - i, true);
      const e = at(mid - o + lean, rim);
      const c2 = at(mid - o * 1.05, (rim + hub) / 2);
      w.quadraticCurveTo(c2.x, c2.y, e.x, e.y);
      shape.holes.push(w);
    }
  return extrude(shape, thick);
}

const post = (r: number, y0: number, y1: number, sides = 20) =>
  new THREE.CylinderGeometry(r, r, y1 - y0, sides).translate(0, (y0 + y1) / 2, 0);
const collar = (r: number, y: number, h: number) =>
  new THREE.CylinderGeometry(r, r * 1.08, h, 28).translate(0, y + h / 2, 0);
const ringAt = (r: number, tube: number, y: number) =>
  new THREE.TorusGeometry(r, tube, 8, 64).rotateX(Math.PI / 2).translate(0, y, 0);

/** A screw with its slot, head up. */
function screw(x: number, y: number, z: number, r: number, turn: number) {
  const slot = new THREE.BoxGeometry(r * 1.7, 0.012, r * 0.28)
    .rotateY(turn)
    .translate(x, y + 0.045, z);
  return [
    tinted(new THREE.CylinderGeometry(r * 0.86, r, 0.045, 18).translate(x, y + 0.022, z), BLUED),
    tinted(slot, INK),
  ];
}

/** Lays drawing-board paint on the side of a turned drum. x runs round, 100 units to one. */
function wrapped(board: Board, r: number) {
  const g = board.geometry();
  const p = g.getAttribute("position");
  const n = g.getAttribute("normal");
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) / r;
    const q = r + p.getZ(i);
    p.setXYZ(i, Math.sin(a) * q, p.getY(i), Math.cos(a) * q);
    const nx = n.getX(i);
    const nz = n.getZ(i);
    n.setXYZ(
      i,
      Math.cos(a) * nx + Math.sin(a) * nz,
      n.getY(i),
      Math.cos(a) * nz - Math.sin(a) * nx,
    );
  }
  return g;
}

const R = 3.62;

function drumBody() {
  const foot = FLOOR;
  const parts: THREE.BufferGeometry[] = [];
  const turned = (color: string, ...p: [number, number][]) =>
    parts.push(
      tinted(
        new THREE.LatheGeometry(
          p.map(([x, y]) => new THREE.Vector2(x, y)),
          144,
        ),
        color,
      ),
    );
  turned(C.marigold, [3.98, foot], [4, foot + 0.05], [3.98, foot + 0.1], [3.9, foot + 0.12]);
  turned(
    C.peacock,
    [3.9, foot + 0.12],
    [3.92, foot + 0.2],
    [3.86, foot + 0.3],
    [3.72, foot + 0.34],
  );
  turned(C.gold, [3.72, foot + 0.34], [3.76, foot + 0.37], [3.72, foot + 0.4], [R, foot + 0.41]);
  turned("#a3114a", [R, foot + 0.41], [R, LID - 0.31]);
  turned(C.gold, [R, LID - 0.31], [3.74, LID - 0.3], [3.77, LID - 0.27], [3.74, LID - 0.24]);
  turned(C.peacock, [3.74, LID - 0.24], [3.82, LID - 0.18], [3.82, LID - 0.07], [3.74, LID - 0.02]);
  turned(C.marigold, [3.74, LID - 0.02], [3.7, LID], [3.46, LID], [3.44, LID - 0.03]);

  // Lotus petals, laid on as cut paint so they stay sharp however close the camera comes.
  const round = 2 * Math.PI * R * 100;
  const count = 34;
  const lotus = new Board(0.2);
  for (let i = 0; i < count; i++)
    lotus.put({ x: ((i + 0.5) / count) * round - round / 2, y: (-foot - 0.41) * 100 }, () => {
      const petalAt = "M0 0C-46 -14 -40 -66 0 -98C40 -66 46 -14 0 0Z";
      lotus.cut(petalAt, i % 2 ? C.marigold : C.white, { ink: 5, up: 0.045, thick: 0.05 });
      lotus.put({ s: 0.62, y: -7 }, () => lotus.fill(petalAt, i % 2 ? C.vermilion : C.rani));
      lotus.put({ s: 0.28, y: -12 }, () => lotus.fill(petalAt, C.gold));
      lotus.put({ x: round / count / 2 }, () => {
        lotus.cut(disc(0, -88, 8.5), C.gold, { ink: 4, up: 0.045, thick: 0.05 });
        lotus.fill("M0 -10C-15 -20 -13 -44 0 -60C13 -44 15 -20 0 -10Z", "#19a7a8");
      });
    });
  parts.push(tidyPaint(wrapped(lotus, R)));
  const beads = new Board(0.1);
  const low = new Board(0.1);
  const n = 72;
  for (let i = 0; i < n; i++) {
    const x = (i / n - 0.5) * round;
    beads.cut(disc(x, (-LID + 0.125) * 100, 6.4), i % 2 ? C.white : C.gold, {
      ink: 3.4,
      up: 0.02,
      thick: 0.05,
    });
    low.cut(disc(x, (-foot - 0.21) * 100, 6.4), i % 2 ? C.pink : C.gold, {
      ink: 3.4,
      up: 0.06,
      thick: 0.05,
    });
  }
  // The beads sit on the two mouldings, which stand further out than the body.
  const row = wrapped(beads, R);
  row.scale(3.82 / R, 1, 3.82 / R);
  parts.push(tidyPaint(row));
  const under = wrapped(low, R);
  under.scale(3.9 / R, 1, 3.9 / R);
  parts.push(tidyPaint(under));
  return parts;
}

/** Board paint and turned wood share one material here; boards store linear paint already. */
function tidyPaint(g: THREE.BufferGeometry) {
  for (const name of Object.keys(g.attributes))
    if (!["position", "normal", "color"].includes(name)) g.deleteAttribute(name);
  return g;
}

/** The letters the plate is engraved in. Have them ready before it is built. */
export const PLATE_FONT = '700 40px "Anek Latin Variable"';

/** The maker's plate: rounded brass, engraved. */
function buildPlate(text: string) {
  const w = 2.5;
  const h = 0.62;
  // Laid out on a sheet this size, whatever size it is painted at.
  const W = 2560;
  const H = Math.round((W * h) / w);
  const scale = hasCoat() ? 1 : 0.6;
  const canvas = document.createElement("canvas");
  canvas.width = W * scale;
  canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.scale(scale, canvas.height / H);
  const sheen = ctx.createLinearGradient(0, 0, W * 0.3, H);
  sheen.addColorStop(0, "#ffdb86");
  sheen.addColorStop(0.45, "#eeb13c");
  sheen.addColorStop(0.6, "#ffd374");
  sheen.addColorStop(1, "#d6922a");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);
  // Brushed lengthways; the pattern is fixed, so every frame shows the same scratches.
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = i % 2 ? "rgba(255,244,205,0.16)" : "rgba(120,66,10,0.10)";
    ctx.fillRect(chance(i) * W * 0.6, chance(i + 0.5) * H, W * (0.3 + chance(i + 0.2) * 0.7), 1.5);
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const cutText = (s: string, y: number) => {
    ctx.fillStyle = "rgba(255,250,225,0.85)";
    ctx.fillText(s, W / 2 + 2, y + 5);
    ctx.fillStyle = "#4a1d08";
    ctx.fillText(s, W / 2, y);
  };
  let size = 250;
  const fit = (s: string, weight: number) => {
    do {
      ctx.font = `${weight} ${size}px "Anek Latin Variable", "Segoe UI", sans-serif`;
      size -= 6;
    } while (ctx.measureText(s).width > W * 0.76 && size > 40);
  };
  if (text) {
    fit(text, 700);
    cutText(text, H * 0.38);
    size = 124;
  }
  fit("Stellar testnet contract", 600);
  cutText("Stellar testnet contract", H * (text ? 0.72 : 0.5));
  // Clear of the frame, which lies over the outer fifty.
  ctx.lineWidth = 7;
  ctx.strokeStyle = "#4a1d08";
  ctx.beginPath();
  ctx.roundRect(84, 84, W - 168, H - 168, 44);
  ctx.stroke();
  const texture = toTexture(canvas);

  const strips = 40;
  const face = new THREE.PlaneGeometry(w, h, strips, 1);
  const p = face.getAttribute("position");
  const radius = R + 0.1;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) / radius;
    p.setXYZ(i, Math.sin(a) * radius, p.getY(i), Math.cos(a) * radius);
  }
  face.computeVertexNormals();
  const root = new THREE.Group();
  root.add(
    new THREE.Mesh(
      face,
      new THREE.MeshPhysicalMaterial({
        map: texture,
        // Mostly paint: real metal would mirror the dark room and lose the lettering.
        metalness: 0.15,
        emissive: "#ffffff",
        emissiveMap: texture,
        emissiveIntensity: 0.16,
        roughness: 0.34,
        clearcoat: hasCoat() ? 0.8 : 0,
        clearcoatRoughness: 0.2,
        envMapIntensity: 1.1,
      }),
    ),
  );
  // Frame: a rounded bar all round, with a rivet at each corner. It stands just off the plate:
  // its ink line lies behind it, and would sink into the brass and come out dashed.
  const at = (x: number, y: number, z = radius + 0.066) =>
    new THREE.Vector3(Math.sin(x / radius) * z, y, Math.cos(x / radius) * z);
  const line: THREE.Vector3[] = [];
  const hx = w / 2;
  const hy = h / 2;
  for (let i = 0; i <= 24; i++) line.push(at(-hx + (i / 24) * w, hy));
  for (let i = 1; i <= 4; i++) line.push(at(hx, hy - (i / 4) * h));
  for (let i = 1; i <= 24; i++) line.push(at(hx - (i / 24) * w, -hy));
  for (let i = 1; i < 4; i++) line.push(at(-hx, -hy + (i / 4) * h));
  const path = new THREE.CatmullRomCurve3(line, true, "catmullrom", 0.1);
  const frame = [tinted(new THREE.TubeGeometry(path, 160, 0.05, 8, true), BRASS)];
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const c = at(sx * hx, sy * hy, radius + 0.085);
      frame.push(tinted(new THREE.SphereGeometry(0.095, 16, 12).translate(c.x, c.y, c.z), PALE));
    }
  const bars = joined(frame);
  const metal = new THREE.Mesh(bars, lacquered(1));
  metal.add(new THREE.Mesh(welded(bars), inkMaterial(0.02)));
  root.add(metal);
  root.position.y = (FLOOR + LID) / 2 - 0.02;
  return root;
}

function buildKey() {
  const root = new THREE.Group();
  const parts: THREE.BufferGeometry[] = [];
  // Modelled along +z, turning about z.
  const along = (g: THREE.BufferGeometry) => g.rotateX(Math.PI / 2);
  const socket = joined([
    tinted(along(new THREE.CylinderGeometry(0.3, 0.36, 0.12, 32)).translate(0, 0, 0.04), BRONZE),
    tinted(new THREE.TorusGeometry(0.29, 0.045, 10, 36).translate(0, 0, 0.1), PALE),
  ]);
  parts.push(
    tinted(along(new THREE.CylinderGeometry(0.1, 0.1, 0.62, 20)).translate(0, 0, 0.36), STEEL),
  );
  parts.push(
    tinted(along(new THREE.CylinderGeometry(0.17, 0.2, 0.2, 24)).translate(0, 0, 0.5), BRASS),
  );
  const bow = new THREE.Shape();
  bow.moveTo(-0.1, -0.11);
  bow.bezierCurveTo(-0.28, -0.5, -0.92, -0.5, -0.92, 0);
  bow.bezierCurveTo(-0.92, 0.5, -0.28, 0.5, -0.1, 0.11);
  bow.bezierCurveTo(-0.06, 0.15, 0.06, 0.15, 0.1, 0.11);
  bow.bezierCurveTo(0.28, 0.5, 0.92, 0.5, 0.92, 0);
  bow.bezierCurveTo(0.92, -0.5, 0.28, -0.5, 0.1, -0.11);
  bow.bezierCurveTo(0.06, -0.15, -0.06, -0.15, -0.1, -0.11);
  for (const s of [-1, 1]) {
    const hole = new THREE.Path();
    hole.moveTo(s * 0.24, 0);
    hole.bezierCurveTo(s * 0.34, 0.27, s * 0.7, 0.28, s * 0.7, 0);
    hole.bezierCurveTo(s * 0.7, -0.28, s * 0.34, -0.27, s * 0.24, 0);
    bow.holes.push(hole);
  }
  parts.push(
    tinted(
      new THREE.ExtrudeGeometry(bow, {
        depth: 0.08,
        bevelEnabled: true,
        bevelSize: 0.03,
        bevelThickness: 0.035,
        bevelSegments: 3,
        curveSegments: 16,
      }).translate(0, 0, 0.6),
      BRASS,
    ),
  );
  parts.push(tinted(new THREE.SphereGeometry(0.11, 18, 12).translate(0, 0, 0.72), C.rani));
  const whole = joined(parts);
  const key = new THREE.Mesh(whole, lacquered(1));
  key.castShadow = true;
  key.add(new THREE.Mesh(welded(whole), inkMaterial(0.022)));
  const seat = new THREE.Mesh(socket, key.material);
  root.add(seat, key);
  const a = deg(38);
  root.position.set(Math.sin(a) * R, (FLOOR + LID) / 2, Math.cos(a) * R);
  root.rotation.y = a;
  return { root, key };
}

/** The mainspring: a steel ribbon standing on edge, coiled in its open barrel. */
function buildSpring() {
  const steps = 420;
  const tall = 0.26;
  const thick = 0.022;
  const g = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array((steps + 1) * 4 * 3), 3);
  const normal = new THREE.BufferAttribute(new Float32Array((steps + 1) * 4 * 3), 3);
  g.setAttribute("position", position);
  g.setAttribute("normal", normal);
  const index: number[] = [];
  for (let i = 0; i < steps; i++)
    for (let s = 0; s < 4; s++) {
      const a = i * 4 + s;
      const b = i * 4 + ((s + 1) % 4);
      index.push(a, a + 4, b, b, a + 4, b + 4);
    }
  g.setIndex(index);
  const mesh = new THREE.Mesh(
    g,
    new THREE.MeshPhysicalMaterial({
      color: "#8fb2ff",
      metalness: 0.8,
      roughness: 0.24,
      clearcoat: Number(hasCoat()),
      envMapIntensity: 1.7,
      side: THREE.DoubleSide,
    }),
  );
  mesh.frustumCulled = false;
  return {
    mesh,
    set(wind: number) {
      // More turns, and the turns crowd in on the arbor: that is what winding does.
      const tight = 1 - Math.exp(-Math.max(0, wind) * 0.55);
      const coils = 5 + tight * 4.5;
      const crowd = 1 + tight * 1.5;
      const inner = 0.17;
      const outer = 0.98;
      for (let i = 0; i <= steps; i++) {
        const k = i / steps;
        const a = -k * coils * TAU;
        const r = inner + (outer - inner) * k ** crowd;
        const nx = Math.cos(a);
        const nz = -Math.sin(a);
        [
          [r + thick, tall, 1],
          [r + thick, 0, 1],
          [r - thick, 0, -1],
          [r - thick, tall, -1],
        ].forEach(([q, y, s], j) => {
          position.setXYZ(i * 4 + j, nx * q!, y!, nz * q!);
          normal.setXYZ(i * 4 + j, nx * s! * 0.8, y! > 0 ? 0.6 : -0.6, nz * s! * 0.8);
        });
      }
      position.needsUpdate = true;
      normal.needsUpdate = true;
    },
  };
}

/** The drum the table stands on, with the key in its side. */
export function buildDrum(plate: string): { root: THREE.Group; set(wind: number): void } {
  const root = new THREE.Group();
  const body = new THREE.Mesh(joined(drumBody()), lacquered());
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);
  // The ink shell comes in two bands: joined, the slope between them would show below the
  // gold moulding as a dotted line.
  const shell = [
    [
      [3.98, FLOOR],
      [4, FLOOR + 0.06],
      [3.9, FLOOR + 0.24],
      [3.7, FLOOR + 0.4],
      [R, FLOOR + 0.5],
      [R, LID - 0.34],
    ],
    [
      [3.8, LID - 0.17],
      [3.8, LID - 0.06],
      [3.7, LID],
    ],
  ].map((band) => {
    const line = band.map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(line, 96);
  });
  root.add(new THREE.Mesh(joined(shell), inkMaterial(0.03)));
  root.add(buildPlate(plate));
  const winder = buildKey();
  root.add(winder.root);
  return {
    root,
    set(wind) {
      winder.key.rotation.z = -wind * TAU;
    },
  };
}

/**
 * The movement inside the drum. It is authored in the same space: its deck is on the lid of
 * the drum, and nothing in it is wider than the drum or taller than y = 1.35.
 */
export function buildWorks(): { root: THREE.Group; set(turns: number, wind: number): void } {
  const root = new THREE.Group();
  const metal = lacquered(1);
  const paint = lacquered();
  const fine = inkMaterial(0.013);

  const cast = (parts: THREE.BufferGeometry[], material: THREE.Material, ink = fine) => {
    const whole = joined(parts);
    const mesh = new THREE.Mesh(whole, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.add(new THREE.Mesh(welded(whole), ink));
    return mesh;
  };

  /* Deck and everything that stands still. */
  const still: THREE.BufferGeometry[] = [];
  still.push(
    tinted(
      new THREE.CylinderGeometry(3.46, 3.46, 0.06, 120).translate(0, LID - 0.01, 0),
      "#0b4f58",
    ),
  );
  const inlay = new Board();
  inlay.fill(
    around(24, (d) => petal(d, 210, 326, 26)),
    "#127c86",
  );
  inlay.fill(
    around(24, (d) => petal(d, 236, 306, 10)),
    C.gold,
  );
  inlay.fill(dots(24, 318, 6, 7.5), C.pink);
  inlay.fill(
    around(16, (d) => petal(d, 40, 200, 32)),
    "#8e1244",
  );
  inlay.fill(
    around(16, (d) => petal(d, 80, 180, 12)),
    C.vermilion,
  );
  inlay.line(disc(0, 0, 334), 5, C.gold).line(disc(0, 0, 206), 5, C.gold);
  const carpet = new THREE.Mesh(inlay.geometry(), paint);
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.y = LID + 0.022;
  carpet.receiveShadow = true;
  root.add(carpet);
  // A painted panel on the block that carries the comb: it faces the audience.
  const panel = new Board();
  panel.fill("M-94 -28H94V28H-94Z", "#0b4f58").line("M-88 -22H88V22H-88Z", 2.4, C.gold);
  for (const x of [-58, 0, 58])
    panel.put({ x }, () => {
      panel.fill(
        around(10, (d) => petal(d, 3, 18, 3.4)),
        x ? C.pink : C.gold,
      );
      panel.fill(disc(0, 0, 4.4), x ? C.gold : C.rani);
    });
  panel.fill(disc(-29, 0, 3) + disc(29, 0, 3) + disc(-82, 0, 2.4) + disc(82, 0, 2.4), C.white);
  const front = new THREE.Mesh(panel.geometry(), paint);
  root.add(front);
  still.push(tinted(ringAt(3.42, 0.05, LID + 0.05), PALE));

  /* The train, from the main wheel outwards. */
  const arbors: Arbor[] = [];
  const add = (at: Spot, phase: number, rate: number, parts: THREE.BufferGeometry[]) => {
    const mesh = cast(parts, metal);
    mesh.position.set(at[0], 0, at[1]);
    root.add(mesh);
    const arbor = { at, mesh, phase, rate };
    arbors.push(arbor);
    return arbor;
  };
  const wheelAt = (teeth: number, y: number, spokes: number, color: string, thick = 0.13) =>
    tinted(gear(teeth, thick, spokes).translate(0, y, 0), color);
  const HIGH = 0.56;

  const main = add([0, 0], 0, 1, [
    wheelAt(40, HIGH, 6, BRASS, 0.16),
    tinted(ringAt(1.52, 0.022, HIGH + 0.165), PALE),
    tinted(post(0.15, LID, 1.28, 28), STEEL),
    tinted(collar(0.36, HIGH + 0.15, 0.06), BRONZE),
    tinted(ringAt(1.03, 0.035, HIGH + 0.48), PALE),
    // Wall of the spring barrel, open at the top.
    tinted(
      new THREE.LatheGeometry(
        [
          [1.0, 0.18],
          [1.0, 0.46],
          [1.06, 0.46],
          [1.06, 0.16],
          [0.98, 0.16],
        ].map(([x, y]) => new THREE.Vector2(x, HIGH + y!)),
        72,
      ),
      BRONZE,
    ),
    tinted(new THREE.CylinderGeometry(0.2, 0.24, 0.12, 24).translate(0, 1.2, 0), BRASS),
    tinted(new THREE.SphereGeometry(0.13, 20, 12).translate(0, 1.27, 0), C.rani),
    ...Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * TAU;
      return tinted(
        new THREE.SphereGeometry(i % 2 ? 0.04 : 0.06, 10, 8).translate(
          Math.cos(a) * 1.055,
          HIGH + 0.315,
          Math.sin(a) * 1.055,
        ),
        i % 2 ? PALE : C.rani,
      );
    }),
    ...Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * TAU;
      return tinted(
        new THREE.SphereGeometry(0.045, 12, 8).translate(
          Math.cos(a) * 1.29,
          HIGH + 0.17,
          Math.sin(a) * 1.29,
        ),
        BLUED,
      );
    }),
  ]);

  const train = (
    from: Arbor,
    teethA: number,
    a: number,
    teethB: number,
    parts: THREE.BufferGeometry[],
  ) => {
    const at = beside(from.at, a, teethA, teethB);
    const { phase, rate } = meshed(from, teethA, at, teethB);
    return add(at, phase, rate, parts);
  };

  // Front left: drives the cylinder through a crown wheel under it.
  const crown = train(main, 40, deg(-135), 14, [
    wheelAt(14, HIGH, 0, BRONZE, 0.16),
    tinted(post(0.085, LID, 1.02), STEEL),
    wheelAt(12, -0.34, 0, BRASS, 0.1),
    tinted(collar(0.2, HIGH + 0.16, 0.07), PALE),
  ]);
  // Right: up to the fly in three steps, each faster than the last.
  const second = train(main, 40, deg(-32), 16, [
    wheelAt(16, HIGH, 0, BRONZE, 0.16),
    wheelAt(18, 0.12, 5, BRASS),
    tinted(post(0.085, LID, 1.0), STEEL),
    tinted(collar(0.2, HIGH + 0.16, 0.07), PALE),
  ]);
  const third = train(second, 18, deg(70), 10, [
    wheelAt(10, 0.12, 0, BRONZE),
    wheelAt(16, 0.9, 4, BRASS),
    tinted(post(0.075, LID, 1.16), STEEL),
  ]);
  const vane = (i: number) => {
    const s = new THREE.Shape();
    s.moveTo(0.05, -0.03);
    s.bezierCurveTo(0.2, -0.2, 0.62, -0.2, 0.66, 0);
    s.bezierCurveTo(0.62, 0.16, 0.2, 0.06, 0.05, 0.03);
    return tinted(
      extrude(s, 0.03, 0.006)
        .rotateX(0.5)
        .rotateY((i / 4) * TAU)
        .translate(0, 1.2, 0),
      i % 2 ? C.rani : C.gold,
    );
  };
  const fly = train(third, 16, deg(118), 9, [
    wheelAt(9, 0.9, 0, BRONZE, 0.12),
    tinted(post(0.06, LID, 1.27), STEEL),
    ...[0, 1, 2, 3].map(vane),
    tinted(new THREE.SphereGeometry(0.1, 16, 10).translate(0, 1.24, 0), PALE),
  ]);
  // Back left: idlers that keep the picture full from behind.
  const idler = train(main, 40, deg(155), 17, [
    wheelAt(17, HIGH, 5, BRONZE, 0.14),
    wheelAt(15, 0.0, 4, BRASS),
    tinted(post(0.085, LID, 0.96), STEEL),
    tinted(collar(0.2, HIGH + 0.14, 0.07), PALE),
  ]);
  const last = train(idler, 15, deg(48), 13, [
    wheelAt(13, 0.0, 0, BRONZE),
    wheelAt(17, 0.26, 5, BRASS, 0.1),
    tinted(post(0.075, LID, 0.72), STEEL),
    tinted(new THREE.SphereGeometry(0.1, 16, 10).translate(0, 0.72, 0), C.vermilion),
  ]);

  /* The pinned cylinder and its comb. */
  const roll = { z: 2.26, y: 0.0, r: 0.4, half: 1.12 };
  const tines = 40;
  const pins: THREE.BufferGeometry[] = [];
  const drum = (r: number, x0: number, x1: number, color: string) =>
    tinted(
      new THREE.CylinderGeometry(r, r, x1 - x0, 48)
        .rotateZ(Math.PI / 2)
        .translate((x0 + x1) / 2, 0, 0),
      color,
    );
  pins.push(drum(roll.r, -roll.half, roll.half, BRASS));
  for (const s of [-1, 1]) {
    pins.push(drum(roll.r + 0.04, s * roll.half - 0.035, s * roll.half + 0.035, BRONZE));
    pins.push(
      drum(0.07, Math.min(s * roll.half, s * 1.42), Math.max(s * roll.half, s * 1.42), STEEL),
    );
  }
  // A crown pinion on the cylinder's axle, standing upright against the wheel under it.
  pins.push(
    tinted(
      gear(12, 0.09, 0, 0.06)
        .rotateZ(Math.PI / 2)
        .translate(-1.24, 0, 0),
      BRONZE,
    ),
  );
  for (let i = 0; i < tines; i++)
    for (let j = 0; j < 5; j++) {
      if (chance(i * 5 + j) < 0.22) continue;
      const a = ((j + chance(i * 9 + j * 3) * 0.8) / 5) * TAU;
      const x = ((i + 0.5) / tines - 0.5) * 2 * (roll.half - 0.08);
      pins.push(
        tinted(
          new THREE.CylinderGeometry(0.007, 0.013, 0.07, 6)
            .translate(0, roll.r + 0.03, 0)
            .rotateX(a)
            .translate(x, 0, 0),
          STEEL,
        ),
      );
    }
  // Painted ends: they turn, so they show that the drum turns.
  const cap = new Board(0.15);
  cap.fill(disc(0, 0, 41), C.rani).line(disc(0, 0, 40), 2.4, C.gold);
  cap.fill(
    around(10, (d) => petal(d, 11, 34, 6)),
    C.marigold,
  );
  cap.fill(
    around(10, (d) => petal(d, 15, 27, 2.4)),
    C.vermilion,
  );
  cap.fill(dots(10, 34, 1.9, 18), C.white).fill(disc(0, 0, 10), C.peacock);
  const right = tidyPaint(cap.geometry());
  const left = right.clone().rotateY(-Math.PI / 2);
  const caps = new THREE.Mesh(
    joined([
      right.rotateY(Math.PI / 2).translate(roll.half + 0.037, 0, 0),
      left.translate(-roll.half - 0.037, 0, 0),
    ]),
    paint,
  );
  const cylinder = cast(pins, metal, inkMaterial(0.008));
  cylinder.add(caps);
  cylinder.position.set(0, roll.y, roll.z);
  root.add(cylinder);

  const combAt = roll.z + roll.r + 0.045;
  front.position.set(0, (roll.y + LID) / 2 - 0.02, combAt + 0.625);
  for (let i = 0; i < tines; i++) {
    const w = (2 * (roll.half - 0.08)) / tines;
    const x = ((i + 0.5) / tines - 0.5) * 2 * (roll.half - 0.08);
    const long = 0.2 + 0.2 * (i / tines);
    still.push(
      tinted(
        new THREE.BoxGeometry(w * 0.68, 0.026, long).translate(x, roll.y, combAt + long / 2),
        STEEL,
      ),
    );
  }
  const spine = new THREE.Shape();
  // extrude() turns the drawing's y into -z, so the bar is drawn below the line.
  spine.moveTo(-1.08, -0.18);
  spine.lineTo(1.08, -0.38);
  spine.lineTo(1.08, -0.56);
  spine.bezierCurveTo(0.6, -0.72, -0.6, -0.72, -1.08, -0.56);
  still.push(tinted(extrude(spine, 0.07).translate(0, roll.y - 0.035, combAt), PALE));
  still.push(
    tinted(
      new THREE.BoxGeometry(1.86, roll.y - LID - 0.03, 0.2).translate(
        0,
        (roll.y + LID) / 2 - 0.03,
        combAt + 0.52,
      ),
      C.peacock,
    ),
    tinted(new THREE.BoxGeometry(1.98, 0.05, 0.3).translate(0, LID + 0.045, combAt + 0.52), BRASS),
  );
  // Turned brass posts on the corners of the block, so it ends in something from the side too.
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      still.push(
        tinted(
          new THREE.LatheGeometry(
            [
              [0, 0],
              [0.055, 0],
              [0.055, 0.05],
              [0.034, 0.08],
              [0.034, 0.22],
              [0.052, 0.27],
              [0.034, 0.32],
              [0.034, 0.46],
              [0.055, 0.49],
              [0.055, 0.53],
            ].map(([x, y]) => new THREE.Vector2(x, y)),
            16,
          ).translate(sx * 0.95, LID + 0.05, combAt + 0.52 + sz * 0.1),
          PALE,
        ),
      );
  for (const x of [-0.72, 0, 0.72])
    still.push(...screw(x, roll.y + 0.035, combAt + 0.51, 0.075, x * 3));
  for (const s of [-1, 1]) {
    // Bearings for the cylinder.
    const b = new THREE.Shape();
    b.moveTo(-0.24, 0);
    b.lineTo(0.24, 0);
    b.lineTo(0.17, roll.y - LID);
    b.absarc(0, roll.y - LID, 0.17, 0, Math.PI, false);
    b.lineTo(-0.24, 0);
    still.push(
      tinted(
        new THREE.ExtrudeGeometry(b, { depth: 0.09, bevelEnabled: false, curveSegments: 14 })
          .rotateY(Math.PI / 2)
          .translate(s * 1.42 - 0.045, LID, roll.z),
        PALE,
      ),
    );
    still.push(
      tinted(new THREE.SphereGeometry(0.075, 14, 10).translate(s * 1.47, roll.y, roll.z), C.rani),
    );
  }

  /** A bridge from a pillar at the rim to the top of an arbor, with a ruby where it bears. */
  const bridge = (at: Spot, y: number, a: number) => {
    const foot: Spot = [Math.cos(a) * 3.22, -Math.sin(a) * 3.22];
    const dx = at[0] - foot[0];
    const dz = at[1] - foot[1];
    const long = Math.hypot(dx, dz);
    const s = new THREE.Shape();
    s.absarc(0, 0, 0.19, Math.PI / 2, Math.PI * 1.5, false);
    s.bezierCurveTo(long * 0.35, -0.08, long * 0.6, -0.08, long, -0.16);
    s.absarc(long, 0, 0.16, -Math.PI / 2, Math.PI / 2, false);
    s.bezierCurveTo(long * 0.6, 0.08, long * 0.35, 0.08, 0, 0.19);
    still.push(
      tinted(extrude(s, 0.08).rotateY(Math.atan2(-dz, dx)).translate(foot[0], y, foot[1]), PALE),
    );
    still.push(tinted(post(0.1, LID, y, 18).translate(foot[0], 0, foot[1]), BRASS));
    still.push(tinted(collar(0.17, LID, 0.1).translate(foot[0], 0, foot[1]), BRONZE));
    still.push(...screw(foot[0], y + 0.08, foot[1], 0.1, a * 2));
    still.push(
      tinted(
        new THREE.TorusGeometry(0.085, 0.025, 8, 22)
          .rotateX(Math.PI / 2)
          .translate(at[0], y + 0.085, at[1]),
        BRASS,
      ),
      tinted(
        new THREE.SphereGeometry(0.075, 16, 10)
          .scale(1, 0.55, 1)
          .translate(at[0], y + 0.085, at[1]),
        "#ff2f6e",
      ),
    );
  };
  const out = (at: Spot) => Math.atan2(-at[1], at[0]);
  bridge(crown.at, 0.94, out(crown.at) - 0.34);
  bridge(second.at, 0.92, out(second.at) - 0.3);
  bridge(idler.at, 0.9, out(idler.at) - 0.28);
  for (const at of [third.at, fly.at, last.at])
    still.push(tinted(collar(0.17, LID + 0.02, 0.1).translate(at[0], 0, at[1]), PALE));
  root.add(cast(still, metal));

  const spring = buildSpring();
  spring.mesh.position.y = HIGH + 0.19;
  root.add(spring.mesh);

  const set = (turns: number, wind: number) => {
    for (const a of arbors) a.mesh.rotation.y = a.phase + turns * a.rate * TAU;
    cylinder.rotation.x = -turns * crown.rate * TAU;
    // The ribbon's outer end is fixed to the barrel, so it rides round with the main wheel.
    spring.mesh.rotation.y = main.mesh.rotation.y;
    spring.set(wind);
  };
  set(0, 0);
  return { root, set };
}
