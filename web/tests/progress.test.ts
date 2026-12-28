// A guest's finished jobs last as long as the tab, or for good if they log in.
import assert from "node:assert/strict";
import { test } from "node:test";
import { keepGuestJobs } from "../src/progress.ts";

function box(jobs?: string[]) {
  const kept = new Map<string, string>(jobs ? [["coracle.jobs", JSON.stringify(jobs)]] : []);
  const store = () => ({
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  });
  return { store, jobs: () => JSON.parse(kept.get("coracle.jobs") ?? "null") as string[] | null };
}

test("logging in keeps what a guest finished, once each", () => {
  const tab = box(["bash/a", "docker/b"]);
  const browser = box(["bash/a", "aws/c"]);
  keepGuestJobs(tab.store, browser.store);
  assert.deepEqual(browser.jobs(), ["bash/a", "aws/c", "docker/b"]);
  assert.equal(tab.jobs(), null);
});

test("nothing done as a guest changes nothing", () => {
  const browser = box(["aws/c"]);
  keepGuestJobs(box().store, browser.store);
  assert.deepEqual(browser.jobs(), ["aws/c"]);
});

test("without storage, logging in still works", () => {
  const broken = () => {
    throw new Error("blocked");
  };
  keepGuestJobs(broken, broken);
});
