// The Chinese. A missing translation is fine (the English shows), but one that is there has to match its
// English: the same {values}, the same tags, and above all the same commands.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cardText, examText, pageIn, setLanguage, t } from "../src/i18n.ts";
import chinese from "../src/zh/index.ts";

const all = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map((m) => m[0]).sort();
const SHARED = /```[\s\S]*?```|`[^`]*`/g;

test("translations keep the values, tags and commands of the English", () => {
  for (const [english, text] of Object.entries(chinese.words)) {
    assert.ok(text.trim(), english);
    assert.deepEqual(all(text, /\{\w+\}|<\/?\w+>/g), all(english, /\{\w+\}|<\/?\w+>/g), english);
  }
  for (const list of [chinese.cards, chinese.exams]) {
    for (const [english, text] of Object.entries(list)) assert.deepEqual(all(text, SHARED), all(english, SHARED), english);
  }
});

test("English until Chinese is loaded, and English again for what isn't translated", () => {
  setLanguage("en");
  assert.equal(t("{n} cards", { n: 3 }), "3 cards");
  setLanguage("zh", chinese);
  assert.equal(t("{n} cards", { n: 3 }), "3 张卡片");
  assert.equal(t("Nobody has translated this {n}", { n: 1 }), "Nobody has translated this 1");
  assert.equal(t("constructor"), "constructor"); // not a word, though every object has one
  assert.equal(cardText("A card I wrote"), "A card I wrote");
  const [question, translated] = Object.entries(chinese.cards)[0]!;
  assert.equal(cardText(question), translated);
  assert.equal(examText(question), translated); // an exam can ask a card's question
  setLanguage("en");
});

test("each language has its own address for a public page", () => {
  assert.equal(pageIn("en", "/privacy"), "/privacy");
  assert.equal(pageIn("zh", "/privacy"), "/zh/privacy");
  assert.equal(pageIn("zh", "/"), "/zh");
});
