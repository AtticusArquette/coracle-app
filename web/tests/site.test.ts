// The public pages: the cards they show are the real ones, and old links still work.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { DECK_PAGES } from "../site/decks.ts";
import { asText, pick } from "../site/library.ts";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const samples = pick();

test("samples.json matches the decks", () => {
  assert.equal(read("../site/samples.json"), asText(samples), "Run: npm run samples");
});

test("every deck has a page, with cards from each level", () => {
  assert.deepEqual(samples.decks.map((d) => d.slug).sort(), Object.keys(DECK_PAGES).sort());
  for (const deck of samples.decks) {
    assert.ok(deck.name && deck.description, deck.slug);
    assert.deepEqual(deck.samples.map((c) => c.level), [1, 1, 1, 2, 2, 2, 3, 3, 3], deck.slug);
    for (const card of deck.samples) assert.ok(card.back || card.answers, `${deck.slug}: ${card.front}`);
  }
  const paths = Object.values(DECK_PAGES).map((p) => p.path);
  assert.equal(new Set(paths).size, paths.length);
});

test("the locked deck has no public page", () => {
  const files = readdirSync(new URL("../../api/app/library/", import.meta.url)).filter((f) => f.endsWith(".md"));
  const locked = files.filter((f) => f.startsWith("90-")).map((f) => f.slice(3, -3)); // none in the public copy
  assert.equal(samples.decks.length, files.length - locked.length);
  for (const deck of samples.decks) assert.ok(!locked.includes(deck.slug), deck.slug);
});

function visit({ hash = "", search = "", token = "", installed = false, blocked = false, lang = "", pathname = "/" }) {
  let to = "";
  const storage = { getItem: (key: string) => (key === "coracle.lang" ? lang : token) || null };
  const window = {
    location: { hash, search, pathname, replace: (url: string) => void (to = url) },
    matchMedia: () => ({ matches: installed }),
    localStorage: storage,
    get sessionStorage() {
      if (blocked) throw new Error("blocked");
      return storage;
    },
  };
  runInNewContext(read("../public/go.js"), window);
  return to;
}

test("the front page sends the right people to the app", () => {
  assert.equal(visit({}), "");
  assert.equal(visit({ hash: "#decks" }), "");
  assert.equal(visit({ blocked: true }), "");
  assert.equal(visit({ hash: "#/terminal?in=docker" }), "/app#/terminal?in=docker");
  assert.equal(visit({ hash: "#//evil.example" }), "/app#//evil.example"); // still this site
  assert.equal(visit({ token: "t" }), "/app");
  assert.equal(visit({ installed: true }), "/app");
  assert.equal(visit({ token: "t", search: "?home" }), "");
  assert.equal(visit({ lang: "zh" }), "/zh");
  assert.equal(visit({ lang: "zh", pathname: "/zh" }), "");
  assert.equal(visit({ lang: "zh", search: "?home" }), "");
});
