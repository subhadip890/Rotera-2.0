import * as THREE from "three";
import { inkMaterial } from "@/components/world/three/build";
import {
  Board,
  C,
  disc,
  dots,
  INK,
  joined,
  lacquered,
  petal,
  around,
  tinted,
  welded,
} from "./flats";
import { clamp, lerp, smooth, TAU } from "./time";

const BRASS = "#f4b840";

function cast(parts: THREE.BufferGeometry[], metal: number, ink = 0.016) {
  const whole = joined(parts);
  const mesh = new THREE.Mesh(whole, lacquered(metal));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.add(new THREE.Mesh(welded(whole), inkMaterial(ink)));
  return mesh;
}

/** A fat padlock standing on y = 0, 0.9 tall when it is shut. `closed` 1 is shut. */
export function buildLock(): { root: THREE.Group; set(closed: number): void } {
  const root = new THREE.Group();
  const body = new THREE.Shape();
  body.moveTo(-0.2, 0);
  body.bezierCurveTo(-0.38, 0, -0.42, 0.12, -0.42, 0.28);
  body.bezierCurveTo(-0.42, 0.48, -0.3, 0.58, -0.16, 0.58);
  body.lineTo(0.16, 0.58);
  body.bezierCurveTo(0.3, 0.58, 0.42, 0.48, 0.42, 0.28);
  body.bezierCurveTo(0.42, 0.12, 0.38, 0, 0.2, 0);
  body.lineTo(-0.2, 0);
  const deep = 0.3;
  const block = new THREE.ExtrudeGeometry(body, {
    depth: deep - 0.12,
    bevelEnabled: true,
    bevelSize: 0.05,
    bevelOffset: -0.05,
    bevelThickness: 0.06,
    bevelSegments: 5,
    curveSegments: 18,
  }).translate(0, 0, -deep / 2 + 0.06);
  const parts = [tinted(block, BRASS)];
  for (const s of [-1, 1])
    parts.push(
      tinted(
        new THREE.TorusGeometry(0.085, 0.026, 8, 24)
          .rotateX(Math.PI / 2)
          .translate(s * 0.2, 0.585, 0),
        "#d9803a",
      ),
    );
  root.add(cast(parts, 1));

  const face = new Board(0.1);
  face.put({ y: -28 }, () => {
    face.fill(
      around(16, (d) => petal(d, 13, 25, 3.4)),
      "#b4570f",
    );
    face.cut(disc(0, 0, 14.5), C.rani, { ink: 2.4, up: 0.02, thick: 0.03 });
    face.fill(dots(12, 12, 1.1), C.gold);
    face.fill(`${disc(0, -2.6, 4)}M-2 -1L-3.6 8.4H3.6L2 -1Z`, INK);
  });
  face.fill(
    disc(-30, -14, 2.2) + disc(30, -14, 2.2) + disc(-27, -47, 2.2) + disc(27, -47, 2.2),
    INK,
  );
  const paint = new THREE.Mesh(face.geometry(), lacquered());
  paint.position.z = deep / 2 + 0.004;
  root.add(paint);

  // The bow turns and lifts about its right leg, which never leaves the body.
  const hinge = new THREE.Group();
  const bow = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, -0.1, 0),
      ...Array.from({ length: 13 }, (_, i) => {
        const a = (i / 12) * Math.PI;
        return new THREE.Vector3(Math.cos(a) * 0.2 - 0.2, 0.095 + Math.sin(a) * 0.2, 0);
      }),
      new THREE.Vector3(-0.4, -0.02, 0),
    ],
    false,
    "centripetal",
  );
  hinge.add(
    cast(
      [
        tinted(new THREE.TubeGeometry(bow, 64, 0.055, 16), "#cfd9e2"),
        tinted(new THREE.SphereGeometry(0.055, 14, 10).translate(-0.4, -0.02, 0), "#cfd9e2"),
      ],
      1,
      0.014,
    ),
  );
  hinge.position.set(0.2, 0.55, 0);
  root.add(hinge);
  return {
    root,
    set(closed) {
      const k = 1 - clamp(closed);
      // It has to spring up before it can swing aside.
      hinge.position.y = 0.55 + smooth(clamp(k * 1.8)) * 0.15;
      hinge.rotation.y = lerp(0, -2.1, smooth(clamp(k * 1.8 - 0.8)));
    },
  };
}

