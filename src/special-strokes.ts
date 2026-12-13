import { blankPageRadius, blankPageTiming, type BlankPage } from "./blank-page";
import { narrativeTuning, tachaduraTuning } from "./character-config";
import { clamp } from "./config";
import { black, crimson, ivory, type InkRibbons } from "./ink-ribbons";
import { cutProgress, type NarrativeCast, type Tachadura } from "./player-abilities";
import { narrativePose, tachaduraPose } from "./special-animation";

const unit = (v: number) => clamp(v, 0, 1);
const tau = 2 * Math.PI;

// A reverse ink wash: dark filaments wind inward, then peel off in white sheets.
export function pageStrokes(brush: InkRibbons, page: BlankPage, age: number) {
  const { prepare, expanded, end } = blankPageTiming;
  const { x, z } = page;
  const gather = unit(age / prepare);
  const opening = unit((age - prepare) / (expanded - prepare));
  const settle = unit((age - expanded) / (end - expanded));
  const r = blankPageRadius(age) + 2.85 * (1 - gather) + .2;
  const opacity = unit(age * 16) * (1 - settle) ** 2;
  // Two incomplete brush circles sweep in opposite directions. The inner
  // wash lags behind the actual wave and catches up as the page clears.
  for (let ring = 0; ring < 2; ring++) {
    const rotation = (ring ? -1 : 1) * (gather * 1.65 + opening * 1.8 + settle * .61);
    for (let i = 0; i < 13; i++) {
      const t = i / 13;
      const angle = rotation + t * tau;
      const pressure = (.34 + .66 * (1 - t)) * (1 + .26 * Math.sin(17 * t));
      const radius = r * (ring ? .74 + settle * .2 : .98) * (1 + .04 * Math.sin(3 * angle));
      const lift = (1 - opening) * 1.65 + settle * (i % 3);
      const dx = Math.cos(angle), dz = Math.sin(angle);
      const sweep = .81 + .15 * Math.sin(i);
      const bx = radius * (dx - dz * sweep * .54), bz = radius * (dz + dx * sweep * .54);
      const ex = radius * Math.cos(angle + sweep), ez = radius * Math.sin(angle + sweep);
      brush.stroke(x + radius * dx, .12, z + radius * dz,
        x + bx, lift + .26, z + bz, x + ex, .16 + lift, z + ez,
        pressure * (.4 + opening * (ring ? .49 : 1.09)), opacity, ring && opening ? ivory : black);
      const drift = .12 + settle * .32 + .08 * Math.sin(i * 31);
      brush.stroke(x + bx, lift * .5, z + bz, x + ex, .3 + lift, z + ez,
        x + ex * (1 + drift) - dz * drift, .4 + lift, z + ez * (1 + drift) + dx * drift,
        .21 * pressure, opacity, ring ? black : ivory);
    }
  }
}

