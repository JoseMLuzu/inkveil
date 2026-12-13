import * as T from "three";
import gardenArt from "/assets/arena/jardin-de-tinta.png?url";
import { archivePageDepth, archivePageWidth, gardenBasin } from "./archive-layout";
import { archiveRandom } from "./archive-paper";
import { preloadImage } from "./image-preload";
import { clamp } from "./config";

const trees = [
  [-23, -6, 7], [23, -12, 8], [-5, -20, 7], [-18, 18, 8], [18, 17, 7],
];

function gardenRelief() {
  const geometry = new T.PlaneGeometry(archivePageWidth, archivePageDepth, 112, 96);
  geometry.rotateX(-Math.PI / 2);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const radial = Math.hypot(x - gardenBasin.x, z - gardenBasin.z);
    const lip = .64 * Math.exp(-((radial - gardenBasin.radius) ** 2) * 1.25);
    const bloom = 1.24 * Math.exp(-radial * radial * .24);
    let height = lip + bloom;
    for (const [tx, tz, radius] of trees) {
      height += 2.2 * Math.max(0, 1 - ((x - tx) ** 2 + (z - tz) ** 2) / radius ** 2) ** 2;
    }
    pos.setY(i, height);
    pos.setZ(i, z + height * .64);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Fold the petal down its midrib.
function petalShape() {
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute([
    0,0,-.62, -.32,.09,-.04, -.28,.13,.35, -.1,.03,.49,
    0,0,.4, .14,.06,.5, .33,.13,.25, .29,.09,-.13, 0,-.07,0,
  ], 3));
  const indices = [];
  for (let i = 0; i < 8; i++) indices.push(8, i, (i + 1) % 8);
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export class GardenView {
  readonly root = new T.Group();
  readonly texture = new T.Texture();
  private readonly floor = new T.ShaderMaterial({
    depthWrite: false,
    uniforms: {
      art: { value: this.texture },
      clock: { value: 0 },
      dawn: { value: 0 },
      age: { value: 0 },
      lotus: { value: new T.Vector2(gardenBasin.x, gardenBasin.z) },
    },
    vertexShader: `
      varying vec2 page;
      varying vec3 relief;
      varying vec2 world;
      uniform float clock;
      uniform vec2 lotus;
      void main() {
        page = uv;
        relief = normal;
        vec3 p = position;
        world = p.xz;
        float tree = smoothstep(.3,2.,p.y) * smoothstep(8.,14.,length(world - lotus));
        p.x += tree * .095 * sin(clock * 1.35 + p.z * .78 + p.x * .3);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }
    `,
    fragmentShader: `
      varying vec2 page;
      varying vec2 world;
      varying vec3 relief;
      uniform sampler2D art;
      uniform float clock;
      uniform float dawn;
      uniform float age;
      uniform vec2 lotus;
      void main() {
        vec2 margins = min(page,1. - page) * vec2(${archivePageWidth},${archivePageDepth});
        float edge = min(margins.x, margins.y);
        float axis = world.x + world.y;
        float tear = .25 + .12 * sin(axis * 2.3) + .045 * sin(axis * 32.);
        if(edge < tear) discard;
        vec3 base = texture2D(art, page).rgb;
        float breeze = sin(clock * .47);
        float leaves = sin(world.y * .97 + sin(world.x * 1.64 + breeze)) *
                       cos(world.x * .62 - world.y * .42 + breeze * .51);
        float sun = smoothstep(-.3,.91,cos(world.x * .51 + world.y * .36 + breeze * .49) + leaves * .46);
        float shade = smoothstep(6.,21.,length(world));
        vec3 tint = mix(vec3(.77,.78,.84),vec3(1.12,1.04,.94),sun + dawn * .35);
        base *= tint * (1. - shade * (.19 + age * .14));
        base *= 1. + dot(normalize(relief).xz, vec2(-.23,.18));
        float d = length(world - lotus);
        float pulse = .5 + .5 * sin(clock * 1.7);
        base *= 1. + (1. - smoothstep(1.,3.7,d)) * (.16 + .32 * pulse + dawn * .46);
        base *= .55 + .45 * smoothstep(tear,tear + .12,edge);
        gl_FragColor = vec4(base,1.);
        #include <colorspace_fragment>
      }
    `,
  });
  private readonly petals = new T.InstancedMesh(petalShape(), new T.MeshStandardMaterial({
    side: T.DoubleSide, fog: false, depthWrite: false, transparent: true, roughness: .93,
  }), 96);
  private readonly pose = new T.Object3D();
  private readonly seeds = Array.from({ length: this.petals.instanceMatrix.count }, (_, i) => {
    const random = archiveRandom(1561 + i * 457);
    return { x: random() * 47 - 23.5, z: random() * 42 - 21, phase: random(),
      rate: .1 + .09 * random(), size: .18 + .25 * random() };
  });

  constructor() {
    this.texture.colorSpace = T.SRGBColorSpace;
    this.texture.anisotropy = 4;
    const floor = new T.Mesh(gardenRelief(), this.floor);
    floor.renderOrder = -10;
    this.petals.renderOrder = -2;
    this.petals.frustumCulled = false;
    this.petals.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const colors = [0xa03542, 0xffebc5, 0x95273c, 0xd07367];
    for (let i = 0; i < this.seeds.length; i++)
      this.petals.setColorAt(i, new T.Color(colors[i % colors.length]));
    this.root.visible = false;
    this.root.add(floor, this.petals);
  }

  async prepare() {
    if (this.texture.image) return;
    this.texture.image = await preloadImage(gardenArt);
    this.texture.needsUpdate = true;
  }

  draw(time: number, x: number, z: number, low: boolean, age: number, dawn: number) {
    this.floor.uniforms.clock.value = low ? 0 : time;
    this.floor.uniforms.dawn.value = dawn;
    this.floor.uniforms.age.value = age;
    this.petals.visible = !low;
    if (low) return;
    const pose = this.pose;
    this.petals.count = 62 + Math.floor(34 * age);
    for (let i = 0; i < this.petals.count; i++) {
      const seed = this.seeds[i];
      const t = (time * seed.rate + seed.phase) % 1;
      const wind = Math.sin(time * 1.9 + i);
      const px = seed.x + 4 * t + wind * .47;
      const pz = seed.z + 1.5 * t + Math.cos(i + time * 1.2) * .41;
      const dx = px - x, dz = pz - z;
      const wake = clamp(1 - Math.hypot(dx, dz) / 2.7, 0, 1);
      pose.position.set(px + dx * wake, .07 + 3.4 * (1 - t) ** 2 + wake, pz + dz * wake);
      pose.rotation.set(wind * (1 - t), i + t * 7, (1 - t) * 9 + wake);
      pose.scale.setScalar(seed.size * Math.min(1, t * 9, (1 - t) * 6));
      pose.updateMatrix();
      this.petals.setMatrixAt(i, pose.matrix);
    }
    this.petals.instanceMatrix.needsUpdate = true;
  }
}
