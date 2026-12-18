import art from "./assets/binder.json";
import { bossRules, techniques } from "./boss-config";
import { bossGesture } from "./boss-gesture";
import { bosses } from "./boss-motion";
import { clamp } from "./config";

const [width, height] = art.lienzoPx;
const [footX, footY] = art.anclaSueloAproxPx;
const scale = bosses.archivo_olvidado.size / art.altoVisiblePx;
const ease = (t: number) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};

export class BinderPose {
  x = 0; y = 0; angle = 0; sx = 0; sy = 0; lift = 0;
  stride = 0; reach = 0; flare = 0; sweep = 0;

  sample(time: number, walk: number, facing: number, low: boolean, id = -1, age = 0, windup = 0, recoil = 0) {
    const active = id >= 0 && id < 3 && age < bossRules.resumeWalk[id];
    const gesture = active && !low ? bossGesture(id, age, facing) : undefined;
    const breath = low ? 0 : Math.sin(time * 2.8);
    const phase = walk * Math.PI * 2000 / bosses.archivo_olvidado.clip.durationMs;
    const weight = active ? ease(age / .24) * ease((bossRules.resumeWalk[id] - age) / .28) : 0;
    const step = low ? 0 : Math.sin(phase) * (1 - weight);
    const t = active ? age - techniques[id].hit : 0;
    const power = weight * (low ? .22 : 1);
    const load = power * (1 - ease((t + .16) / .16));
    const release = power * ease((t + .16) / .16) * (1 - ease((t - .04) / .55));

    this.stride = step;
    this.reach = -.22 * step;
    this.flare = .15 * breath;
    this.sweep = .17 * step;
    if (id === 0) {
      // Draw back the needle, then drive the shoulder into the seam.
      this.reach += 1.12 * release - .8 * load;
      this.sweep += .5 * load - .65 * release;
    } else if (id === 1) {
      this.flare += load - .92 * release;
      this.sweep += .9 * load - .85 * release;
    } else if (id === 2) {
      this.flare += 1.15 * release - .48 * load;
      this.sweep += release - .55 * load;
      this.reach += .5 * release;
    }
    this.angle = (gesture?.lean ?? 0) + (low ? 0 : facing * (.045 * step + .115 * windup - .16 * recoil));
    const stretch = (gesture?.stretch ?? 0) + .016 * breath - .036 * step ** 2
      + (low ? 0 : -.12 * windup + .14 * recoil);
    this.lift = gesture?.lift ?? 0;
    this.sx = width * scale * (1 - stretch * .55);
    this.sy = height * scale * (1 + stretch);
    this.x = (.5 - footX / width) * this.sx * facing;
    this.y = (footY / height - .5) * this.sy;
    return this;
  }
}

// Weights follow the painted spine, covers, needle hand and folded legs.
// The thread and needle are decorative and never participate in collision.
export const binderRig = /* glsl */ `
  vec2 p = vec2(mix(uv.x, 1.0-uv.x, atlasPose.y), 1.0-uv.y);
  float side = 1.0-2.0*atlasPose.y;
  float outer = smoothstep(.19, .35, abs(p.x-.5));
  float hands = outer * smoothstep(.19,.58,p.y) * (1.0-smoothstep(.76,.93,p.y));
  float cover = (1.0-smoothstep(.28,.66,p.y)) * (p.x-.60);
  float needle = (1.0-smoothstep(.20,.39,p.x)) * smoothstep(.17,.54,p.y)
               * (1.0-smoothstep(.66,.84,p.y));
  float legs = smoothstep(.55,.84,p.y) * (1.0-hands);
  float foot = mix(-1.0,1.0,smoothstep(.42,.62,p.x));
  vec2 offset = vec2(.052*needle*bossPose.y + .205*cover*bossPose.z
                        + .029*legs*foot*bossPose.x + hands*foot*.046*bossPose.z,
                     hands*.085*bossPose.w + abs(cover)*.11*bossPose.z
                        - needle*.027*bossPose.y + legs*.061*max(0.0,foot*bossPose.x));
  // Move the blade as a rigid extension of the fist, blending into the adjacent folds.
  float blade = 1.0-smoothstep(.035,.15,abs(p.y-.494-.86*p.x));
  vec2 fist = vec2(.052*bossPose.y-.046*bossPose.z, .085*bossPose.w-.027*bossPose.y);
  float turn = .13*bossPose.y-.09*bossPose.w;
  vec2 shaft = vec2(p.x-.18,.64-p.y);
  vec2 rotated = mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*shaft;
  transformed.xy += vec2(side,1.0)*mix(offset, fist+rotated-shaft, blade);
`;
