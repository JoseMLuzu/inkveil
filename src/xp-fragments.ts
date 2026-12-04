import art from "./assets/exp-fragments.json";

export const xpFragments = art.assets.map(
  ({ size: [width, height] }, index) => ({
    aspect: width / height,
    height: [0.64, 0.78, 0.91][index],
  }),
);

// Este umbral es visual. El valor de cada recogible se fija al derrotar al enemigo.
export function xpFragmentIndex(value: number) {
  if (value >= 40) return 2;
  return value >= 10 ? 1 : 0;
}
