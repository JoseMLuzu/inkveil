import * as T from "three";
import { archivePageDepth, archivePageWidth } from "./archive-layout";

// Project onto the desk in world space. The repeating wood can fill even
// ultrawide views without changing the playable area or stretching the book.
export function bindingMaterial(desk: T.Texture, paper: T.Texture) {
  desk.colorSpace = T.SRGBColorSpace;
  desk.wrapS = desk.wrapT = T.MirroredRepeatWrapping;
  return new T.ShaderMaterial({
    depthWrite: false,
    uniforms: {
      desk: { value: desk },
      paper: { value: paper },
      halfPage: { value: new T.Vector2(archivePageWidth / 2, archivePageDepth / 2) },
    },
    vertexShader: `
      varying vec2 point;
      void main() {
        vec2 clip = position.xy * 2.;
        vec3 view = vec3((clip.x - projectionMatrix[3].x) / projectionMatrix[0].x,
                         (clip.y - projectionMatrix[3].y) / projectionMatrix[1].y, 0.);
        mat3 basis = transpose(mat3(viewMatrix));
        vec3 ray = basis * vec3(0., 0., -1.);
        vec3 origin = cameraPosition + basis * view;
        point = (origin - ray * (origin.y / ray.y)).xz;
        gl_Position = vec4(clip, .999, 1.);
      }
    `,
    fragmentShader: `
      varying vec2 point;
      uniform sampler2D desk;
      uniform sampler2D paper;
      uniform vec2 halfPage;

      float hash(float i) { return fract(sin(i * 73.81) * 43758.54); }
      float noise(float p) {
        return mix(hash(floor(p)), hash(floor(p) + 1.), smoothstep(0., 1., fract(p))) - .5;
      }

      // Bookmark sewn into the lower leaves, with a split tip and a woven edge.
      vec3 bookmark(vec3 surface, float across, float outwards) {
        if (outwards < -.02 || outwards > 3.9 || abs(across) > 1.8) return surface;
        float bend = .19 * sin(outwards * 1.7) - .17 * outwards;
        float x = across - bend;
        float width = .47 + .024 * cos(outwards * 2.7);
        float tip = 3.15 + abs(x) * .95;
        float shade = max(abs(x - .095) - width, outwards - tip - .12);
        surface *= .48 + .52 * smoothstep(-.09,.14,shade);
        float dist = max(abs(x) - width, outwards - tip);
        float fold = .72 + .21 * sin(3.3 * outwards) + .07 * cos(x * 41.);
        vec3 silk = vec3(.34,.058,.038) * fold;
        float seam = abs(abs(x) - width + .095);
        silk += vec3(.34,.17,.07) * (1. - smoothstep(.005,.029,seam)) * fold;
        silk *= .47 + .53 * smoothstep(.0,.68,outwards);
        return mix(surface, silk, 1. - smoothstep(-.04,.01,dist));
      }

      void main() {
        vec2 side = abs(point) - halfPage;
        float d = length(max(side + .85, 0.)) + min(max(side.x, side.y) + .85, 0.) - .85;
        // The opaque central page never exposes the desk.
        if (d < -3. && (point.x > -11. || point.y < 9.)) discard;
        vec2 uv = point * vec2(.014, -.015) + .5;
        vec3 wood = texture2D(desk, uv).rgb * 2.12 + vec3(.022,.009,.005);
        vec3 color = wood;
        if (d < 2.45) {
          float along = point.x + point.y;
          vec2 sampleUV = .5 + point * .009;
          vec3 grain = texture2D(paper, sampleUV).rgb;
          float fibres = grain.r - .7;
          float wear = noise(along * .76) * .09 + noise(along * 4.) * .036 + noise(along * 19.) * .03;
          float cover = d + .36 * wear;
          color *= .43 + .57 * smoothstep(1.42,2.42,cover);
          if (cover < 1.62) {
            // Oxblood leather with a worn double gilt rule.
            float rim = smoothstep(1.47, 1.52, cover);
            color = vec3(.165,.044,.029) * (.82 + 1.9 * fibres) + wood * .36;
            color *= 1. - .68 * rim;
            float rule = min(abs(cover - 1.24), abs(cover - 1.37));
            float gilt = 1. - smoothstep(.01, .036, rule);
            color = mix(color, vec3(.63,.34,.13), gilt * clamp(.55 + fibres * 2.,0.,1.));
            color *= .4 + .6 * smoothstep(.94,1.22,cover);
          }
          // Different page overhangs break the straight sides of the illustration.
          float cut = d + wear + .19 * noise(along * .46) + .078 * sin(along * 1.1);
          if (cut < 1.) {
            float stack = cut * 4.8 + .21 * noise(along * 1.36) + .38 * fibres
              + .18 * sin(12. * cut + along * .62);
            float layer = fract(stack);
            float light = .39 + .51 * smoothstep(.0,.24,layer) - .61 * smoothstep(.69,1.,layer);
            color = grain * vec3(.87,.78,.69) * light;
            color *= .56 + .44 * smoothstep(-.2,.6,cut);
            if (cut < -.08) {
              color = grain * vec3(.64,.57,.54);
              color *= .93 + .07 * sin(point.x * .8 - point.y);
            }
          }
        }
        if (side.y > -.02) {
          float across = point.y < 0. ? point.x + 9.2 : 10.6 - point.x;
          color = bookmark(color, across, side.y);
        }
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }
    `,
  });
}
