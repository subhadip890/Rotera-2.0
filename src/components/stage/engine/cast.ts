import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { INK } from "@/components/world/dolls/brush";
import { PEOPLE, person } from "@/components/world/dolls/people";
import { buildDoll, disposeTree } from "@/components/world/three/build";
import { buildLamp, type Lamp } from "@/components/world/three/props";

const contour = () => new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });

/** The shape pushed out along its normals: outlines of any width can then share one draw. */
function swell(geometry: THREE.BufferGeometry, width: number) {
  const g = geometry.clone();
  const at = g.getAttribute("position");
  const n = g.getAttribute("normal");
  for (let i = 0; i < at.count; i++)
    at.setXYZ(
      i,
      at.getX(i) + n.getX(i) * width,
      at.getY(i) + n.getY(i) * width,
      at.getZ(i) + n.getZ(i) * width,
    );
  g.deleteAttribute("uv");
  return g;
}

function join(group: THREE.Group, parts: THREE.BufferGeometry[], material: THREE.Material) {
  if (!parts.length) return;
  const mesh = new THREE.Mesh(mergeGeometries(parts), material);
  parts.forEach((g) => g.dispose());
  group.add(mesh);
  return mesh;
}

/** Folds thirty-odd turned pieces into a handful of draws. Painted ones keep their own sheet. */
export function fold(group: THREE.Group) {
  const lots = { gloss: [] as THREE.BufferGeometry[], matte: [] as THREE.BufferGeometry[] };
  const ink: THREE.BufferGeometry[] = [];
  let gloss: THREE.MeshPhysicalMaterial | undefined;
  let matte: THREE.MeshPhysicalMaterial | undefined;
  for (const mesh of [...group.children]) {
    if (!(mesh instanceof THREE.Mesh)) continue;
    mesh.updateMatrix();
    const material = mesh.material as THREE.MeshPhysicalMaterial;
    const outline = mesh.children[0];
    if (outline instanceof THREE.Mesh) {
      const { width } = (outline.material as THREE.Material).userData as { width: number };
      ink.push(swell(mesh.geometry, width).applyMatrix4(mesh.matrix));
      mesh.remove(outline);
    }
    if (material.map) continue;
    const g = mesh.geometry.clone().applyMatrix4(mesh.matrix);
    g.deleteAttribute("uv");
    const { r, g: green, b } = material.color;
    const paint = new Float32Array(g.getAttribute("position").count * 3);
    for (let i = 0; i < paint.length; i += 3) paint.set([r, green, b], i);
    g.setAttribute("color", new THREE.BufferAttribute(paint, 3));
    const shiny = !(material.userData as { matte?: boolean }).matte;
    lots[shiny ? "gloss" : "matte"].push(g);
    if (shiny) gloss ??= material;
    else matte ??= material;
    group.remove(mesh);
    mesh.geometry.dispose();
  }
  for (const [parts, material] of [
    [lots.gloss, gloss],
    [lots.matte, matte],
  ] as const) {
    if (!material) continue;
    material.color.set("#ffffff");
    material.vertexColors = true;
    material.side = THREE.DoubleSide;
    const mesh = join(group, parts, material);
    if (mesh) mesh.castShadow = mesh.receiveShadow = true;
  }
  // After the paint it surrounds, so what it covers never has to be filled in.
  const outline = join(group, ink, contour());
  if (outline) outline.renderOrder = 1;
}

export type Actor = {
  root: THREE.Group;
  head: THREE.Group;
  height: number;
  materials: THREE.MeshPhysicalMaterial[];
  lamp: Lamp;
};

/** One doll and its oil lamp. Keys past the last person start the line of people again. */
export function buildActor(key: number): Actor {
  const doll = buildDoll(person(key % PEOPLE.length));
  fold(doll.head);
  fold(doll.root);
  const materials: THREE.MeshPhysicalMaterial[] = [];
  doll.root.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshPhysicalMaterial)
      materials.push(o.material);
  });
  return { root: doll.root, head: doll.head, height: doll.height, materials, lamp: buildLamp() };
}

export function dropActor(actor: Actor) {
  disposeTree(actor.root);
  disposeTree(actor.lamp.root);
}
