import * as THREE from "three";
import { lerp } from "./time";

const DAY = new THREE.Color("#fff0d2");
const NIGHT = new THREE.Color("#8f9dff");
const KEY = new THREE.Vector3(-4.6, 9.5, 6);
const RIM = new THREE.Vector3(5.5, 6, -7);
/** The oil lamps together: one warm light over the middle of the table. */
const LAMPS = { y: 1.3, reach: 11, decay: 1.5 };

/**
 * The same lamps once more, for paint that is lit corner by corner instead of pixel by pixel.
 * Flat boards look no different for it, and weak graphics chips do a fifth less work.
 */
export const lamplight = {
  keyFrom: { value: KEY.clone().normalize() },
  keyGlow: { value: new THREE.Color() },
  rimFrom: { value: RIM.clone().normalize() },
  rimGlow: { value: new THREE.Color() },
  skyGlow: { value: new THREE.Color() },
  groundGlow: { value: new THREE.Color() },
  lampGlow: { value: new THREE.Color() },
  room: { value: null as THREE.Texture | null },
  roomEnd: { value: 0 },
  roomGlow: { value: 0 },
};

export const LAMPLIGHT = /* glsl */ `
uniform vec3 keyFrom, keyGlow, rimFrom, rimGlow, skyGlow, groundGlow, lampGlow;
uniform samplerCube room;
uniform float roomEnd, roomGlow;
vec3 lamplight(vec3 at, vec3 n) {
  vec3 light = keyGlow * max(dot(n, keyFrom), 0.0) + rimGlow * max(dot(n, rimFrom), 0.0);
  light += mix(groundGlow, skyGlow, 0.5 + 0.5 * n.y);
  vec3 to = vec3(0.0, ${LAMPS.y.toFixed(1)}, 0.0) - at;
  float far = length(to);
  float fade = pow(far, -${LAMPS.decay.toFixed(1)}) * pow2(saturate(1.0 - pow4(far / ${LAMPS.reach.toFixed(1)})));
  light += lampGlow * max(dot(n, to / far), 0.0) * fade;
  return light * RECIPROCAL_PI + textureLod(room, n, roomEnd).rgb * roomGlow;
}
`;

/** Reflections for the lacquer: three soft boxes and a row of footlights in a dark room. */
export function buildEnvironment(renderer: THREE.WebGLRenderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color("#2b2436");
  const box = (
    color: string,
    power: number,
    w: number,
    h: number,
    at: [number, number, number],
  ) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(power),
        side: THREE.DoubleSide,
      }),
    );
    mesh.position.set(...at);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  box("#fff3dd", 9, 5, 4, [-5, 6, 4]);
  box("#ffffff", 4, 2, 7, [7, 3, 2]);
  box("#cfe0ff", 3.5, 8, 2.5, [2, 5, -7]);
  box("#ffb45a", 3, 9, 0.7, [0, -2.4, 7]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.03);
  pmrem.dispose();
  lamplight.room.value = target.texture;
  lamplight.roomEnd.value = target.texture.mipmaps!.length - 1;
  room.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    (o.material as THREE.Material).dispose();
  });
  return target;
}

/** The lamps over, behind and in front of the stage. */
export class LightRig {
  root = new THREE.Group();
  key = new THREE.DirectionalLight(DAY, 2.5);
  private rim = new THREE.DirectionalLight("#cfe4ff", 0.9);
  private fill = new THREE.HemisphereLight("#fff6e6", "#7a5a6a", 0.8);
  private foot = new THREE.DirectionalLight("#ffb45a", 0.35);
  private lamps = new THREE.PointLight("#ff9c2e", 0, LAMPS.reach, LAMPS.decay);

  constructor(shadowSize = 2048, plain = false) {
    const { key } = this;
    key.position.copy(KEY);
    key.castShadow = true;
    key.shadow.mapSize.set(shadowSize, shadowSize);
    key.shadow.radius = 5;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.03;
    const s = key.shadow.camera;
    s.left = s.bottom = -7;
    s.right = s.top = 7;
    s.near = 1;
    s.far = 28;
    this.rim.position.copy(RIM);
    this.foot.position.set(0, -1.5, 9);
    this.lamps.position.y = LAMPS.y;
    this.root.add(key, this.rim, this.fill, this.lamps);
    if (!plain) this.root.add(this.foot);
  }

  /** `night` from 0 to 1, `lit` the share of oil lamps that burn, `room` how much it mirrors. */
  set(night: number, lit: number, power: number, room: number) {
    const { key, rim, fill, foot, lamps } = this;
    key.intensity = lerp(2.5, 0.7, night) * power;
    key.color.copy(DAY).lerp(NIGHT, night);
    rim.intensity = lerp(0.9, 1.7, night);
    fill.intensity = lerp(0.8, 0.42, night) * power;
    foot.intensity = lerp(0.35, 0.12, night) * power;
    lamps.intensity = night * lit * 16;
    lamplight.keyGlow.value.copy(key.color).multiplyScalar(key.intensity);
    lamplight.rimGlow.value.copy(rim.color).multiplyScalar(rim.intensity);
    lamplight.skyGlow.value.copy(fill.color).multiplyScalar(fill.intensity);
    lamplight.groundGlow.value.copy(fill.groundColor).multiplyScalar(fill.intensity);
    lamplight.lampGlow.value.copy(lamps.color).multiplyScalar(lamps.intensity);
    lamplight.roomGlow.value = room;
  }

  dispose() {
    this.key.shadow.map?.dispose();
    this.key.dispose();
  }
}
