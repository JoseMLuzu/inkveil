import { archiveEngraving } from "./archive-engraving";
import * as T from "three";
import { archivePageDepth, archivePageWidth } from "./archive-layout";

const relief = [
  // Centers and bounds in illustration coordinates, from the edge toward open ground.
  { u: 0.14, v: 0.165, width: 0.17, depth: 0.16, height: 1.48 },
  { u: 0.205, v: 0.077, width: 0.13, depth: 0.16, height: 1.62 },
  { u: 0.855, v: 0.154, width: 0.18, depth: 0.17, height: 1.75 },
  { u: 0.918, v: 0.745, width: 0.147, depth: 0.17, height: 1.65 },
  { u: 0.052, v: 0.627, width: 0.078, depth: 0.095, height: 0.55 },
  { u: 0.634, v: 0.864, width: 0.083, depth: 0.08, height: 0.5 },
] as const;

export function archiveElevation(u: number, v: number) {
  let height = 0;
  for (const ridge of relief) {
    const distance =
      ((u - ridge.u) / ridge.width) ** 2 + ((v - ridge.v) / ridge.depth) ** 2;
    const profile = Math.max(0, 1 - distance);
    height = Math.max(height, ridge.height * profile * profile);
  }
  return height;
}

export function archiveSurfaceY(x: number, z: number) {
  return archiveElevation(
    x / archivePageWidth + 0.5,
    z / archivePageDepth + 0.5,
  );
}

export function makeArchiveRelief() {
  const geometry = new T.PlaneGeometry(
    archivePageWidth,
    archivePageDepth,
    72,
    64,
  );
  geometry.rotateX(-Math.PI / 2);
  const points = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let vertex = 0; vertex < points.count; vertex++) {
    const height = archiveElevation(uv.getX(vertex), 1 - uv.getY(vertex));
    points.setY(vertex, height);
    // Offset some height to keep the ruins aligned with the painting.
    points.setZ(vertex, points.getZ(vertex) + height * 0.58);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function parchmentMaterial(paper: T.Texture) {
  return new T.ShaderMaterial({
    // Composite the illustrated leaf onto the binding before drawing actors.
    blending: T.CustomBlending,
    blendSrc: T.SrcAlphaFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    depthWrite: false,
    uniforms: {
      engraving: { value: archiveEngraving() },
      reader: { value: new T.Vector2() },
      inkPaper: { value: paper },
      tint: { value: new T.Color(0xe3ddd8) },
      time: { value: 0 },
      dawn: { value: 0 },
      quality: { value: 1 },
    },
    vertexShader: `
      varying vec2 pageUV;
      varying vec3 reliefNormal;
      void main() {
        pageUV = uv;
        reliefNormal = normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D inkPaper;
      uniform sampler2D engraving;
      uniform vec2 reader;
      uniform vec3 tint;
      uniform float time;
      uniform float dawn;
      uniform float quality;
      varying vec2 pageUV;
      varying vec3 reliefNormal;

      void main() {
        vec3 painted = texture2D(inkPaper, pageUV).rgb;
        vec3 base = painted * tint;
        vec3 normal = normalize(reliefNormal);
        vec3 key = normalize(mix(vec3(-0.62, 0.56, 0.56), vec3(0.48, 0.6, -0.60), dawn));
        float slope = dot(normal, key) - key.y;
        float folds = 1.0 + clamp(slope * 0.42, -0.22, 0.22);
        base *= folds;

        vec4 marks = texture2D(engraving, pageUV);
        vec2 world = (pageUV - .5) * vec2(${archivePageWidth}, -${archivePageDepth});
        float proximity = 1. - smoothstep(1.8, 6., length(world - reader));
        float wear = smoothstep(.19,.54,base.r);
        base = mix(base, marks.rgb, marks.a * (.55 + proximity * .35) * wear);

        // Raking daylight falls through tall mullions. Keep it on the paper.
        float breeze = sin(time * .23) * quality;
        float pane = world.x + world.y * .61 + breeze * .54 + dawn * 4.;
        float beam = smoothstep(.14,.86,cos(pane * .54 + .38));
        float bars = smoothstep(.68,1.,cos(pane * 2.17 - 1.34));
        float clouds = .5 + .5 * sin(world.y * .37 - world.x * .22 + breeze);
        float skylight = beam * (1. - bars * .66) * (.43 + .57 * clouds);
        base *= mix(vec3(.84,.86,.92),vec3(1.28,1.22,1.10),skylight + .14 * dawn);

        // Animate the sheen within the dark silhouette of the spill.
        vec2 spill = (pageUV - vec2(0.813, 0.151)) / vec2(0.148, 0.115);
        float mask = (1.0 - smoothstep(0.54, 1.05, length(spill))) *
          (1.0 - smoothstep(0.078, 0.19, dot(base, vec3(0.299, 0.587, 0.114))));
        float wave = sin(spill.x * 17.0 + spill.y * 7.0 + sin(spill.y * 9.0) - time * 2.9);
        float broken = 0.58 + 0.42 * sin(spill.y * 21.0 - spill.x * 13.0 + time * 1.5);
        float sheen = smoothstep(0.83, 0.99, wave) * mask * quality * broken;
        base += vec3(0.054, 0.034, 0.037) * sheen;

        // Let the lower leaves show through the torn corners. Keep dark
        // pigments on the book, seal and bottle intact.
        vec2 edges = min(pageUV, 1. - pageUV) * vec2(${archivePageWidth}, ${archivePageDepth});
        float margin = min(edges.x, edges.y);
        float axis = world.x + world.y;
        float fray = .27 + .11 * sin(axis * 2.3) + .065 * sin(axis * 11.) + .05 * sin(axis * 32.);
        if (margin < fray) discard;
        float corner = 1. - smoothstep(.17,.28, length(pageUV));
        float exposed = max(corner, 1. - smoothstep(.91, 2.81, margin));
        float pigment = smoothstep(.009,.079,painted.r);
        float coverage = 1. - exposed * (1. - pigment) * .89;
        base *= .53 + .47 * smoothstep(fray,fray + .08,margin);
        gl_FragColor = vec4(base, coverage);
        #include <colorspace_fragment>
      }
    `,
  });
}
