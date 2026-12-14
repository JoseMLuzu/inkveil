import { test } from "node:test";
import assert from "node:assert/strict";
import { AtlasAnimation, atlasProportions } from "../src/atlas-motion";
import { PLAYER_VISUAL_HEIGHT } from "../src/enemy-clips";

// Mean opaque bounds across six front walk frames, excluding transparent margins.
const measurements = [
  ["el_borrado", 146.33, 283, 320],
  ["la_cronista", 131.33, 297.5, 320],
  ["el_cartografo", 229, 489.67, 512],
] as const;

test("Front walks match the Pilgrim height while retaining the narrower Chronicler silhouette", () => {
  for (const [id, width, height, cell] of measurements) {
    const animation = new AtlasAnimation(id);
    animation.advance(.1, 0, 1);
    const size = PLAYER_VISUAL_HEIGHT * 1.08 * animation.scale / cell;
    const shape = atlasProportions[id];
    const visibleWidth = width * size * shape.width;
    if (id === "la_cronista") {
      assert.ok(visibleWidth >= 1.30 && visibleWidth <= 1.40);
      assert.ok(shape.width / shape.height <= 1.2, "Avoid stretching the hood and quill");
    } else {
      assert.ok(Math.abs(visibleWidth - 1.965) < .12, id + " width");
    }
    assert.ok(Math.abs(height * size * shape.height - 2.554) < .04, id + " height");
  }
});
