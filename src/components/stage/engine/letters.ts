import * as THREE from "three";
import { SVGLoader } from "three/addons/loaders/SVGLoader.js";
import { C, INK } from "@/components/world/dolls/brush";
import { GLYPHS } from "@/components/world/glyphs";
import { grow, joined, lacquered, tinted } from "./flats";

/** World units to one em. */
const EM = 3.36;
const THICK = 0.42;
/** String between the hook and the top of the tallest letter, long enough to leave the frame. */
const DROP = 3.4;
const TALL = 0.666;

const shapesOf = (d: string) =>
  new SVGLoader()
    .parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`)
    .paths.flatMap((p) => p.toShapes());

/** Points along a path, without the doubled ones where two curves join. */
const outline = (path: THREE.Path, steps: number) =>
  path
    .getPoints(steps)
    .filter((q, i, all) => q.distanceTo(all[(i + 1) % all.length]!) > (steps > 9 ? 0.5 : 2.5));

/** The highest wood at a given x, so the string meets the letter and not the air. */
function topAt(shapes: THREE.Shape[], x: number) {
  let top = -Infinity;
  for (const shape of shapes) {
    const p = shape.getPoints(8);
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length]!;
      if (a.x === b.x || (a.x - x) * (b.x - x) > 0) return;
      top = Math.max(top, a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y));
    });
  }
  return top;
}

/**
 * A dark board behind the letter, a little wider all round. It is cut flat and not swollen out
 * of the letter, because a swollen contour turns inside out in counters as narrow as these.
 */
function backing(shapes: THREE.Shape[], wide: number, deep: number) {
  const wider = shapes.map((shape) => {
    const board = new THREE.Shape(grow(outline(shape, 9), wide));
    board.holes.push(...shape.holes.map((h) => new THREE.Path(grow(outline(h, 9), wide, -1))));
    return board;
  });
  return new THREE.ExtrudeGeometry(wider, { depth: deep, bevelEnabled: false });
}

/**
 * "Rotera" sawn out of thick board. The word is centred on the root, with every hook on
 * y = 0; each letter hangs below its own hook and can swing round it.
 */
export function buildWordmark(): {
  root: THREE.Group;
  letters: { root: THREE.Group; x: number; width: number }[];
  width: number;
  height: number;
} {
  const root = new THREE.Group();
  const k = EM / 1000;
  const first = GLYPHS[0]!;
  const last = GLYPHS[GLYPHS.length - 1]!;
  const from = first.x + first.box[0];
  const to = last.x + last.box[2];
  const middle = (from + to) / 2;
  const wood = lacquered();
  // Heavy, so the word still reads in front of a busy set.
  const ink = new THREE.MeshBasicMaterial({ color: INK, side: THREE.DoubleSide });

  const letters = GLYPHS.map(({ x, box, d }) => {
    const group = new THREE.Group();
    const centre = (box[0] + box[2]) / 2;
    const shapes = shapesOf(d);
    const bevel = 26;
    const sawn = new THREE.ExtrudeGeometry(shapes, {
      depth: THICK / k - bevel * 2,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: 16,
      bevelOffset: -8,
      bevelSegments: 2,
      curveSegments: 7,
    });
    const hang = (y: number) => (y / 1000 - TALL) * EM - DROP;
    sawn.translate(-centre, 0, -THICK / k / 2 + bevel);
    sawn.scale(k, k, k);
    sawn.translate(0, hang(0), 0);
    // Faces are gold and sawn edges red, told apart by where the wood looks.
    const parts = [tinted(sawn, (nz) => (nz > 0.5 ? "#ffcb38" : "#cf3a12"))];

    // A painted line inside the edge, the way a sign painter finishes a letter.
    const style = SVGLoader.getStrokeStyle(11, INK, "round", "round");
    for (const shape of shapes) {
      const edges = [shape, ...shape.holes].map((path) => outline(path, 12));
      edges.forEach((edge, i) => {
        // Where the wood is too narrow the inner line would cross itself, so it breaks off there.
        const inner = grow(edge, i ? 40 : -40).map((q) =>
          edges.every((other, j) => {
            const clear = i && !j ? 72 : 37;
            return other.every((e) => e.distanceToSquared(q) > clear * clear);
          })
            ? q
            : null,
        );
        const gap = inner.indexOf(null);
        const runs: THREE.Vector2[][] = [[]];
        for (let n = 0; n <= inner.length; n++) {
          const q = inner[(gap + 1 + n) % inner.length];
          if (q && !(gap >= 0 && n === inner.length)) runs[runs.length - 1]!.push(q);
          else runs.push([]);
        }
        for (const run of runs) {
          if (run.length < 4 || new THREE.Path(run).getLength() < 60) continue;
          const trim = SVGLoader.pointsToStroke(run, style, 3, 0.001);
          trim
            .translate(-centre, 0, 0)
            .scale(k, k, 1)
            .translate(0, hang(0), THICK / 2 + 0.004);
          parts.push(tinted(trim, C.rani));
        }
      });
    }

    for (const s of [-1, 1]) {
      const px = centre + s * (box[2] - box[0]) * 0.27;
      const y = hang(topAt(shapes, px));
      const at = (px - centre) * k;
      const path = new THREE.LineCurve3(
        new THREE.Vector3(at * 0.28, 0, 0),
        new THREE.Vector3(at, y + 0.1, 0),
      );
      parts.push(tinted(new THREE.TubeGeometry(path, 1, 0.02, 7), () => "#ffe9c4"));
      parts.push(
        tinted(
          new THREE.TorusGeometry(0.075, 0.026, 8, 20).translate(at, y + 0.07, 0),
          () => "#e0a02c",
        ),
      );
    }
    parts.push(
      tinted(new THREE.TorusGeometry(0.085, 0.03, 8, 20).translate(0, 0.03, 0), () => "#e0a02c"),
    );
    // One string on from the hook, for tall windows that see that high.
    const on = new THREE.LineCurve3(new THREE.Vector3(0, 0.1, 0), new THREE.Vector3(0, 26, 0));
    parts.push(tinted(new THREE.TubeGeometry(on, 1, 0.02, 7), () => "#ffe9c4"));

    const mesh = new THREE.Mesh(joined(parts), wood);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const dark = backing(shapes, 0.07 / k, 0.3 / k)
      .translate(-centre, 0, 0)
      .scale(k, k, k)
      .translate(0, hang(0), -THICK / 2 - 0.03);
    mesh.add(new THREE.Mesh(dark, ink));
    group.add(mesh);

    group.position.x = (x + centre - middle) * k;
    root.add(group);
    return { root: group, x: group.position.x, width: (box[2] - box[0]) * k };
  });
  return { root, letters, width: (to - from) * k, height: DROP + (TALL + 0.009) * EM };
}