/** A turned stool with a buttoned cushion, 0.7 tall, feet on y = 0. */
export function buildStool(): { root: THREE.Group } {
  const root = new THREE.Group();
  const v = (p: [number, number][]) => p.map(([x, y]) => new THREE.Vector2(x, y));
  const parts: THREE.BufferGeometry[] = [];
  const leg = (color: string, p: [number, number][]) => ({ color, p });
  const turned = [
    leg(C.gold, [
      [0, 0],
      [0.05, 0],
      [0.062, 0.03],
      [0.045, 0.06],
    ]),
    leg(C.peacock, [
      [0.045, 0.06],
      [0.034, 0.1],
      [0.05, 0.17],
      [0.058, 0.23],
      [0.036, 0.29],
    ]),
    leg(C.gold, [
      [0.036, 0.29],
      [0.06, 0.305],
      [0.06, 0.325],
      [0.036, 0.34],
    ]),
    leg(C.vermilion, [
      [0.036, 0.34],
      [0.05, 0.4],
      [0.05, 0.47],
    ]),
  ];
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) / 4) * TAU;
    for (const { color, p } of turned)
      parts.push(
        tinted(
          new THREE.LatheGeometry(v(p), 20).rotateX(-0.17).translate(0, 0, 0.36).rotateY(a),
          color,
        ),
      );
  }
  parts.push(
    tinted(
      new THREE.TorusGeometry(0.29, 0.02, 8, 40).rotateX(Math.PI / 2).translate(0, 0.3, 0),
      C.gold,
    ),
  );
  parts.push(
    tinted(
      new THREE.LatheGeometry(
        v([
          [0, 0.44],
          [0.4, 0.44],
          [0.43, 0.47],
          [0.43, 0.5],
          [0.4, 0.52],
          [0, 0.52],
        ]),
        56,
      ),
      C.clay,
    ),
  );
  // Cushion in eight gathered wedges, two paints.
  const wedges = 16;
  const around_ = wedges * 6;
  const cushion = new THREE.LatheGeometry(
    v([
      [0.36, 0.52],
      [0.43, 0.54],
      [0.455, 0.59],
      [0.43, 0.645],
      [0.34, 0.68],
      [0.2, 0.694],
      [0.08, 0.684],
      [0, 0.67],
    ]),
    around_,
  );
  const p = cushion.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const r = Math.hypot(x, z);
    const pull = 1 - 0.035 * (r / 0.45) * Math.abs(Math.cos((Math.atan2(x, z) * wedges) / 2)) ** 6;
    p.setXYZ(i, x * pull, p.getY(i), z * pull);
  }
  cushion.computeVertexNormals();
  // Two paints meet along the seams, so no corner may be shared there.
  const cloth = tinted(cushion.toNonIndexed(), C.rani);
  const at = cloth.getAttribute("position");
  const color = cloth.getAttribute("color");
  const gold = new THREE.Color(C.marigold);
  for (let i = 0; i < at.count; i += 3) {
    const x = at.getX(i) + at.getX(i + 1) + at.getX(i + 2);
    const z = at.getZ(i) + at.getZ(i + 1) + at.getZ(i + 2);
    const wedge = Math.floor((((Math.atan2(x, z) / TAU + 1) % 1) * wedges + 0.5) % wedges);
    if (wedge % 2) for (let n = 0; n < 3; n++) color.setXYZ(i + n, gold.r, gold.g, gold.b);
  }
  parts.push(cloth);
  parts.push(
    tinted(
      new THREE.SphereGeometry(0.05, 16, 10).scale(1, 0.55, 1).translate(0, 0.68, 0),
      C.peacock,
    ),
  );
  parts.push(
    tinted(
      new THREE.TorusGeometry(0.435, 0.022, 8, 56).rotateX(Math.PI / 2).translate(0, 0.535, 0),
      C.gold,
    ),
  );
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * TAU;
    parts.push(
      tinted(
        new THREE.ConeGeometry(0.018, 0.06, 6)
          .rotateX(Math.PI)
          .translate(Math.sin(a) * 0.44, 0.49, Math.cos(a) * 0.44),
        i % 2 ? C.white : C.gold,
      ),
    );
  }
  root.add(cast(parts, 0, 0.012));
  return { root };
}
