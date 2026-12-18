import * as T from "three";
import { bosses, collapse, descent } from "./boss-motion";
import { stageRules as rules, unit, type PuppetCombat } from "./puppet-combat";

// The uncut full-resolution illustration, measured on a 706 x 790 reference grid.
// The rig works in page coordinates (positive Y down), with the floor at y=782.
export const puppetScale = bosses.teatro_marionetas.size / 782;
const pi = Math.PI;
const ease = (n: number) => {
  const v = unit(n);
  return v * v * (3 - 2 * v);
};
const smooth = (a: number, b: number, x: number) => ease((x - a) / (b - a));
const bell = (v: number) => Math.exp(-v * v);
const point = (x: number, y: number) => new T.Vector2(x, y);
const waist = point(350, 278),
  neck = point(361, 116);
const sides = [
  {
    sign: -1,
    shoulder: point(250, 101),
    elbow: point(127, 236),
    wrist: point(63, 422),
    hip: point(308, 336),
    knee: point(270, 478),
    ankle: point(248, 705),
  },
  {
    sign: 1,
    shoulder: point(447, 120),
    elbow: point(503, 225),
    wrist: point(555, 406),
    hip: point(377, 337),
    knee: point(420, 465),
    ankle: point(410, 702),
  },
];

// A bone maps source coordinates to a posed pivot. The skin blends at wooden joints.
class Joint extends T.Bone {
  constructor() {
    super();
    this.matrixAutoUpdate = false;
  }
  place(origin: T.Vector2, target: T.Vector2, angle: number, length = 1) {
    const cs = Math.cos(angle) * length,
      sn = Math.sin(angle) * length;
    this.matrix.set(
      cs,
      -sn,
      0,
      target.x - cs * origin.x + sn * origin.y,
      sn,
      cs,
      0,
      target.y - sn * origin.x - cs * origin.y,
      0,
      0,
      1,
      0,
      0,
      0,
      0,
      1,
    );
    this.matrixWorldNeedsUpdate = true;
  }
  map(src: T.Vector2, out: T.Vector2) {
    const m = this.matrix.elements;
    return out.set(src.x * m[0] + src.y * m[4] + m[12], src.x * m[1] + src.y * m[5] + m[13]);
  }
}

// Separate strips run through the transparent seams under the arms and between
// the legs. A raised wrist must never stretch the neighboring hem or boot.
function skin() {
  const geo = new T.BufferGeometry();
  const positions: number[] = [],
    tex: number[] = [],
    joints: number[] = [],
    weights: number[] = [],
    indices: number[] = [];
  const rows = 100,
    columns = 19;
  for (let part = 0; part < 4; part++) {
    const left = part < 2,
      arm = part === 0 || part === 3;
    const base = left ? 2 : 8;
    for (let j = 0; j <= rows; j++) {
      const y = (790 * j) / rows;
      const cuts = [
        0,
        243 - 65 * smooth(95, 245, y) - 12 * smooth(245, 430, y),
        345,
        422 + 51 * smooth(155, 413, y),
        706,
      ];
      for (let k = 0; k <= columns; k++) {
        const x = cuts[part] + ((cuts[part + 1] - cuts[part]) * k) / columns;
        const i = positions.length / 3;
        positions.push(x, y, 0);
        tex.push(x / 706, 1 - y / 790);
        if (j && k) indices.push(i - columns - 2, i - 1, i, i - columns - 2, i, i - columns - 1);
        if (arm) {
          const bind = smooth(70, 161, y);
          const elbow = smooth(191, 267, y);
          const wrist = smooth(372, 442, y);
          joints.push(0, base, base + 1, base + 2);
          weights.push(1 - bind, bind - elbow, elbow - wrist, wrist);
        } else if (y < 240) {
          const head = (1 - smooth(105, 210, y)) * (1 - smooth(54, 112, Math.abs(x - 360)));
          joints.push(0, 1, 0, 0);
          weights.push(1 - head, head, 0, 0);
        } else {
          const hip = smooth(285, 397, y),
            knee = smooth(426, 512, y),
            ankle = smooth(673, 720, y);
          joints.push(0, base + 3, base + 4, base + 5);
          weights.push(1 - hip, hip - knee, knee - ankle, ankle);
        }
      }
    }
  }
  geo.setIndex(indices);
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(tex, 2));
  geo.setAttribute("skinIndex", new T.Uint16BufferAttribute(joints, 4));
  geo.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  return geo;
}

