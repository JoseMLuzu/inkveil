import a1 from "/assets/weapons/arco-tinta-viva/bow-1.png?url";
import a2 from "/assets/weapons/arco-tinta-viva/bow-2.png?url";
import a3 from "/assets/weapons/arco-tinta-viva/bow-3.png?url";
import a4 from "/assets/weapons/arco-tinta-viva/bow-4.png?url";
import a5 from "/assets/weapons/arco-tinta-viva/bow-5.png?url";
import d1 from "/assets/weapons/arco-disco/disc-1.png?url";
import d2 from "/assets/weapons/arco-disco/disc-2.png?url";
import d3 from "/assets/weapons/arco-disco/disc-3.png?url";
import d4 from "/assets/weapons/arco-disco/disc-4.png?url";
import d5 from "/assets/weapons/arco-disco/disc-5.png?url";
import arrow from "/assets/weapons/arco-tinta-viva/flecha-tinta-viva.png?url";
import formation from "/assets/weapons/arco-tinta-viva/gota-a-flecha.png?url";
import livingBow from "./assets/arco-tinta-viva.json";
import metadata from "./assets/arco-disco.json";

function entry(url: string, size: number[]) {
  return { url, aspect: size[0] / size[1] };
}

export const rangedArt = {
  bow: [a1, a2, a3, a4, a5].map((url, i) => ({
    ...entry(url, livingBow.bows.models[i].size),
    string: livingBow.bows.models[i].string,
  })),
  disc: [d1, d2, d3, d4, d5].map((url, i) => entry(url, metadata.disc[i].size)),
  arrow: {
    ...entry(arrow, livingBow.arrow.size),
    tip: livingBow.arrow.tip.map(
      (pixel, axis) => pixel / livingBow.arrow.size[axis],
    ),
  },
  formation,
};
