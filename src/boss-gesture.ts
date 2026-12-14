import { bossRules as rules, techniques } from "./boss-config";
import { clamp } from "./config";

const unit = (v: number) => clamp(v, 0, 1);
const smooth = (t: number) => unit(t) ** 2 * (3 - 2 * unit(t));
// Sample from cast time so that skipped frames and pauses cannot alter the pose.
export function bossGesture(id: number, age: number, facing: number) {
  const t = age - techniques[id].hit;
  const settle = smooth((rules.resumeWalk[id] - age) / 0.28);
  const load = smooth(age / techniques[id].hit) * (1 - smooth((t + 0.12) / 0.12));
  const strike = smooth((t + 0.12) / 0.12) * (1 - smooth((t - 0.05) / 0.42));
  const rebound = t < 0 ? 0 : Math.sin(t * 19) * Math.exp(-6 * t);
  let lift = 0,
    lean = 0,
    stretch = 0;
  if (id === 0) {
    lean = 0.12 * load - 0.17 * strike + 0.07 * rebound;
    stretch = -0.085 * load - 0.075 * strike - 0.055 * rebound;
  } else if (id === 1) {
    lift = 0.32 * load;
    stretch = 0.095 * load - 0.17 * strike - 0.08 * rebound;
    lean = 0.045 * load - 0.045 * strike;
  } else if (id === 2) {
    stretch = -0.13 * load + 0.09 * strike;
    lean = -0.08 * load + 0.1 * strike;
    lift = 0.22 * strike;
  } else if (id === 3) {
    const wave = t - clamp(Math.round(t / rules.waveGap), 0, 2) * rules.waveGap;
    const pulse = Math.exp(-((wave / 0.13) ** 2));
    lean = 0.13 * Math.sin(age * 5.6);
    stretch = 0.08 * pulse - 0.04 * load;
    lift = 0.2 + 0.27 * pulse;
  } else if (id === 4) {
    const step = t - clamp(Math.floor(t / rules.stepGap), 0, 2) * rules.stepGap;
    const flight = Math.sin(Math.PI * unit(step / rules.jump));
    const landing = Math.exp(-(((step - rules.jump - 0.04) / 0.09) ** 2));
    lift = 1.25 * flight;
    lean = -0.18 * flight;
    stretch = 0.08 * flight - 0.12 * landing - 0.06 * load;
  } else {
    lift = 0.56 * load;
    stretch = 0.1 * load - 0.13 * strike;
    lean = 0.09 * Math.sin(age * 4.5);
  }
  return { lift: lift * settle, lean: lean * facing * settle, stretch: stretch * settle };
}
