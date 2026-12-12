import * as T from "three";
import { blankPageRadius, blankPageTiming } from "./blank-page";
import { C, clamp } from "./config";
import type { Game } from "./model";
import type { RenderMotion } from "./render-motion";

const vertexShader = `
  varying vec2 point;
  void main() {
    point = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;

const fragmentShader = `
  uniform float age;
  uniform float phase;
  uniform float radius;
  uniform float reduced;
  varying vec2 point;

  float line(float distance, float width) {
    return 1. - smoothstep(width * .30, width, abs(distance));
  }

  float variation(float id) {
    return fract(sin(id * 127.1 + 19.1) * 43758.55);
  }

  vec4 page(vec2 p) {
    float d = length(p);
    float angle = atan(p.y, p.x);
    if (phase < 0.) {
      float r = mix(.25, .06, radius);
      float broken = .40 + .60 * smoothstep(-.2, .55, sin(angle * 5. - radius * 3.));
      float band = line(d - r - sin(angle * 9.) * .013, .038);
      float second = line(d - r * 1.54, .015) * broken;
      return vec4(.87, .68, .48, max(band * broken, second) * smoothstep(0., .45, radius) * .80);
    }

    float ragged = sin(angle * 13. + age * 22.) * .011 + sin(angle * 33.) * .006;
    float front = line(d - radius - ragged, .041) * (.75 + .25 * sin(angle * 19.));
    float edge = line(d - radius - ragged + .011, .018);
    float echo = line(d - radius + .087, .015) * smoothstep(-.4, .55, sin(angle * 11. + age * 7.));
    float sector = (angle + 3.14159) * 4.;
    float shard = line(fract(sector) - .5, .12);
    float lead = radius + .022 + variation(floor(sector)) * .092;
    shard *= line(d - lead, .029) * smoothstep(.12, .32, radius);
    float detail = max(echo * .45, shard * .75) * (1. - reduced);
    float opacity = max(front * .63, max(edge, detail)) * phase * smoothstep(.01, .1, radius);
    return vec4(mix(vec3(.73, .46, .27), vec3(1., .91, .72), max(edge, shard)), opacity);
  }

  void main() { gl_FragColor = page(point); }
`;

const markerFragment = `
  varying vec2 point;
  void main() {
    float shard = 1. - smoothstep(.09, .24, abs(length(point) - .52) +
      .18 * abs(sin(atan(point.y, point.x) * 4.)));
    gl_FragColor = vec4(1., .87, .62, shard * .89);
  }
`;

export class SpecialAccents {
  private readonly material = new T.ShaderMaterial({
    uniforms: {
      age: { value: 0 }, phase: { value: 0 },
      radius: { value: 0 }, reduced: { value: 0 },
    },
    vertexShader, fragmentShader, transparent: true, depthWrite: false, toneMapped: false,
  });
  private readonly floor = new T.Mesh(new T.PlaneGeometry(), this.material);
  private readonly markerMaterial = new T.ShaderMaterial({
    vertexShader: vertexShader.replace("modelViewMatrix *", "modelViewMatrix * instanceMatrix *"),
    fragmentShader: markerFragment, transparent: true, depthWrite: false, toneMapped: false,
  });
  private readonly markers = new T.InstancedMesh(new T.PlaneGeometry(), this.markerMaterial, 20);
  private readonly dummy = new T.Object3D();

  constructor(scene: T.Scene) {
    this.floor.rotation.order = "YXZ";
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.renderOrder = -1;
    this.floor.visible = false;
    this.markers.frustumCulled = false;
    this.markers.count = 0;
    this.markers.renderOrder = -0.6;
    scene.add(this.floor, this.markers);
  }

  draw(g: Game, motion: RenderMotion, reduced: boolean) {
    this.floor.visible = false;
    this.markers.count = 0;
    const { time } = motion;
    const page = g.blankPage;
    if (!page) return;

    const age = time - page.started;
    const { prepare, expanded, dissolved } = blankPageTiming;
    const charging = age < prepare;
    const span = 2.35 * C.burstRadius;
    const fade = 1 - clamp((age - expanded) / (dissolved - expanded), 0, 1);
    this.floor.visible = true;
    this.floor.position.set(page.x, .051, page.z);
    this.floor.scale.set(span, span, 1);
    const uniforms = this.material.uniforms;
    uniforms.age.value = age;
    uniforms.phase.value = charging ? -1 : fade;
    uniforms.radius.value = charging ? clamp(age / prepare, 0, 1) : blankPageRadius(age) * 2 / span;
    uniforms.reduced.value = Number(reduced);
    if (!reduced) for (const erased of page.erased) {
      const t = (time - erased.at) / .29;
      if (t >= 0 && t < 1) this.mark(erased.x, erased.z, .57 * (1 - t * t), .18);
    }
    if (this.markers.count) this.markers.instanceMatrix.needsUpdate = true;
  }

  private mark(x: number, z: number, scale: number, height: number) {
    if (this.markers.count === 20) return false;
    this.dummy.position.set(x, height, z);
    this.dummy.rotation.set(-Math.PI / 2, 0, 0);
    this.dummy.scale.set(scale, scale, 1);
    this.dummy.updateMatrix();
    this.markers.setMatrixAt(this.markers.count++, this.dummy.matrix);
    return true;
  }

  dispose() {
    this.floor.geometry.dispose();
    this.material.dispose();
    this.markers.dispose();
    this.markers.geometry.dispose();
    this.markerMaterial.dispose();
  }
}
