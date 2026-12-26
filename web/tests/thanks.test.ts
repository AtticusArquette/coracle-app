// The Ko-fi note: not on the first login, then each time until it's told to stop.
import assert from "node:assert/strict";
import { test } from "node:test";
import { countLogin, neverAgain } from "../src/thanks.ts";

function box() {
  const kept = new Map<string, string>();
  return () => ({ getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
}

test("the note waits for the second login, and stops when asked", () => {
  const store = box();
  assert.deepEqual([countLogin(store), countLogin(store), countLogin(store)], [false, true, true]);
  neverAgain(store);
  assert.deepEqual([countLogin(store), countLogin(store)], [false, false]);
});

test("without storage there is no note", () => {
  const broken = () => {
    throw new Error("blocked");
  };
  neverAgain(broken);
  assert.equal(countLogin(broken), false);
});