export class PuppetRig {
  private readonly bones = Array.from({ length: 14 }, () => new Joint());
  private readonly maskInk = { value: new T.Vector2() };
  readonly mesh = new T.SkinnedMesh(
    skin(),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      alphaTest: 0.025,
      side: T.DoubleSide,
      fog: false,
      toneMapped: false,
    }),
  );
  readonly anchors = [point(0, 0), point(0, 0), point(0, 0), point(0, 0), point(0, 0)];
  readonly footHeight = [0, 0];
  readonly feet = [point(0, 0), point(0, 0)];
  private readonly pos = point(0, 0);
  private readonly pivot = point(0, 0);
  private readonly knee = point(0, 0);
  private readonly crown = point(358, 24);
  lift = 0;
  fallAge = -1;
  constructor() {
    this.mesh.add(...this.bones);
    this.mesh.bind(new T.Skeleton(this.bones));
    this.mesh.frustumCulled = false;
    this.mesh.material.forceSinglePass = true;
    this.mesh.renderOrder = -0.11;
    // Ink bleeds down the three masks from their painted eye sockets. UV space
    // keeps these accents attached while the head and collar move independently.
    this.mesh.material.onBeforeCompile = (shader) => {
      shader.uniforms.maskInk = this.maskInk;
      shader.fragmentShader =
        "uniform vec2 maskInk;\n" +
        shader.fragmentShader.replace(
          "#include <map_fragment>",
          `
        #include <map_fragment>
        vec2 page = vec2(vMapUv.x,1.0-vMapUv.y)*vec2(706.,790.);
        vec2 p = page - vec2(377.,100.);
        p.x = abs(p.x) - 17.;
        float eyes = 1. - smoothstep(4.,8.,length(p*vec2(.88,1.55)));
        float run = smoothstep(-1.,4.,p.y) * (1. - smoothstep(12.,39.,p.y - 9.*maskInk.y));
        float ink = (1.-smoothstep(2.,5.,abs(p.x + .16*p.y))) * run;
        float side = min(length(page-vec2(312.,145.)),length(page-vec2(405.,150.)));
        eyes = max(eyes,1. - smoothstep(4.,8.,side));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.042,.004,.009), ink*maskInk.x);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.,.47,.14), eyes * maskInk.x);
      `,
        );
    };
  }

  sample(state: PuppetCombat, time: number, low: boolean, entry = descent.duracionSegundos, death = -1) {
    const { cast, look } = state;
    const fade = low ? 0.25 : 1;
    const intro = entry - descent.duracionSegundos;
    const fall = (this.fallAge =
      death >= 0 ? collapse.duracionSegundos : state.loose ? collapse.duracionSegundos - state.falling : -1);
    const release = rules.breakAt + .12;
    const tension = smooth(0, rules.breakAt, fall) * (1 - smooth(release, rules.landing, fall));
    const drop = unit((fall - release) / (rules.landing - release)) ** 2;
    const crunch = smooth(rules.landing - 0.03, rules.landing + 0.1, fall) * (1 - smooth(0.94, 1.39, fall));
    const end = smooth(0, 0.46, death);
    this.maskInk.value.set(
      smooth(rules.landing + 0.05, 1.25, fall) * (1 - end),
      low ? 0 : Math.sin(time * 3),
    );
    const pendulum = Math.sin(time * 2.55);
    const elapsed = cast?.age ?? 0;
    const id = cast?.clip.id;
    const hit = cast?.clip.impactosSegundos[0] ?? 0;
    const load = cast ? smooth(0, hit * 0.82, elapsed) * (1 - smooth(hit - 0.18, hit + 0.07, elapsed)) : 0;
    let strike = 0;
    if (cast) for (const at of cast.clip.impactosSegundos) strike += bell((elapsed - at - 0.07) / 0.16);
    const recovering = cast && !state.pursuing ? 1 - smooth(0, 0.26, elapsed) : 1;
    const walk = state.distance / rules.stepLength;
    const weight = Math.sin(walk * pi) * recovering;
    const step = Math.abs(weight);
    const stomp = id === "zancada" ? Math.sin(pi * unit((elapsed - rules.stepStart) / 0.67)) : 0;
    const bob = fade * (0.18 * pendulum + 0.12 * Math.sin(4.3 * time));
    const overhead = low
      ? 0
      : 27 * (1 - smooth(0.02, 1.76, entry)) +
        (intro < 0 ? -0.57 * bell((entry - 1.76) / 0.18) + 0.2 * bell((entry - 2.13) / 0.22) : 0);
    this.lift =
      (1 - drop) * (1 - end) * (1.65 + bob + overhead + 1.02 * tension + 0.38 * load - 0.32 * strike);
    const sway = (1 - drop) * fade * (29 * pendulum - 38 * state.dx + 13 * Math.sin(time * 4.7));
    const compression = drop * (32 + 126 * crunch + 21 * strike + 25 * load - 19 * step) + 165 * end;
    const lean =
      (death >= 0 ? 1 : look) *
      (drop * (0.135 + 0.16 * stomp) + 0.18 * strike - 0.135 * load + 0.28 * crunch + 0.52 * end);
    const angle = lean + fade * ((1 - drop) * (0.057 * pendulum - 0.065 * state.dx) + drop * 0.064 * weight);
    this.pos.set(waist.x + sway + drop * weight * 19, waist.y + compression - this.lift / puppetScale);
    this.bones[0].place(waist, this.pos, angle);
    this.bones[0].map(neck, this.pos);
    this.pos.y += 10 * load + 19 * crunch + 9 * end;
    this.bones[1].place(neck, this.pos, angle * 0.6 + 0.085 * look + 0.05 * Math.sin(3 * time) * fade);
    this.bones[1].map(this.crown, this.anchors[2]);
    for (let i = 0; i < 2; i++) {
      const side = sides[i],
        sign = side.sign;
      const base = 2 + i * 6;
      const arm = this.bones[base],
        forearm = this.bones[base + 1],
        hand = this.bones[base + 2];
      const shoulder = this.anchors[1 + i * 2],
        wrist = this.anchors[i * 4];
      this.bones[0].map(side.shoulder, shoulder);
      const active = sign * look >= 0 ? 1 : 0.36;
      const pull = id === "decorado" || id === "mascaras" ? 1 : active;
      const swing = fade * (0.13 * Math.sin(time * 2.55 + sign * 0.96) + 0.075 * Math.sin(4 * time + 1));
      const spread =
        (1 - drop) * (0.15 + 0.29 * tension) +
        pull * (0.47 * load - 0.18 * strike) +
        0.21 * crunch +
        0.09 * drop;
      const upper = angle * 0.46 - sign * (spread + swing) + 0.19 * weight * drop;
      arm.place(side.shoulder, shoulder, upper);
      arm.map(side.elbow, this.pos);
      const lower =
        -sign * (spread * 1.45 + 0.15 * (1 - drop)) + 0.29 * weight * drop + swing * 0.68 + 0.08 * look;
      forearm.place(side.elbow, this.pos, lower);
      forearm.map(side.wrist, wrist);
      hand.place(
        side.wrist,
        wrist,
        0.42 * lower + fade * 0.18 * Math.sin(3.9 * time + sign) + sign * (crunch * 0.67 + 0.21 * strike),
      );

      // Keep the support boot still as the pelvis travels. The other boot passes
      // it in an arc, then lands at the boundary of the next distance interval.
      const phase = (walk + i) % 2;
      const gait = (phase < 1 ? 0.5 - phase : ease(phase - 1) - 0.5) * recovering;
      const lift = phase < 1 ? 0 : Math.sin(pi * (phase - 1)) * recovering;
      let high = lift;
      if (cast && id === "zancada") {
        const times = cast.clip.impactosSegundos;
        for (let n = i; n < 3; n += 2) {
          const start = n === 0 ? rules.stepStart : times[n - 1];
          high += Math.sin(pi * unit((elapsed - start) / (times[n] - start)));
        }
      }
      const offset = (gait * rules.stepLength * unit(walk * 2)) / puppetScale;
      this.footHeight[i] = high;
      const foot = this.feet[i];
      foot.set(
        side.ankle.x +
          sway * 0.62 +
          drop * (offset * state.dx + sign * (crunch * 48 + stomp * 28)) +
          (1 - drop) * fade * sign * 26 * Math.sin(2.55 * time - 0.9),
        side.ankle.y -
          this.lift / puppetScale +
          drop * (offset * state.dz * 0.78 - 65 * high) +
          (1 - drop) * fade * (sign * 20 * Math.sin(time * 2.55 + 1) - 16),
      );
      this.bones[0].map(side.hip, this.pivot);
      this.bend(i, high, drop);
    }
  }

  private bend(i: number, high: number, drop: number) {
    const { sign, hip, knee, ankle } = sides[i],
      base = 5 + i * 6;
    const a = this.pivot,
      b = this.feet[i];
    const upper = hip.distanceTo(knee),
      lower = knee.distanceTo(ankle);
    const d = Math.max(1, a.distanceTo(b)),
      dx = (b.x - a.x) / d,
      dy = (b.y - a.y) / d;
    const along = (d * d + upper * upper - lower * lower) / (2 * d);
    const across = sign * Math.sqrt(Math.max(0, upper * upper - along * along));
    this.knee.set(a.x + along * dx + across * dy, a.y + along * dy - across * dx);
    const turn = (u: T.Vector2, v: T.Vector2) => Math.atan2(v.x - u.x, v.y - u.y);
    this.bones[base].place(hip, a, turn(hip, knee) - turn(a, this.knee), a.distanceTo(this.knee) / upper);
    this.bones[base + 1].place(
      knee,
      this.knee,
      turn(knee, ankle) - turn(this.knee, b),
      this.knee.distanceTo(b) / lower,
    );
    this.bones[base + 2].place(ankle, b, sign * (0.24 * (1 - drop) + 0.22 * high));
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.skeleton.dispose();
    this.mesh.material.dispose();
  }
}
