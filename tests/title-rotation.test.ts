import assert from "node:assert/strict";
import test from "node:test";
import { TitleRotation } from "../src/title-rotation";

test("The cover starts with the pilgrim and rotates only on entry", () => {
  const rotation = new TitleRotation();
  assert.equal(rotation.next, "pilgrim");
  assert.equal(rotation.next, "pilgrim");
  assert.equal(rotation.enter(), "pilgrim");
  assert.equal(rotation.next, "garden");
  assert.equal(rotation.next, "garden");
  assert.equal(rotation.enter(), "garden");
  assert.equal(rotation.enter(), "manuscript");
  assert.equal(rotation.enter(), "pilgrim");
});

test("A reload continues the current tab's cover sequence", () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
  assert.equal(new TitleRotation(storage).enter(), "pilgrim");
  assert.equal(new TitleRotation(storage).enter(), "garden");
  assert.equal(new TitleRotation(storage).enter(), "manuscript");
  assert.equal(new TitleRotation(storage).enter(), "pilgrim");
});

test("The cover rotation works with invalid or unavailable session storage", () => {
  const storage = {
    getItem: () => "12",
    setItem: () => { throw new Error("Storage unavailable"); },
  };
  const rotation = new TitleRotation(storage);
  assert.equal(rotation.enter(), "pilgrim");
  assert.equal(rotation.enter(), "garden");
  const blocked = new TitleRotation({
    getItem: () => { throw new Error("Storage unavailable"); },
    setItem: () => {},
  });
  assert.equal(blocked.enter(), "pilgrim");
});