// A narrow raised seam follows each real sweep. Split the seam like torn paper
// on the closing beat, with separate barbs rising from all three cuts.
export function cutStrokes(brush: InkRibbons, cast: Tachadura, age: number) {
  const { tension, burst, fade } = tachaduraPose(age, false);
  const rip = 1 - (1 - unit(burst / .39)) ** 2;
  if (age < tachaduraTuning.prepare) {
    const { x, z } = cast.segments[0].origin;
    const charge = unit(age / tachaduraTuning.prepare);
    for (let i = 0; i < 7; i++) {
      const a = tau * i / 7 + charge * .54;
      const dx = Math.cos(a), dz = Math.sin(a);
      const r = 3.4 - charge * 2.5;
      brush.stroke(x + dx * r, .08, z + dz * r, x + dx - dz, .12, z + dz + dx,
        x, charge * 2, z, .18 + charge * .37, charge, i % 3 ? black : crimson);
    }
    return;
  }
  for (const [i, segment] of cast.segments.entries()) {
    const { origin, direction: d } = segment;
    const length = segment.distance * cutProgress(age, i);
    if (length < .03) continue;
    const x = origin.x, z = origin.z;
    const dx = d.x * length, dz = d.z * length;
    const live = 1 - unit((age - tachaduraTuning.prepare) / tachaduraTuning.travel - i);
    const width = cast.width * (burst < 0 ? .38 + live * .9 - tension * .22 : 1.2 * (1 - rip));
    const y = .36 + live * .95;
    for (const side of [-1, 1]) {
      const bend = side * (width * .54 + rip * 1.22);
      brush.stroke(x, y, z, x + dx * .5 - d.z * bend, y + live + rip, z + dz * .5 + d.x * bend,
        x + dx, y, z + dz, width, fade * .94, side === 1 || burst < 0 ? black : crimson);
    }
    brush.stroke(x, y, z, x + dx * .5, y + .14, z + dz * .5,
      x + dx, y, z + dz, width * (burst < 0 ? .32 : .84), fade, burst < 0 ? crimson : ivory);
    if (live > 0 || burst >= 0) {
      // Fine bristles split away from the leading edge of the blade.
      for (const side of [-1, 1]) {
        const offset = side * (.38 + live * .46 + rip * .81);
        brush.stroke(x, y + .22, z,
          x + dx * .62 - d.z * offset, y + .9, z + dz * .62 + d.x * offset,
          x + dx - d.z * offset, y + .36, z + dz + d.x * offset,
          .19, burst >= 0 ? fade : live, ivory);
      }
    }
    if (burst < 0) continue;
    const lift = (1 - (1 - rip) ** 4) * (1 - (1 - fade) ** 2);
    for (let j = 0; j < 9; j++) {
      const t = (j + .5) / 9;
      const px = x + dx * t, pz = z + dz * t;
      const side = j % 2 ? -1 : 1;
      const height = lift * (.7 + 5.8 * Math.sin(j * 7 + i) ** 6);
      const slash = lift * (j % 2 ? 1 : -1) * (1.2 + Math.sin(j * 4));
      brush.stroke(px, .1, pz, px + d.x * slash * .36, .31 * height, pz + d.z * slash * .36,
        px + d.x * slash - d.z * side * lift, height, pz + d.z * slash + d.x * side * lift,
        (.21 + .44 * fade) * fade, fade, j % 4 ? black : ivory);
    }
    // Expose the pale torn edge above the wash, then let the cut dry.
    const split = 1 - unit(burst / .29) ** 2;
    brush.stroke(x, 1, z, x + dx * .5, 1.36, z + dz * .5,
      x + dx, 1, z + dz, cast.width * 1.28 * split, split, ivory);
  }
}

export function manuscriptStrokes(brush: InkRibbons, field: NarrativeCast, age: number) {
  const { x, z, width, depth } = field;
  const { prepare, writeAt, lines, dropAt, impactAt } = narrativeTuning;
  const { impact, fade } = narrativePose(age, false);
  const fall = unit((age - dropAt) / (impactAt - dropAt));
  const spread = unit((age - prepare) / (writeAt - prepare));
  if (impact < 0) {
    // A pair of scrolls curl out from the spine and snap taut at each pulse.
    const pulse = Math.max(...lines.map(at => age < at ? 0 : 1 - unit((age - at) / .24)));
    for (const side of [-1, 1]) {
      const margin = x + side * width * .5 * spread;
      const curl = Math.sin(spread * Math.PI) + pulse;
      for (const dir of [-1, 1]) {
        const edge = z + dir * depth * .5;
        brush.stroke(x, .12, edge, margin, .2, edge, margin, .22, z, .19, spread, crimson);
        brush.stroke(margin, .1, z, margin + side * (1 + curl), 1.6 + curl, edge,
          margin + side * curl, .2 + 2.8 * curl, edge + dir * .6, .34 + curl * .43, spread, ivory);
      }
    }
    const growth = unit((age - lines[0]) / (dropAt - lines[0]));
    const tip = .12 + (1 - fall ** 2.2) * 3.75;
    for (let i = 0; i < 6; i++) {
      const a = i * tau / 6 + growth * 2.4;
      const dx = Math.cos(a), dz = Math.sin(a);
      const reach = (1 - fall) * (2.2 - growth);
      brush.stroke(x + dx * reach, .2, z + dz * reach,
        x - dz * reach * 1.6, tip * .83, z + dx * reach * 1.6,
        x, tip + .43, z, .27 * growth, .92 * growth * (1 - fall), i % 2 ? black : crimson);
    }
    return;
  }
  const bloom = 1 - (1 - unit(impact / .36)) ** 3;
  for (let i = 0; i < 18; i++) {
    const a = i * tau / 18;
    const dx = Math.cos(a) * width * .53, dz = Math.sin(a) * depth * .56;
    const reach = bloom * (1 + .58 * (1 - fade) + .22 * Math.sin(i * 9));
    const high = (i % 2 ? 1.8 : 3.7 + Math.sin(i * 4) * 1.6) * Math.sin(Math.PI * (1 - fade) ** .62);
    brush.stroke(x, .1, z, x + dx * .4, high * .03, z + dz * .4,
      x + dx * reach, high, z + dz * reach, (.65 + fade * .66) * fade,
      fade, i % 5 ? black : ivory);
  }
}
