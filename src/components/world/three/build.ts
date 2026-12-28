import * as THREE from "three";
import { Brush, INK, turn, type Pt, type Shape } from "../dolls/brush";
import { footOf, HEAD, topOf, type Part, type Person } from "../dolls/people";

/** How much work goes into each piece. Set once, before anything is built. */
const finish = { paint: 1, turning: 1, coat: true };
/**
 * `paint` scales the painted sheets, `turning` the facets of turned wood. Without `coat` the
 * lacquer keeps its shine but loses its second layer, which weak graphics chips pay dearly for.
 */
export const setFinish = (to: Partial<typeof finish>) => Object.assign(finish, to);
export const hasCoat = () => finish.coat;

/** Wraps a painted sheet round a turned form. */
export function paintTexture(shapes: Shape[], ground: string, full = 1024) {
  const size = full * finish.paint;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size / 2;
  // Painted in ordinary memory: a canvas kept on the graphics card can come back black.
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, size, size / 2);
  ctx.scale(size / 400, size / 400);
  drawShapes(ctx, shapes);
  return toTexture(canvas);
}

export function toTexture(canvas: HTMLCanvasElement) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = finish.coat ? 8 : 4;
  return texture;
}

export function drawShapes(ctx: CanvasRenderingContext2D, shapes: Shape[]) {
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const s of shapes) {
    const path = new Path2D(s.d);
    ctx.globalAlpha = s.o ?? 1;
    if (s.fill) {
      ctx.fillStyle = s.fill;
      ctx.fill(path);
    }
    if (s.stroke && s.w) {
      ctx.strokeStyle = s.stroke;
      ctx.lineWidth = s.w;
      ctx.stroke(path);
    }
  }
  ctx.globalAlpha = 1;
}

/** Turned on a lathe, with the front of the paint facing +z. */
export function lathe(points: Pt[], rows = 36, segments = 56) {
  return new THREE.LatheGeometry(
    turn(points, Math.max(6, Math.round(rows * finish.turning))).map(
      ([x, y]) => new THREE.Vector2(x, y),
    ),
    Math.max(14, Math.round(segments * finish.turning)),
    Math.PI,
  );
}

export function lacquer(color: string, map?: THREE.Texture, matte = false) {
  const coat = !matte && finish.coat;
  const material = new THREE.MeshPhysicalMaterial({
    color: map ? "#ffffff" : color,
    map: map ?? null,
    roughness: matte ? 0.9 : coat ? 0.42 : 0.24,
    clearcoat: coat ? 1 : 0,
    clearcoatRoughness: 0.16,
    envMapIntensity: matte ? 0.5 : 0.85,
  });
  material.userData = { matte };
  return material;
}

/** Painted contour: the same form pushed out along its normals and seen from inside. */
export function inkMaterial(width: number) {
  const material = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms["swell"] = { value: width };
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "uniform float swell;\nvoid main() {")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ntransformed += normal * swell;",
      );
  };
  material.customProgramCacheKey = () => "ink";
  material.userData = { width };
  return material;
}

export function inked(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  ink: THREE.Material | null,
) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (ink) mesh.add(new THREE.Mesh(geometry, ink));
  return mesh;
}

export function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh || o instanceof THREE.Sprite)) return;
    o.geometry.dispose();
    const materials = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of materials) {
      (m as THREE.MeshStandardMaterial).map?.dispose();
      m.dispose();
    }
  });
}

function buildPart(part: Part, ink: THREE.Material) {
  let geometry: THREE.BufferGeometry;
  let map: THREE.Texture | undefined;
  if (part.kind === "lathe") {
    geometry = lathe(part.p, 24, 44);
    if (part.art) {
      const brush = new Brush();
      part.art(brush);
      map = paintTexture(brush.shapes, part.color, 512);
    }
  } else if (part.kind === "ball") {
    geometry = new THREE.SphereGeometry(part.r, 22, 16);
    if (part.s) geometry.scale(...part.s);
  } else {
    geometry = new THREE.TorusGeometry(part.R, part.r, 12, 36);
  }
  const material = lacquer(part.color, map, part.matte);
  if (part.kind === "lathe") material.side = THREE.DoubleSide;
  const mesh = inked(geometry, material, ink);
  mesh.castShadow = part.kind === "lathe" || (part.kind === "ball" && part.r > 0.2);
  mesh.position.set(...part.at);
  if (part.rot) mesh.rotation.set(...part.rot);
  return mesh;
}

export type Doll = {
  root: THREE.Group;
  head: THREE.Group;
  height: number;
  materials: THREE.MeshPhysicalMaterial[];
};

export function buildDoll(person: Person): Doll {
  const root = new THREE.Group();
  const ink = inkMaterial(0.02);
  const inkFine = inkMaterial(0.012);

  const bodyArt = new Brush();
  person.paintBody(bodyArt);
  root.add(
    inked(lathe(person.body), lacquer("", paintTexture(bodyArt.shapes, person.garment)), ink),
  );
  const foot = footOf(person.body)[0];
  const base = inked(
    lathe([
      [foot + 0.05, 0],
      [foot + 0.09, 0.04],
      [foot + 0.05, 0.08],
      [foot - 0.1, 0.09],
    ]),
    lacquer("#f9ae1f"),
    ink,
  );
  root.add(base);

  const head = new THREE.Group();
  const headArt = new Brush();
  person.paintHead(headArt);
  const skull = inked(lathe(HEAD, 40), lacquer("", paintTexture(headArt.shapes, person.skin)), ink);
  skull.scale.set(person.headScale[0], person.headScale[1], person.headScale[0] * 0.96);
  head.add(skull);
  for (const part of person.parts) head.add(buildPart(part, inkFine));
  const bodyTop = topOf(person.body);
  head.position.y = bodyTop - 0.05;
  root.add(head);

  const materials: THREE.MeshPhysicalMaterial[] = [];
  root.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshPhysicalMaterial)
      materials.push(o.material);
  });
  return { root, head, height: bodyTop + 1, materials };
}
