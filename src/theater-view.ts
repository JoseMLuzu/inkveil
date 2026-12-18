import * as T from "three";
import { stageBounds } from "./archive-layout";
import { preloadImage } from "./image-preload";
import stage from "/assets/arena/teatro_base.png?url";
import moon from "/assets/arena/luna_carton.png?url";

// Undo the camera's foreshortening so the painted clock retains its perspective.
export const stageDepth = stageBounds.width * 941 / 1672 * Math.hypot(28, 22) / 28;

export class TheaterView {
  readonly root = new T.Group();
  private readonly pivot = new T.Group();
  private readonly wood = new T.Texture();
  private readonly cardboard = new T.Texture();
  private readonly floor = new T.MeshBasicMaterial({ map: this.wood, fog: false });
  private readonly dust = new T.InstancedMesh(new T.CircleGeometry(.045, 6),
    new T.MeshBasicMaterial({ color: 0xffebaf, transparent: true, opacity: .58, depthWrite: false }), 48);
  private readonly matrix = new T.Matrix4();

  constructor() {
    this.root.visible = false;
    this.root.position.z = stageBounds.centerZ;
    this.root.rotation.x = -Math.PI / 2;
    this.wood.colorSpace = this.cardboard.colorSpace = T.SRGBColorSpace;
    const floor = new T.Mesh(new T.PlaneGeometry(stageBounds.width, stageDepth), this.floor);
    floor.renderOrder = -10;
    this.pivot.position.set(-6, stageDepth / 2, .01);
    const cord = new T.Mesh(new T.PlaneGeometry(.09, 5.8), new T.MeshBasicMaterial({color: 0x412520}));
    cord.position.y = -2.9;
    const crescent = new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial({
      map: this.cardboard, transparent: true, depthWrite: false, fog: false,
    }));
    crescent.position.set(1.4, -9.4, .01);
    crescent.renderOrder = -8;
    this.pivot.add(cord, crescent);
    this.dust.frustumCulled = false;
    this.dust.renderOrder = -7;
    this.root.add(floor, this.pivot, this.dust);
  }

  async prepare() {
    if (this.wood.image) return;
    const [base, cutout] = await Promise.all([preloadImage(stage), preloadImage(moon)]);
    this.wood.image = base;
    this.cardboard.image = cutout;
    this.wood.needsUpdate = this.cardboard.needsUpdate = true;
    this.pivot.children[1].scale.set(8.4 * cutout.width / cutout.height, 8.4 * Math.hypot(28,22) / 28, 1);
  }

  draw(time: number, low: boolean) {
    const phase = low ? 0 : time * Math.PI / 4;
    this.pivot.rotation.z = .045 * Math.sin(phase);
    this.floor.color.setRGB(.92 + .035 * Math.cos(2 * phase), .87 + .04 * Math.cos(2 * phase), .85);
    this.dust.visible = !low;
    if (low) return;
    for (let i = 0; i < this.dust.count; i++) {
      const x = (i * 23 % 59) - 29 + Math.sin(i + phase);
      const y = (i * 13 % 41) - 20 + 1.4 * Math.cos(i * 5 + phase);
      this.dust.setMatrixAt(i, this.matrix.makeTranslation(x, y, .03));
    }
    this.dust.instanceMatrix.needsUpdate = true;
  }
}
