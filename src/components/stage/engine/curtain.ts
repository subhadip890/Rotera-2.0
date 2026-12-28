import * as THREE from "three";
import { hasCoat } from "@/components/world/three/build";
import { LAMPLIGHT, lamplight } from "./light";

/*
 * The cloth is folded in the vertex shader, so a frame costs two uniforms and not nine
 * thousand vertices. u runs from the wall to the leading edge, v from the rail to the hem.
 */
const FOLD = /* glsl */ `
uniform float uOpen, uClock, uSide;
uniform vec2 uSize;
varying vec3 vCloth;

// The rail pulls and the hem follows, but both start and arrive together.
float drawn(float v) {
  return uOpen - 0.3 * v * v * uOpen * (1.0 - uOpen);
}

// w is the height of the fold, -1 in the valley and 1 on the ridge.
vec4 cloth(vec2 uv) {
  float half_ = uSize.x * 0.5;
  float e = drawn(uv.y);
  float lead = mix(-0.02, 1.08, pow(e, 1.35)) * half_;
  // It hangs gathered at the side of the stage before it leaves altogether.
  float wall = (1.02 + 0.3 * smoothstep(0.75, 1.0, e)) * half_;
  float span = (wall - lead) / half_;
  float phase = uv.x * 75.0 + 1.5 * sin(uv.x * 11.0 + 0.6) + 0.45 * sin(uv.y * 2.6 + uv.x * 17.0);
  // What the cloth loses in width it has to put into depth.
  float deep = half_ * mix(0.036, 0.058, clamp((1.04 - span) / 0.8, 0.0, 1.0));
  // No two folds are pulled alike.
  deep *= 0.8 + 0.28 * sin(uv.x * 23.0 + 1.0);
  float fall = 0.45 + 0.55 * smoothstep(0.0, 0.5, uv.y);
  float x = mix(wall, lead, uv.x);
  x += cos(phase) * deep * 0.42 * fall * step(0.001, uv.x) * step(uv.x, 0.999);
  x += half_ * 0.012 * uv.y * uv.y * sin(uClock * 0.7 + uv.x * 4.0);
  float fold = (sin(phase) + 0.3 * sin(phase * 2.0 + 1.3)) / 1.2;
  float z = fold * 1.2 * deep * fall;
  z += half_ * 0.016 * uv.y * sin(uClock * 0.9 + uv.x * 6.0 + uv.y * 2.0);
  // Where the two meet, one lies over the other.
  z += half_ * 0.02 * step(0.0, uSide);
  return vec4(x * uSide, uSize.y * (0.54 - 1.04 * uv.y), z, fold);
}
`;

/** Where one corner of the grid hangs, and which way the cloth looks there. */
const HANG = /* glsl */ `
vec2 cuv = vec2(uv.x, 1.0 - uv.y);
vec4 here = cloth(cuv);
vec3 du = cloth(cuv + vec2(0.0012, 0.0)).xyz - cloth(cuv - vec2(0.0012, 0.0)).xyz;
vec3 dv = cloth(cuv + vec2(0.0, 0.01)).xyz - cloth(cuv - vec2(0.0, 0.01)).xyz;
vec3 objectNormal = normalize(cross(du, dv));
if (objectNormal.z < 0.0) objectNormal = -objectNormal;
vCloth = vec3(cuv, here.w);
`;
const HUNG = "vec3 transformed = here.xyz;";
const PARS = "#include <common>\nuniform vec2 uSize;\nvarying vec3 vCloth;";

