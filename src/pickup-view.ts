import * as T from "three";
import trazo from "/assets/pickups/exp-trazo.png?url";
import palabra from "/assets/pickups/exp-palabra.png?url";
import recuerdo from "/assets/pickups/exp-recuerdo.png?url";
import { C } from "./config";
import type { Pickup } from "./types";
import { xpFragmentIndex, xpFragments } from "./xp-fragments";

const images = [trazo, palabra, recuerdo];

export class XpPickupView {
  private readonly plane = new T.PlaneGeometry(1, 1);
  private readonly pose = new T.Object3D();
  private readonly roll = new T.Quaternion();
  private readonly normal = new T.Vector3(0, 0, 1);
  private readonly batches: { mesh: T.InstancedMesh; ready: boolean }[];
  private readonly shade: T.InstancedMesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  private readonly halo: T.InstancedMesh<T.PlaneGeometry, T.ShaderMaterial>;

  constructor(scene: T.Scene, shadow: T.Texture) {
    const loader = new T.TextureLoader();
    this.batches = images.map((url) => {
      const texture = loader.load(url, () => {
        batch.ready = true;
      });
      texture.colorSpace = T.SRGBColorSpace;
      texture.anisotropy = 2;
      const mesh = new T.InstancedMesh(
        this.plane,
        new T.MeshBasicMaterial({
          map: texture,
          alphaTest: 0.28,
          toneMapped: false,
        }),
        C.pickupCap,
      );
      const batch = { mesh, ready: false };
      return batch;
    });
    this.shade = new T.InstancedMesh(
      this.plane,
      new T.MeshBasicMaterial({
        map: shadow,
        color: 0x392733,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        toneMapped: false,
      }),
      C.pickupCap,
    );
    this.halo = new T.InstancedMesh(
      this.plane,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: `
          varying vec2 haloUv;
          void main() {
            haloUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          varying vec2 haloUv;
          void main() {
            vec2 p = haloUv * 2.0 - 1.0;
            float radius = length(p);
            float angle = atan(p.y, p.x + 0.0001);
            float ripple = radius + sin(angle * 3.0) * 0.024 + cos(angle * 5.0) * 0.016;
            float wash = 1.0 - smoothstep(0.33, 0.98, ripple);
            float rim = smoothstep(0.45, 0.63, ripple) * (1.0 - smoothstep(0.65, 0.87, ripple));
            vec3 ink = mix(vec3(0.17, 0.54, 0.43), vec3(0.026, 0.24, 0.20), rim);
            gl_FragColor = vec4(ink, wash * 0.26 + rim * 0.36);
            #include <colorspace_fragment>
          }
        `,
      }),
      C.pickupCap,
    );
    for (const mesh of [
      this.shade,
      this.halo,
      ...this.batches.map(({ mesh }) => mesh),
    ]) {
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      scene.add(mesh);
    }
  }

  begin() {
    this.shade.count = this.halo.count = 0;
    for (const { mesh } of this.batches) mesh.count = 0;
  }

  draw(pickup: Pickup, camera: T.Camera, time: number, low: boolean) {
    const index = xpFragmentIndex(pickup.value);
    const { mesh, ready } = this.batches[index];
    if (!ready) return false;

    const { x, z } = pickup;
    const phase = low ? 0 : time * 2.1 + x * 0.43 + z * 0.27;
    const hover = Math.sin(phase) * 0.065;
    const { height, aspect } = xpFragments[index];
    this.pose.position.set(x, 0.048, z);
    this.pose.rotation.set(-Math.PI / 2, 0, 0);
    this.pose.scale.set(height * 0.89, height * 0.65, 1);
    this.pose.updateMatrix();
    this.shade.setMatrixAt(this.shade.count++, this.pose.matrix);

    this.pose.position.set(x, 0.5 + index * 0.09 + hover, z);
    this.pose.quaternion
      .copy(camera.quaternion)
      .multiply(
        this.roll.setFromAxisAngle(this.normal, Math.sin(phase) * 0.11),
      );
    this.pose.scale.set(height * aspect, height, 1);
    this.pose.updateMatrix();
    mesh.setMatrixAt(mesh.count++, this.pose.matrix);

    // Coloca el halo detrás del papel para mantener nítida la caligrafía.
    this.pose.translateZ(-0.035);
    const spread = 1.78 + (low ? 0 : Math.sin(phase * 0.73) * 0.08);
    this.pose.scale.set(height * aspect * spread, height * spread, 1);
    this.pose.updateMatrix();
    this.halo.setMatrixAt(this.halo.count++, this.pose.matrix);
    return true;
  }

  commit() {
    if (this.shade.count) this.shade.instanceMatrix.needsUpdate = true;
    if (this.halo.count) this.halo.instanceMatrix.needsUpdate = true;
    for (const { mesh } of this.batches)
      if (mesh.count) mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    for (const { mesh } of this.batches) {
      const material = mesh.material as T.MeshBasicMaterial;
      material.map?.dispose();
      material.dispose();
      mesh.dispose();
      mesh.removeFromParent();
    }
    for (const mesh of [this.shade, this.halo]) {
      mesh.material.dispose();
      mesh.dispose();
      mesh.removeFromParent();
    }
    this.plane.dispose();
  }
}
