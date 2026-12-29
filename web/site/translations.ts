// What still needs translating: `npm run translations` prints it. Nothing breaks when a translation is
// missing (the English shows), so a new card can go in without one.
import { globSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { CHECKED, TOPICS } from "../src/exams.ts";
import { SECTIONS } from "../src/practice/jobs.ts";
import chinese from "../src/zh/index.ts";
import { DECK_PAGES } from "./decks.ts";
import { readDecks } from "./library.ts";

const WEB = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, WEB), "utf8");

/** Everything the screens say. */
export function wanted(): Set<string> {
  const found = new Set<string>();
  const source = [...globSync("{src,site}/*.tsx", { cwd: WEB })].filter((f) => !f.endsWith("Rich.tsx")).map(read).join("\n");
  // Strings on a line with t( or <Rich text, and the names and labels in tables that are translated later.
  for (const line of source.split("\n").filter((l) => /\bt\(|\btext=["']|name: "|label: "|^\s+\["\w+", "|^\s+\[\d+, "/.test(l))) {
    for (const [, before, a, b] of line.matchAll(/(\bt\(|[?:] |text=|name: |hint: |label: |, )(?:"((?:[^"\\]|\\.)*)"|'([^']*)')/g)) {
      const text = (a ?? b!).replace(/\\(.)/g, "$1");
      const said = /[A-Za-z]{2}/.test(text) && !/^[a-z0-9_/#.-]+$/.test(text);
      if (before === "t(" || (said && /^(text=|name: |hint: |label: |, |[?:] )$/.test(before!))) found.add(text);
    }
  }
  for (const text of ["learning", "review", "relearning", "Request failed", "Not in the exam spec", CHECKED]) found.add(text);
  // What the API can answer, such as "That username is taken".
  const api = globSync("../api/app/{,routers/}*.py", { cwd: WEB }).map(read).join("\n");
  for (const [, text] of api.matchAll(/(?:HTTPException\([^")]*|_too_many\(|"detail": |description=)"([^"{]{6,})"/g)) found.add(text!);
  for (const s of SECTIONS) {
    for (const text of [s.welcome, ...s.examples.map((e) => e.why)]) found.add(text);
    for (const j of s.jobs) for (const text of [j.title, j.story, j.lesson, ...j.steps.map((step) => step.goal)]) found.add(text);
  }
  for (const { topic, intro, exams } of TOPICS) {
    for (const text of [topic, intro]) found.add(text);
    for (const e of exams) for (const text of [e.facts, e.lasts, e.note, ...(e.more ?? []).map((m) => m.label)]) found.add(text);
  }
  for (const page of Object.values(DECK_PAGES)) for (const text of [page.topic, page.title, page.exams, page.intro]) if (text) found.add(text);
  for (const deck of readDecks()) {
    for (const text of [deck.name, deck.description, deck.group, ...deck.levels, ...deck.tags]) found.add(text);
  }
  return found;
}

/** The cards: questions, and answers that aren't only the command. */
export const wantedCards = () => new Set(readDecks().flatMap((d) => d.cards.flatMap((c) => [c.front, c.back].filter(Boolean))));

export function wantedExams(): Set<string> {
  const files = globSync("../api/app/library/exams/*.md", { cwd: WEB }).filter((f) => !f.includes("infra-ascent"));
  const lines = files.flatMap((f) => read(f).split("\n"));
  return new Set(lines.flatMap((l) => (l.startsWith("? ") ? [l.slice(2).split("|").slice(2).join("|").trim()] : /^[*>-] /.test(l) ? [l.slice(2).trim()] : [])));
}

/** Not words, or only ever seen by programs. */
const SKIP = new Set(["Coracle", "[A-Za-z0-9_\\-]+", "Not Found", "Needs a valid Coracle key"]);
/** The locked deck, which isn't in the public copy. */
const LOCKED = new Set(["Hidden Booty", "Interview", "Warm-up", "Engineer", "Senior"]);
/** Names and commands in cards read the same in both. In words.ts they are listed, to show it's on purpose. */
const same = (text: string) => !/[a-z]{2,}/.test(text.replace(/`[^`]*`/g, "")) || !/ /.test(text.replace(/`[^`]*`/g, "").trim());

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const [name, list, have] of [
    ["words.ts", wanted(), chinese.words],
    ["cards.json", wantedCards(), chinese.cards],
    ["exams.json", wantedExams(), chinese.exams],
  ] as const) {
    const missing = [...list].filter((text) => !Object.hasOwn(have, text) && !SKIP.has(text) && !(name !== "words.ts" && same(text)));
    const unused = Object.keys(have).filter((text) => !list.has(text) && !LOCKED.has(text));
    console.log(`\n${name}: ${missing.length} to translate, ${unused.length} no longer used`);
    for (const text of missing) console.log(`  + ${JSON.stringify(text)}`);
    for (const text of unused) console.log(`  - ${JSON.stringify(text)}`);
  }
}
