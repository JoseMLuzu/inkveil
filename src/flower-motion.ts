import art from "./assets/flower.json";
import { bossRules as rules, techniques } from "./boss-config";
import { bossGesture } from "./boss-gesture";
import { bosses } from "./boss-motion";
import { clamp } from "./config";

const [width, height] = art.lienzoPx;
const [footX, footY] = art.anclaSueloPx;
const unit = bosses.jardin_de_tinta.size / art.altoVisiblePx;
export const flowerSize = { width: width * unit, height: height * unit };
const ramp = (v: number) => clamp(v, 0, 1);

// One dancer per scene. Sample from travel and cast clocks, including on resume.
export class FlowerPose {
  x = 0;
  y = 0;
  angle = 0;
  sx = 0;
  sy = 0;
  lift = 0;
  stride = 0;
  reach = 0;
  flare = 0;
  sweep = 0;

  sample(time: number, walk: number, facing: number, low: boolean, id = -1, age = 0) {
    const attack = id >= 3 && age < rules.resumeWalk[id];
    const gesture = attack && !low ? bossGesture(id, age, facing) : undefined;
    const phase = walk * Math.PI * 2000 / bosses.jardin_de_tinta.clip.durationMs;
    const breath = low ? 0 : Math.sin(time * 3.1);
    const weight = attack ? Math.min(ramp(age / .24), ramp((rules.resumeWalk[id] - age) / .32)) : 0;
    const step = low ? 0 : Math.sin(phase) * (1 - weight);
    const strength = low ? .25 : 1;
    const t = attack ? age - techniques[id].hit : 0;
    this.stride = step;
    this.flare = this.sweep = 0;
    this.reach = breath * .32 + step * .42;
    if (attack && id === 3) {
      const wave = t - clamp(Math.round(t / rules.waveGap), 0, 2) * rules.waveGap;
      this.flare = strength * weight * ramp((t + .62) / .45) * (.65 + .35 * Math.exp(-((wave / .15) ** 2)));
      this.sweep = strength * weight * Math.sin(t * Math.PI * 2 / rules.waveGap);
      this.reach += this.flare;
    } else if (attack && id === 4) {
      const jump = t - clamp(Math.floor(t / rules.stepGap), 0, 2) * rules.stepGap;
      const flight = Math.sin(Math.PI * ramp(jump / rules.jump));
      this.flare = strength * flight;
      this.reach += this.flare;
      this.stride += this.flare;
    } else if (attack && id === 5) {
      this.sweep = strength * weight * Math.cos(Math.PI * ramp(age / techniques[id].hit));
      this.reach += this.sweep;
      this.flare = strength * weight * ramp((t + .45) / .45);
    }
    this.angle = (gesture?.lean ?? 0) + facing * (.025 * breath + .042 * step);
    const stretch = (gesture?.stretch ?? 0) + .012 * breath - .035 * step ** 2;
    this.lift = id === 5 ? 0 : gesture?.lift ?? 0;
    this.sx = flowerSize.width * (1 - stretch * .5);
    this.sy = flowerSize.height * (1 + stretch);
    this.x = (.5 - footX / width) * this.sx * facing;
    this.y = (footY / height - .5) * this.sy;
    return this;
  }
}

// Painted in top-left coordinates. Keep the ivory face rigid and the supporting toe fixed.
export const flowerRig = /* glsl */ `
  vec2 p = vec2(mix(uv.x, 1.0-uv.x, atlasPose.y), 1.0-uv.y);
  float side = 1.0 - 2.0 * atlasPose.y;
  float hand = smoothstep(.11, .34, abs(p.x-.51)) * (1.0-smoothstep(.40,.49,p.y))
             * smoothstep(.0,.13,abs(p.x-.46));
  float skirt = smoothstep(.40,.52,p.y) * (1.0-smoothstep(.61,.70,p.y));
  float hem = abs(p.x-.55);
  float leg = smoothstep(.61,.74,p.y) * (1.0-smoothstep(.77,.89,p.y));
  float torso = 1.0-smoothstep(.25,.52,p.y);
  transformed.x += side * (
    skirt * ((p.x-.55)*bossPose.z*.28 + .032*bossPose.w)
    + leg * (.045*bossPose.x + .061*bossPose.w)
    + torso * (.022*bossPose.x - .048*bossPose.w)
    + hand * .028*bossPose.y);
  transformed.y += hand * (.068*bossPose.y * (.51-p.x)*2.0)
    + skirt * (hem*.17*bossPose.z + .024*bossPose.x*sin(p.x*10.0))
    + leg * .022*bossPose.x;
`;
