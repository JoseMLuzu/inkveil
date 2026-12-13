import * as T from "three";

// Each instance is a quadratic brush stroke. Expand in camera space so even
// vertical fountain jets retain a fine point at the arena's shallow angle.
const vertexShader = `
  attribute vec3 startPoint, bend, endPoint;
  attribute vec4 brush;
  varying vec2 paper;
  varying vec3 style;
  void main() {
    float t = uv.x;
    vec3 a = mix(startPoint, bend, t), b = mix(bend, endPoint, t);
    vec4 pos = modelViewMatrix * vec4(mix(a, b, t), 1.);
    vec2 tangent = (modelViewMatrix * vec4(b - a, 0.)).xy;
    vec2 normal = vec2(-tangent.y, tangent.x) / max(.001, length(tangent));
    float pressure = pow(max(0., 4. * t * (1. - t)), .72) * (1.35 - .8 * t);
    pressure *= .94 + .12 * sin(16. * t + brush.w) + .06 * sin(46. * t + brush.w);
    paper = vec2(t, uv.y * 2. - 1.);
    style = brush.yzw;
    pos.xy += normal * pressure * brush.x * .5 * paper.y;
    gl_Position = projectionMatrix * pos;
  }`;

const fragmentShader = `
  varying vec2 paper;
  varying vec3 style;
  uniform float clock;
  float grain(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  void main() {
    float t = paper.x, seed = style.z;
    float v = paper.y + .05 * sin(17. * t + seed) + .027 * sin(67. * t - seed);
    // Keep the dry fibres attached to the brush, while wet highlights travel.
    float fibre = grain(vec2(floor(t * 9.), floor(v * 19.) + seed));
    float tooth = grain(floor(paper * vec2(145.,26.)) + seed);
    float edge = abs(v) + .19 * fibre + .11 * tooth;
    vec3 ink = vec3(.087,.072,.076), parchment = vec3(.88,.79,.67);
    vec3 oxblood = vec3(.34,.145,.14);
    vec3 pigment = style.y < .5 ? ink : (style.y < 1.5 ? parchment : oxblood);
    float wash = smoothstep(.26,1.,edge);
    vec3 color = mix(pigment, ink, wash * .8);
    color += (tooth - .45) * .084 + (fibre - .5) * .07;
    float vein = abs(v - .29 + .16 * sin(t * 6. + seed));
    float gloss = smoothstep(.05,.97,sin(8. * t - clock * 13. + seed));
    float glint = (1. - smoothstep(.015,.16,vein)) * gloss;
    color = mix(color, vec3(.99,.9,.77), glint * (.6 + .4 * tooth));
    float aa = clamp(fwidth(v), .07, .35);
    float dry = smoothstep(.48,.95,edge) * smoothstep(.6,.96,fibre);
    gl_FragColor = vec4(color, style.x * (1. - dry) * (1. - smoothstep(.95 - aa,1.06,edge)));
  }`;

const capacity = 64;
function attribute(size: number) {
  return new T.InstancedBufferAttribute(new Float32Array(capacity * size), size).setUsage(T.DynamicDrawUsage);
}
export const black = 0, ivory = 1, crimson = 2;

export class InkRibbons {
  private readonly start = attribute(3);
  private readonly bend = attribute(3);
  private readonly end = attribute(3);
  private readonly brush = attribute(4);
  private readonly mesh = new T.Mesh(new T.InstancedBufferGeometry(), new T.ShaderMaterial({
    uniforms: { clock: { value: 0 } },
    vertexShader, fragmentShader, transparent: true, depthWrite: false, side: T.DoubleSide,
    forceSinglePass: true, toneMapped: false,
  }));

  constructor(scene: T.Scene) {
    const strip = new T.PlaneGeometry(1, 1, 32);
    const geo = this.mesh.geometry;
    geo.setIndex(strip.index);
    geo.setAttribute("position", strip.attributes.position);
    geo.setAttribute("uv", strip.attributes.uv);
    geo.setAttribute("startPoint", this.start);
    geo.setAttribute("bend", this.bend);
    geo.setAttribute("endPoint", this.end);
    geo.setAttribute("brush", this.brush);
    geo.instanceCount = 0;
    this.mesh.frustumCulled = this.mesh.visible = false;
    this.mesh.renderOrder = .25;
    scene.add(this.mesh);
  }

  reset(time: number) {
    this.mesh.material.uniforms.clock.value = time;
    this.mesh.visible = false;
    this.mesh.geometry.instanceCount = 0;
  }

  stroke(x: number, y: number, z: number, bx: number, by: number, bz: number,
    ex: number, ey: number, ez: number, width: number, opacity: number, pigment: number) {
    const geo = this.mesh.geometry;
    if (geo.instanceCount >= capacity || opacity < .01 || width < .005) return;
    const i = geo.instanceCount++;
    this.start.setXYZ(i, x, y, z);
    this.bend.setXYZ(i, bx, by, bz);
    this.end.setXYZ(i, ex, ey, ez);
    this.brush.setXYZW(i, width, opacity, pigment, i * 3.71);
  }

  commit() {
    this.mesh.visible = this.mesh.geometry.instanceCount > 0;
    if (this.mesh.visible) {
      this.start.needsUpdate = this.bend.needsUpdate = this.end.needsUpdate = this.brush.needsUpdate = true;
    }
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
