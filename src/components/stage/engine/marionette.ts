import * as THREE from "three";
import { inkMaterial } from "@/components/world/three/build";
import { seatAngle } from "@/components/world/dolls/layout";
import { C, joined, lacquered, tinted, welded } from "./flats";
import { chance, clamp, easeIn, easeOut, lerp, TAU } from "./time";

type Rib = { at: [number, number, number]; r: [number, number] };

/** Skins a smooth limb over ribs: oval sections along a curve, closed at both ends. */
function limb(ribs: Rib[], rows = 40, sides = 28) {
  const spine = new THREE.CatmullRomCurve3(ribs.map((r) => new THREE.Vector3(...r.at)));
  const frames = spine.computeFrenetFrames(rows, false);
  const width = new THREE.CatmullRomCurve3(ribs.map((r) => new THREE.Vector3(r.r[0], r.r[1], 0)));
  const position: number[] = [];
  const index: number[] = [];
  const p = new THREE.Vector3();
  const r = new THREE.Vector3();
  const lead = new THREE.Vector3(1, 0, 0);
  for (let i = 0; i <= rows; i++) {
    const k = i / rows;
    spine.getPoint(k, p);
    width.getPoint(k, r);
    const t = frames.tangents[i]!;
    // Sections stay square to the audience: one axis along x as far as the limb allows.
    const across = lead.clone().addScaledVector(t, -lead.dot(t)).normalize();
    const depth = new THREE.Vector3().crossVectors(t, across);
    // Round off the ends.
    const cap = Math.min(
      1,
      Math.sqrt(1 - (1 - Math.min(1, k * 7)) ** 2),
      Math.sqrt(1 - (1 - Math.min(1, (1 - k) * 7)) ** 2),
    );
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const x = Math.cos(a) * r.x * cap;
      const z = Math.sin(a) * r.y * cap;
      position.push(
        p.x + across.x * x + depth.x * z,
        p.y + across.y * x + depth.y * z,
        p.z + across.z * x + depth.z * z,
      );
      if (i < rows) {
        const n = i * sides + s;
        const m = i * sides + ((s + 1) % sides);
        index.push(n, m, n + sides, m, m + sides, n + sides);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const SKIN = "#d08a50";

/** A big turned hand closed round the beam, seen from the knuckles. The beam runs along x at 0,0. */
function buildHand() {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(
    tinted(
      limb([
        { at: [0.02, 3.9, -0.35], r: [0.62, 0.5] },
        { at: [0.02, 3.2, -0.3], r: [0.68, 0.52] },
        { at: [0, 2.55, -0.2], r: [1.02, 0.56] },
        { at: [0, 1.75, -0.08], r: [1.24, 0.56] },
        { at: [0, 1.1, 0.02], r: [1.18, 0.46] },
        { at: [0, 0.75, 0.02], r: [1.05, 0.34] },
      ]),
      SKIN,
    ),
  );
  const fingers: [x: number, top: number, long: number, fat: number][] = [
    [-0.87, 1.42, 1, 0.31],
    [-0.29, 1.54, 1.08, 0.325],
    [0.3, 1.48, 1.04, 0.31],
    [0.87, 1.3, 0.94, 0.275],
  ];
  for (const [x, top, long, fat] of fingers) {
    parts.push(
      tinted(
        limb(
          [
            { at: [x * 0.92, top + 0.35, -0.05], r: [fat * 0.9, fat * 0.8] },
            { at: [x, top, 0.32], r: [fat * 1.12, fat * 1.05] },
            { at: [x, top - 0.62 * long, 0.72], r: [fat, fat] },
            { at: [x, top - 1.22 * long, 0.74], r: [fat * 1.02, fat * 1.02] },
            { at: [x, top - 1.74 * long, 0.44], r: [fat * 0.94, fat * 0.92] },
            { at: [x, top - 1.86 * long, -0.02], r: [fat * 0.8, fat * 0.76] },
          ],
          36,
          22,
        ),
        SKIN,
      ),
    );
  }
  parts.push(
    tinted(
      limb(
        [
          { at: [-0.95, 2.2, -0.05], r: [0.36, 0.36] },
          { at: [-1.38, 1.6, 0.25], r: [0.4, 0.38] },
          { at: [-1.5, 0.9, 0.66], r: [0.33, 0.33] },
          { at: [-1.16, 0.42, 1.06], r: [0.33, 0.3] },
          { at: [-0.7, 0.24, 1.2], r: [0.29, 0.24] },
        ],
        36,
        22,
      ),
      SKIN,
    ),
  );
  parts.push(
    tinted(
      new THREE.SphereGeometry(0.2, 22, 14)
        .scale(1.2, 0.85, 0.4)
        .rotateZ(-0.3)
        .rotateY(0.12)
        .translate(-0.74, 0.27, 1.38),
      C.rani,
    ),
  );
  // A gold ring with a stone, on the ring finger.
  parts.push(
    tinted(
      new THREE.TorusGeometry(0.33, 0.062, 12, 36)
        .rotateX(Math.PI / 2 - 0.5)
        .translate(0.3, 1.02, 0.64),
      C.gold,
    ),
    tinted(
      new THREE.SphereGeometry(0.15, 16, 12).scale(1, 1, 0.7).translate(0.3, 1.0, 1.0),
      "#19a7a8",
    ),
  );

  // Shirt cuff, then a striped sleeve that runs on up out of the picture.
  const oval = (g: THREE.BufferGeometry) => g.scale(1, 1, 0.82).translate(0.02, 0, -0.34);
  const turned = (p: [number, number][], sides = 72) =>
    oval(
      new THREE.LatheGeometry(
        p.map(([x, y]) => new THREE.Vector2(x, y)),
        sides,
      ),
    );
  parts.push(
    tinted(
      turned([
        [0.7, 3.32],
        [0.98, 3.26],
        [1.04, 3.34],
        [1.06, 4.0],
        [0.9, 4.1],
      ]),
      C.white,
    ),
  );
  parts.push(
    tinted(
      oval(new THREE.TorusGeometry(1.05, 0.024, 8, 72).rotateX(Math.PI / 2).translate(0, 3.48, 0)),
      C.rani,
    ),
  );
  parts.push(
    tinted(
      new THREE.SphereGeometry(0.12, 18, 12).scale(1, 1, 0.6).translate(0.02, 3.72, 0.55),
      C.gold,
    ),
  );
  const stripes = 18;
  const sides = stripes * 5;
  const sleeve = turned(
    [
      [1.0, 3.86],
      [1.3, 3.78],
      [1.38, 3.86],
      [1.4, 4.2],
      [1.52, 6],
      [1.8, 9],
      [2.3, 14],
    ],
    sides,
  ).toNonIndexed();
  const painted = tinted(sleeve, C.indigo);
  const at = painted.getAttribute("position");
  const color = painted.getAttribute("color");
  const pale = new THREE.Color("#ffe9c4");
  // Six vertices to a square and six squares up: the stripe is the same all the way.
  for (let i = 0; i < at.count; i += 3) {
    const x = (at.getX(i) + at.getX(i + 1) + at.getX(i + 2)) / 3 - 0.02;
    const z = ((at.getZ(i) + at.getZ(i + 1) + at.getZ(i + 2)) / 3 + 0.34) / 0.82;
    const s = Math.floor(((Math.atan2(x, z) / TAU + 1) % 1) * sides + 1e-3);
    if (s % 5 < 2) for (let v = 0; v < 3; v++) color.setXYZ(i + v, pale.r, pale.g, pale.b);
  }
  sleeve.dispose();
  parts.push(painted);
  parts.push(
    tinted(
      oval(new THREE.TorusGeometry(1.39, 0.06, 10, 80).rotateX(Math.PI / 2).translate(0, 3.9, 0)),
      C.marigold,
    ),
  );
  return parts;
}

/** A plank from the middle out to a tie, with painted bands and an eye for the string. */
function arm(a: number, reach: number) {
  const s = new THREE.Shape();
  const w = 0.17;
  const end = reach + 0.24;
  s.moveTo(0, -w * 1.25);
  s.bezierCurveTo(end * 0.4, -w * 1.25, end * 0.5, -w * 0.72, end - w, -w);
  s.absarc(end - w, 0, w, -Math.PI / 2, Math.PI / 2, false);
  s.bezierCurveTo(end * 0.5, w * 0.72, end * 0.4, w * 1.25, 0, w * 1.25);
  const plank = new THREE.ExtrudeGeometry(s, {
    depth: 0.12,
    bevelEnabled: true,
    bevelSize: 0.03,
    bevelThickness: 0.035,
    bevelSegments: 3,
    curveSegments: 12,
  }).translate(0, 0, -0.06);
  const parts = [tinted(plank, C.clay)];
  [C.gold, C.white, C.rani].forEach((color, i) =>
    parts.push(
      tinted(
        new THREE.BoxGeometry(0.085, 0.33 - i * 0.012, 0.21).translate(
          reach - 0.34 - i * 0.12,
          0,
          0,
        ),
        color,
      ),
    ),
  );
  parts.push(
    tinted(
      new THREE.TorusGeometry(0.07, 0.024, 8, 22).rotateX(Math.PI / 2).translate(reach, 0, -0.17),
      C.gold,
    ),
  );
  parts.push(
    tinted(
      new THREE.CylinderGeometry(0.075, 0.075, 0.05, 20)
        .rotateX(Math.PI / 2)
        .translate(reach, 0, 0.1),
      C.gold,
    ),
  );
  // Drawn upright, laid flat, then swung round to its tie. -z is the back.
  return parts.map((g) => g.rotateX(-Math.PI / 2).rotateY(Math.PI / 2 - a));
}

const STEPS = 40;
const SIDES = 6;

/**
 * The hand that holds the strings. `bar` carries the hand with it, so tilting the bar tilts
 * the whole grip. `ties` are in the space of `bar`; the last one is in the middle, for the pot.
 */
export function buildMarionette(count: number): {
  root: THREE.Group;
  bar: THREE.Group;
  ties: THREE.Vector3[];
  string(i: number, from: THREE.Vector3, to: THREE.Vector3, cut: number): void;
} {
  const root = new THREE.Group();
  const bar = new THREE.Group();
  root.add(bar);
  const reach = 2.85;
  const parts = buildHand();
  const ties: THREE.Vector3[] = [];
  for (let i = 0; i < count; i++) {
    const a = seatAngle(i, count);
    parts.push(...arm(a, reach));
    ties.push(new THREE.Vector3(Math.sin(a) * reach, -0.2, -Math.cos(a) * reach));
  }
  ties.push(new THREE.Vector3(0, -0.24, 0));
  parts.push(
    tinted(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 36), C.vermilion),
    tinted(new THREE.TorusGeometry(0.36, 0.04, 10, 40).rotateX(Math.PI / 2), C.gold),
    tinted(new THREE.TorusGeometry(0.075, 0.026, 8, 22).translate(0, -0.2, 0), C.gold),
  );
  const whole = joined(parts);
  const mesh = new THREE.Mesh(whole, lacquered());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.add(new THREE.Mesh(welded(whole), inkMaterial(0.03)));
  bar.add(mesh);

  /* All strings live in one mesh; `string` rewrites its own stretch of it. */
  const rows = STEPS + 1;
  const ringSize = rows * SIDES;
  // Two tubes to a string: above the cut and below it.
  const total = ties.length * 2 * ringSize;
  const position = new THREE.BufferAttribute(new Float32Array(total * 3), 3);
  const normal = new THREE.BufferAttribute(new Float32Array(total * 3), 3);
  const index: number[] = [];
  for (let t = 0; t < ties.length * 2; t++)
    for (let i = 0; i < STEPS; i++)
      for (let s = 0; s < SIDES; s++) {
        const a = t * ringSize + i * SIDES + s;
        const b = t * ringSize + i * SIDES + ((s + 1) % SIDES);
        index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES);
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", position);
  g.setAttribute("normal", normal);
  g.setIndex(index);
  const cord = new THREE.Mesh(
    g,
    new THREE.MeshStandardMaterial({
      color: "#fff1d2",
      emissive: "#8a744c",
      roughness: 0.8,
      side: THREE.DoubleSide,
    }),
  );
  const edge = new THREE.Mesh(g, inkMaterial(0.013));
  cord.frustumCulled = edge.frustumCulled = false;
  cord.add(edge);
  root.add(cord);

  const points = Array.from({ length: rows }, () => new THREE.Vector3());
  const tangent = new THREE.Vector3();
  const u = new THREE.Vector3();
  const v = new THREE.Vector3();
  const write = (tube: number, radius: number) => {
    for (let i = 0; i < rows; i++) {
      tangent
        .subVectors(points[Math.min(rows - 1, i + 1)]!, points[Math.max(0, i - 1)]!)
        .normalize();
      u.set(1, 0, 0).addScaledVector(tangent, -tangent.x);
      if (u.lengthSq() < 0.01) u.set(0, 0, 1).addScaledVector(tangent, -tangent.z);
      u.normalize();
      v.crossVectors(tangent, u);
      const p = points[i]!;
      for (let s = 0; s < SIDES; s++) {
        const a = (s / SIDES) * TAU;
        const x = u.x * Math.cos(a) + v.x * Math.sin(a);
        const y = u.y * Math.cos(a) + v.y * Math.sin(a);
        const z = u.z * Math.cos(a) + v.z * Math.sin(a);
        const n = tube * ringSize + i * SIDES + s;
        position.setXYZ(n, p.x + x * radius, p.y + y * radius, p.z + z * radius);
        normal.setXYZ(n, x, y, z);
      }
    }
    position.needsUpdate = true;
    normal.needsUpdate = true;
  };

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  return {
    root,
    bar,
    ties,
    string(i, from, to, cut) {
      if (i < 0 || i >= ties.length) return;
      root.updateWorldMatrix(true, false);
      root.worldToLocal(a.copy(from));
      root.worldToLocal(b.copy(to));
      const c = clamp(cut);
      const at = 0.42 + chance(i + 3) * 0.16;
      const side = chance(i + 11) * TAU;
      const long = a.distanceTo(b);
      const thin = 0.024 * (1 - clamp((c - 0.82) / 0.18));

      // Above the cut: springs back up and curls round itself.
      const up = easeOut(clamp(c * 1.5));
      for (let n = 0; n < rows; n++) {
        const k = n / STEPS;
        const p = points[n]!.lerpVectors(a, b, k * at * lerp(1, 0.42, up));
        const r = up * k * k * long * 0.07;
        const w = side + k * k * up * 13 + c * 5;
        p.x += Math.cos(w) * r;
        p.z += Math.sin(w) * r;
        p.y += Math.sin(k * 9 + c * 16) * 0.05 * long * up * k * (1 - c) + r * 1.4;
      }
      write(i * 2, thin);

      // Below it: the loose end drops, and lies in coils round what it was tied to.
      const down = easeIn(clamp(c * 1.25));
      for (let n = 0; n < rows; n++) {
        const k = 1 - n / STEPS;
        const p = points[n]!.lerpVectors(b, a, k * (1 - at) * (1 - down * 0.94));
        const r = down * k * 0.42;
        const w = side + k * down * 15;
        p.x += Math.cos(w) * r + Math.sin(k * 6 + c * 9) * 0.06 * long * k * down * (1 - down) * 2;
        p.z += Math.sin(w) * r;
      }
      write(i * 2 + 1, c > 0 || at < 1 ? thin : 0);
    },
  };
}
