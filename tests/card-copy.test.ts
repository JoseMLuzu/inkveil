import assert from "node:assert/strict";
import test from "node:test";
import { cardCopy } from "../src/card-copy";
import { availableCards, fusionCards, newBuild, weapons } from "../src/progression";
import { relicCards, relics } from "../src/relics";
import { inkWeapons } from "../src/ink-config";

test("Katana cards show the actual cut and damage changes for every upgrade", () => {
  const b = newBuild();
  const levels = inkWeapons.katana.levels;
  for (let n = 1; n < levels.length; n++) {
    b.weapons.katana = n;
    const card = availableCards(b, 100, 100).find(c => c.id === "katana")!;
    const [level, stat, detail] = cardCopy(card);
    assert.match(level, / → /);
    assert.equal(stat, `${levels[n-1].cuts} → ${levels[n].cuts} cortes`);
    assert.ok(detail.startsWith("+" + (levels[n].damage - levels[n-1].damage) + " "));
  }
});

test("Relic summaries include their configured value and fusions omit level labels", () => {
  for (const r of relics) {
    for (let n = 0; n < r.niveles.length; n++) {
      const b = newBuild();
      b.relics = r.receta ? Object.fromEntries(r.receta.map(id => [id, 3])) : { [r.id]: n };
      const card = relicCards(b, !!r.receta).find(c => c.relic === r.id)!;
      const [level, effect, detail] = cardCopy(card);
      assert.equal(!!level, !r.receta);
      assert.ok(effect.includes(String(r.valores[n]).replace(".", ",")), r.nombre);
      assert.ok(detail);
    }
  }
  const b = newBuild();
  b.weapons = {katana: weapons.katana.max, pistols: weapons.pistols.max};
  const fusion = fusionCards(b)[0];
  assert.equal(cardCopy(fusion)[0], "");
  assert.equal(cardCopy(fusion)[2], fusion.description);
});
