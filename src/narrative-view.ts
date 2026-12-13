import * as T from "three";
import quillUrl from "/assets/intro/pluma.png?url";
import quillData from "./assets/pluma-gota.json";
import { narrativeTuning as tuning } from "./character-config";
import { clamp } from "./config";
import { preloadImage } from "./image-preload";
import type { NarrativeCast, Point } from "./player-abilities";
import { SpecialAtlas, type SpecialGesture } from "./special-atlas";
import { narrativePose } from "./special-animation";
import { calligraphyArt, dropArt, imprintArt, UltimateSplash } from "./ultimate-art";

export class NarrativeView {
  private readonly castArt = new SpecialAtlas("pausa_cast");
  private readonly marginArt = new SpecialAtlas("pausa_fx");
  private readonly mesh = new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial({
    transparent: true, alphaTest: .025, depthWrite: false, fog: false, toneMapped: false,
  }));
  private readonly glyphs = tuning.lines.map((_, index) => new T.Mesh(
    new T.PlaneGeometry(), new T.MeshBasicMaterial({
      map: calligraphyArt(80 + index * 17), transparent: true, depthWrite: false, toneMapped: false,
    }),
  ));
  private readonly quill = new T.Sprite(new T.SpriteMaterial({
    transparent: true, alphaTest: .035, depthWrite: false, fog: false, toneMapped: false,
  }));
  private readonly drop = new T.Sprite(new T.SpriteMaterial({
    map: dropArt(), transparent: true, alphaTest: .032, depthWrite: false, fog: false, toneMapped: false,
  }));
  private readonly seal = new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial({
    map: imprintArt(), transparent: true, depthWrite: false, fog: false, toneMapped: false,
  }));
  private readonly splash: UltimateSplash;

  constructor(scene: T.Scene) {
    this.splash = new UltimateSplash(scene);
    for (const plane of [this.mesh, ...this.glyphs]) {
      plane.rotation.x = -Math.PI / 2;
      plane.renderOrder = -1;
      plane.visible = false;
    }
    this.seal.visible = this.quill.visible = this.drop.visible = false;
    const { size, nibPivot } = quillData.quill;
    this.quill.center.set(nibPivot[0] / size[0], 1 - nibPivot[1] / size[1]);
    this.quill.renderOrder = .3;
    this.drop.renderOrder = .4;
    this.drop.center.set(.50, .08);
    scene.add(this.seal, this.mesh, ...this.glyphs, this.quill, this.drop);
  }

  async prepare() {
    const [image] = await Promise.all([preloadImage(quillUrl), this.castArt.prepare(), this.marginArt.prepare()]);
    if (!this.quill.material.map) {
      const map = new T.Texture(image);
      map.colorSpace = T.SRGBColorSpace;
      map.minFilter = T.LinearFilter;
      map.generateMipmaps = false;
      map.needsUpdate = true;
      this.quill.material.map = map;
      this.quill.material.needsUpdate = true;
    }
  }

  draw(field: NarrativeCast | undefined, position: Point, time: number, reduced: boolean): SpecialGesture | undefined {
    this.seal.visible = this.mesh.visible = this.quill.visible = this.drop.visible = false;
    for (const glyph of this.glyphs) glyph.visible = false;
    this.splash.clear();
    if (!field) return undefined;
    const age = time - field.started;
    const sample = narrativePose(age, reduced);
    const drawn = this.marginArt.frame(sample.effect);
    const { x, z } = age < tuning.prepare ? position : field;
    if (drawn) {
      // The inner margins align with the gameplay rectangle and leave the interior readable.
      const width = field.width / .74;
      const depth = field.depth / .35;
      this.mesh.visible = true;
      if (this.mesh.material.map !== drawn.texture) {
        this.mesh.material.map = drawn.texture;
        this.mesh.material.needsUpdate = true;
      }
      this.mesh.position.set(x + (.5 - drawn.anchor.x) * width, .046,
        z + (.5 - drawn.anchor.y) * depth);
      this.mesh.scale.set(width, depth, 1);
      this.mesh.material.opacity = sample.fade * (age < tuning.prepare ? .47 * clamp(age / .24, 0, 1) : .93);
    }
    if (!reduced && age < tuning.writeAt) this.splash.unfurl(x, z, clamp(age / tuning.writeAt, 0, 1));
    this.writeLines(field, age, sample.fade, reduced);

    if (sample.impact < 0) this.drawDrop(field, age, reduced);
    else if (sample.fade > 0) this.splash.impact(x, z, sample.impact, Math.min(field.width, field.depth) * 1.85, reduced);
    if (!reduced) this.drawSeal(field, age, sample.impact, sample.fade);
    this.splash.commit();

    if (sample.body < 0) return undefined;
    return { atlas: this.castArt, frame: sample.body, opacity: sample.bodyAlpha };
  }

  private writeLines(field: NarrativeCast, age: number, fade: number, reduced: boolean) {
    const { x, z, width, depth } = field;
    let current = -1;
    let lift = 0;
    let nibX = x - width * .43;
    let nibZ = z - depth * .32;
    for (const [index, glyph] of this.glyphs.entries()) {
      const start = index === 0 ? tuning.writeAt : tuning.lines[index - 1];
      const end = tuning.lines[index];
      const returnTime = index === 0 || reduced ? 0 : (end - start) * .21;
      const progress = clamp((age - start - returnTime) / (end - start - returnTime), 0, 1);
      const rowZ = z + (index - 1) * depth * .32;
      const length = width * .84;
      if (progress > 0 && fade > 0) {
        glyph.visible = true;
        glyph.position.set(x - length * (1 - progress) / 2, .053, rowZ);
        glyph.scale.set(length * progress, depth * .20, 1);
        glyph.material.map!.repeat.x = progress;
        const imprint = clamp((age - end) / .16, 0, 1);
        glyph.material.color.setHex(imprint < 1 ? 0xcea595 : 0xffffff);
        glyph.material.opacity = fade * (age >= end ? .74 + .26 * (1 - imprint) : .88);
      }
      if (age >= start && age < end) {
        current = index;
        nibX = x - length / 2 + progress * length;
        nibZ = rowZ + (reduced ? 0 : Math.sin(progress * 33 + index) * depth * .034);
        if (age < start + returnTime) {
          const back = (age - start) / returnTime;
          lift = Math.sin(back * Math.PI);
          nibX += length * (1 - back * back * (3 - 2 * back));
          nibZ -= depth * .32 * (1 - back);
        }
      }
    }
    if (this.quill.material.map && age >= tuning.prepare && age < tuning.dropAt + .08 &&
        (current >= 0 || age < tuning.writeAt)) {
      const ready = clamp((age - tuning.prepare) / (tuning.writeAt - tuning.prepare), 0, 1);
      const scale = (reduced ? 2.6 : 5.2) * (.68 + ready * .32);
      this.quill.visible = true;
      this.quill.position.set(nibX, .24 + lift + (1 - ready) * 1.05, nibZ);
      this.quill.scale.set(scale, scale * .91, 1);
      this.quill.material.rotation = -.12 + lift * .34 + (reduced ? 0 : Math.sin(age * 16) * .11);
      this.quill.material.opacity = clamp(ready * 2.5, 0, .96);
    }
  }

  private drawSeal(field: NarrativeCast, age: number, impact: number, fade: number) {
    if (age < tuning.lines[0] || fade <= 0) return;
    const fall = clamp((age - tuning.dropAt) / (tuning.impactAt - tuning.dropAt), 0, 1) ** 2.2;
    let turns = 0;
    for (const at of tuning.lines) {
      const t = clamp((age - at) / .28, 0, 1);
      turns += 1 - (1 - t) ** 3;
    }
    const press = clamp(impact / .12, 0, 1);
    const raised = 1.86 + turns * .90;
    const span = raised * (1 - fall) + fall * (field.depth * 1.4 + 1.2 * (1 - press));
    this.seal.visible = true;
    this.seal.renderOrder = impact < 0 ? .29 : -.7;
    this.seal.position.set(field.x, .07 + 5.1 * (1 - fall), field.z);
    this.seal.rotation.set(-.76 - (Math.PI / 2 - .76) * fall, 0, turns * Math.PI / 3);
    this.seal.scale.setScalar(span);
    this.seal.material.opacity = Math.min(1, turns * 1.7) * Math.min(1, fade * 2.5);
  }

  private drawDrop(field: NarrativeCast, age: number, reduced: boolean) {
    const begins = tuning.lines[0];
    if (age < begins) return;
    const growth = clamp((age - begins) / (tuning.dropAt - begins), 0, 1);
    const fall = clamp((age - tuning.dropAt) / (tuning.impactAt - tuning.dropAt), 0, 1);
    const scale = (.27 + growth * 1.36) * (reduced ? .76 : 1);
    this.drop.visible = true;
    this.drop.position.set(field.x, .12 + (1 - fall ** 2.2) * 3.75, field.z);
    this.drop.scale.set(scale * (1 - fall * .22), scale * (1.3 + fall * .78), 1);
    this.drop.material.opacity = clamp(growth * 4, 0, 1);
  }

  dispose() {
    for (const plane of [this.mesh, ...this.glyphs]) {
      plane.geometry.dispose();
      if (plane !== this.mesh) plane.material.map?.dispose();
      plane.material.dispose();
    }
    this.seal.removeFromParent();
    this.seal.material.map?.dispose();
    this.seal.material.dispose();
    this.seal.geometry.dispose();
    this.drop.material.map?.dispose();
    this.drop.material.dispose();
    this.quill.material.map?.dispose();
    this.quill.material.dispose();
    this.castArt.dispose();
    this.marginArt.dispose();
    this.splash.dispose();
  }
}
