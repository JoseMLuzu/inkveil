import art from "./assets/exp-fragments.json";

export const xpFragments = art.assets.map(
  ({ size: [width, height] }, index) => ({
    aspect: width / height,
    height: [0.64, 0.78, 0.91][index],
  }),
);

// This threshold only affects appearance. Pickup value is set when the enemy dies.
export function xpFragmentIndex(value: number) {
  if (value >= 40) return 2;
  return value >= 10 ? 1 : 0;
}
