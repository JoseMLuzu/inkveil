import { renderX, renderZ } from "./render-motion";
import * as T from "three";
import trazo from "/assets/pickups/exp-trazo.png?url";
import palabra from "/assets/pickups/exp-palabra.png?url";
import recuerdo from "/assets/pickups/exp-recuerdo.png?url";
import { C } from "./config";
import { experienceInkTexture, inkPickupTexture } from "./pickup-art";
import type { Pickup } from "./types";
import { xpFragmentIndex, xpFragments } from "./xp-fragments";

const images = [trazo, palabra, recuerdo];
const inkSize = { height: 0.68, aspect: 1 };

export class PickupView {
  private readonly plane = new T.PlaneGeometry(1, 1);
  private readonly pose = new T.Object3D();
  private readonly roll = new T.Quaternion();
  private readonly normal = new T.Vector3(0, 0, 1);
  private readonly batches: { mesh: T.InstancedMesh; ready: boolean }[];
  private readonly shade: T.InstancedMesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  private readonly halo: T.InstancedMesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  private readonly ink: T.InstancedMesh<T.PlaneGeometry, T.MeshBasicMaterial>;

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
      new T.MeshBasicMaterial({
        map: experienceInkTexture(),
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        toneMapped: false,
      }),
      C.pickupCap,
    );
    this.ink = new T.InstancedMesh(
      this.plane,
      new T.MeshBasicMaterial({
        map: inkPickupTexture(),
        alphaTest: 0.24,
        toneMapped: false,
      }),
      C.pickupCap,
    );
    for (const mesh of [
      this.shade,
      this.halo,
      this.ink,
      ...this.batches.map(({ mesh }) => mesh),
    ]) {
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      scene.add(mesh);
    }
  }

  begin() {
    this.shade.count = this.halo.count = this.ink.count = 0;
    for (const { mesh } of this.batches) mesh.count = 0;
  }

  draw(pickup: Pickup, camera: T.Camera, time: number, low: boolean, blend: number) {
    const x = renderX(pickup, blend), z = renderZ(pickup, blend);
    const phase = low ? 0 : time * 2.1 + x * 0.43 + z * 0.27;
    const hover = Math.sin(phase) * 0.065;
    const isInk = pickup.kind === "ember";
    const index = xpFragmentIndex(pickup.value);
    const { mesh, ready } = this.batches[index];
    if (!isInk && !ready) return false;

    const { height, aspect } = isInk ? inkSize : xpFragments[index];
    this.pose.position.set(x, 0.048, z);
    this.pose.rotation.set(-Math.PI / 2, 0, 0);
    this.pose.scale.set(height * 0.89, height * 0.65, 1);
    this.pose.updateMatrix();
    this.shade.setMatrixAt(this.shade.count++, this.pose.matrix);

    this.pose.position.set(x, (isInk ? 0.42 : 0.5 + index * 0.09) + hover, z);
    this.pose.quaternion
      .copy(camera.quaternion)
      .multiply(
        this.roll.setFromAxisAngle(this.normal, Math.sin(phase) * 0.11),
      );
    this.pose.scale.set(height * aspect, height, 1);
    this.pose.updateMatrix();
    const sprite = isInk ? this.ink : mesh;
    sprite.setMatrixAt(sprite.count++, this.pose.matrix);
    if (isInk) return true;

    // Keep the ink accents behind the paper so the lettering stays sharp.
    this.pose.translateZ(-0.035);
    const angle = Math.sin(x * 2.1 + z * 3.3) * Math.PI + Math.sin(phase * 0.8) * 0.18;
    this.pose.quaternion
      .copy(camera.quaternion)
      .multiply(this.roll.setFromAxisAngle(this.normal, angle));
    const spread = 1.86 + Math.sin(phase * 0.73) * 0.06;
    this.pose.scale.set(height * aspect * spread, height * spread, 1);
    this.pose.updateMatrix();
    this.halo.setMatrixAt(this.halo.count++, this.pose.matrix);
    return true;
  }

  commit() {
    if (this.shade.count) this.shade.instanceMatrix.needsUpdate = true;
    if (this.halo.count) this.halo.instanceMatrix.needsUpdate = true;
    if (this.ink.count) this.ink.instanceMatrix.needsUpdate = true;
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
    for (const mesh of [this.shade, this.halo, this.ink]) {
      if (mesh !== this.shade) mesh.material.map?.dispose();
      mesh.material.dispose();
      mesh.dispose();
      mesh.removeFromParent();
    }
    this.plane.dispose();
  }
}