const COLOR = /* glsl */ `
{
  vec2 uv = vCloth.xy;
  float half_ = uSize.x * 0.5;
  float w = half_ * 1.04;
  vec2 at = vec2(uv.x * w, uv.y * uSize.y);
  float unit = half_ * 0.1;
  // Valleys between the folds hold no light.
  diffuseColor.rgb *= mix(0.16, 1.1, smoothstep(-1.05, 0.75, vCloth.z));
  // The rail shades the top of the cloth.
  diffuseColor.rgb *= mix(0.5, 1.0, smoothstep(0.0, 0.4, uv.y));

  // Block print: a lotus in every other square.
  vec2 cell = at / (unit * 1.5);
  cell.x += 0.5 * mod(floor(cell.y), 2.0);
  vec2 p = fract(cell) - 0.5;
  float a = atan(p.x, -p.y);
  float r = length(p) * 2.0;
  float aa = fwidth(r) + 1e-4;
  float flower = 0.36 + 0.16 * abs(cos(a * 3.0));
  float inside = step(uv.y, 0.86) * step(uv.x, 0.93);
  vec3 gold = vec3(0.95, 0.42, 0.012);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.012, 0.09), inside * (1.0 - smoothstep(flower, flower + aa, r)));
  diffuseColor.rgb = mix(diffuseColor.rgb, gold, inside * 0.9 * (1.0 - smoothstep(flower * 0.62, flower * 0.62 + aa, r)));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.005, 0.06), inside * (1.0 - smoothstep(0.1, 0.1 + aa, r)));

  // Braid along the leading edge and above the hem, fringe under it.
  float hem = (1.0 - uv.y) * uSize.y / unit;
  float edge = (1.0 - uv.x) * w / unit;
  vec3 ink = vec3(0.012, 0.006, 0.019);
  float fringe = 1.25;
  float band = min(abs(hem - fringe - 0.32), edge > 0.5 ? 9.0 : abs(edge - 0.22) + 0.1);
  float along = hem < fringe + 0.7 ? at.x : at.y;
  if (hem > fringe && band < 0.38) {
    diffuseColor.rgb = ink;
    if (band < 0.32) {
      diffuseColor.rgb = gold * mix(0.55, 1.0, smoothstep(-1.0, 0.9, vCloth.z));
      vec2 q = vec2(fract(along / (unit * 0.42)) - 0.5, (band) * 1.4);
      if (length(q) < 0.24) diffuseColor.rgb = vec3(0.45, 0.004, 0.07);
    }
  }
  if (hem <= fringe) {
    float strand = fract(at.x / (unit * 0.17));
    float long_ = 0.12 + 0.1 * sin(floor(at.x / (unit * 0.17)) * 12.9);
    if (hem < long_ || (hem < fringe * 0.8 && abs(strand - 0.5) > 0.4)) discard;
    diffuseColor.rgb = mix(gold * 1.05, gold * 0.35, smoothstep(0.18, 0.48, abs(strand - 0.5)));
    diffuseColor.rgb *= mix(0.45, 1.05, smoothstep(-1.0, 0.9, vCloth.z));
    if (abs(hem - fringe * 0.84) < 0.07) diffuseColor.rgb = ink;
  }
}
`;

/** Two velvet drapes that together cover width x height, centred on the origin. */
export function buildCurtain(): {
  root: THREE.Group;
  set(open: number, clock: number, width: number, height: number): void;
} {
  const root = new THREE.Group();
  const shared = {
    uOpen: { value: 0 },
    uClock: { value: 0 },
    uSize: { value: new THREE.Vector2(10, 6) },
  };
  // The grid carries only u and v; the shader puts it in the world.
  const sheet = new THREE.PlaneGeometry(1, 1, 260, 28);

  for (const side of [-1, 1]) {
    const cloth = { color: "#a90f44", side: THREE.DoubleSide };
    const uniforms = { ...shared, uSide: { value: side } };
    let velvet: THREE.Material;
    if (hasCoat()) {
      velvet = new THREE.MeshPhysicalMaterial({
        ...cloth,
        roughness: 0.88,
        sheen: 0.55,
        sheenRoughness: 0.35,
        sheenColor: new THREE.Color("#ff2f6e"),
        envMapIntensity: 0.4,
      });
      velvet.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", `#include <common>\n${FOLD}`)
          .replace("#include <beginnormal_vertex>", HANG)
          .replace("#include <begin_vertex>", HUNG);
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", PARS)
          .replace("#include <color_fragment>", `#include <color_fragment>\n${COLOR}`)
          // The mirrored drape is wound the other way round, and three would turn its normals
          // to the wall. They already face the audience on both sides.
          .replace(
            "#include <normal_fragment_begin>",
            "#include <normal_fragment_begin>\nnormal *= faceDirection;\nnonPerturbedNormal = normal;",
          )
          .replace(
            "#include <emissivemap_fragment>",
            "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.12;",
          );
      };
    } else {
      // The grid is fine enough to be lit at its corners.
      velvet = new THREE.MeshBasicMaterial(cloth);
      velvet.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms, lamplight);
        shader.vertexShader = shader.vertexShader
          .replace(
            "#include <common>",
            `#include <common>\n${FOLD}\n${LAMPLIGHT}\nvarying vec3 vLit;`,
          )
          .replace(
            "#include <begin_vertex>",
            `${HANG}\n${HUNG}
vLit = 0.12 + lamplight((modelMatrix * vec4(transformed, 1.0)).xyz, normalize(mat3(modelMatrix) * objectNormal));`,
          );
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", `${PARS}\nvarying vec3 vLit;`)
          .replace("#include <color_fragment>", `${COLOR}\ndiffuseColor.rgb *= vLit;`);
      };
    }
    velvet.customProgramCacheKey = () => "velvet";
    const mesh = new THREE.Mesh(sheet, velvet);
    // The shader moves the cloth, so its box says nothing about where it is.
    mesh.frustumCulled = false;
    // Hung first: whatever it covers then never has to be painted.
    mesh.renderOrder = -1;
    root.add(mesh);
  }

  return {
    root,
    set(open, clock, width, height) {
      shared.uOpen.value = open;
      shared.uClock.value = clock;
      shared.uSize.value.set(width, height);
    },
  };
}
