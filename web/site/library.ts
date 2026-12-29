// Picks what the public pages show from the decks in api/app/library, and keeps it in samples.json.
// A copy, because the web image is built from this folder alone. tests/site.test.ts fails if it is
// out of date: run `npm run samples` after changing a deck.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export type Sample = { front: string; back: string; answers: string; check_mode: "" | "run" | "match"; level: number; objective: string };
export type PublicDeck = { slug: string; name: string; description: string; levels: string[]; fronts: string[]; samples: Sample[] };
export type Samples = { decks: PublicDeck[]; drills: Sample[] };

const LIBRARY = new URL("../../api/app/library/", import.meta.url);
const OUT = new URL("samples.json", import.meta.url);
const PER_LEVEL = 3;
// The challenges on the front page.
const DRILLS = [
  "Count the `ERROR` lines in `app.log`",
  "Print `config.json`'s `database.host` value, without quotes",
  "Count the requests per client address in `access.log`, busiest first",
];

export type WholeDeck = PublicDeck & { cards: Sample[]; group: string; tags: string[] };

function parse(file: string): WholeDeck {
  const text = readFileSync(new URL(file, LIBRARY), "utf8");
  const field = (pattern: RegExp) => text.match(pattern)?.[1]?.trim() ?? "";
  const cards: (Sample & { lines: string[] })[] = [];
  for (const line of text.split("\n")) {
    const front = line.match(/^\*\*(.+?)\*\*(?:\s+(.*))?$/); // the answer can start on the same line
    const typed = line.match(/^(run)?\$ (.+)/);
    const level = line.match(/^level: ([1-3])(?:, (.+))?$/);
    const card = cards.at(-1);
    if (front) cards.push({ front: front[1]!, back: "", answers: "", check_mode: "", level: 0, objective: "", lines: front[2] ? [front[2]] : [] });
    else if (!card || card.level) continue; // headings, and anything after a card's last line
    else if (typed) {
      card.check_mode = typed[1] ? "run" : "match";
      card.answers += `${card.answers && "\n"}${typed[2]!.trim()}`;
    } else if (level) {
      card.level = Number(level[1]);
      card.objective = level[2] ?? "";
      card.back = card.lines.join("\n").trim();
    } else card.lines.push(line);
  }
  const all = cards.map(({ lines: _, ...card }) => card);
  // A few from each level, spread through the deck.
  const samples = [1, 2, 3].flatMap((level) => {
    const these = all.filter((c) => c.level === level);
    const count = Math.min(PER_LEVEL, these.length);
    return Array.from({ length: count }, (_, i) => these[Math.floor((i * these.length) / count)]!);
  });
  return {
    slug: file.replace(/^\d+-|\.md$/g, ""),
    name: field(/^# (.+)$/m),
    description: field(/^> (.+)$/m),
    levels: field(/^levels: (.+)$/m).split("|").map((l) => l.trim()),
    fronts: all.map((c) => c.front),
    samples,
    cards: all,
    group: field(/^group: (.+)$/m),
    tags: [...text.matchAll(/^## (.+)$/gm)].map((m) => m[1]!.trim()),
  };
}

/** Every public deck, with all of its cards. */
export const readDecks = () =>
  readdirSync(LIBRARY)
    .filter((f) => f.endsWith(".md") && !f.startsWith("90-")) // 90 is locked, so it stays out of sight here
    .sort()
    .map(parse);

export function pick(): Samples {
  const decks = readDecks();
  const bash = decks.find((d) => d.slug === "bash")!;
  const drills = DRILLS.map((front) => {
    const card = bash.cards.find((c) => c.front === front);
    if (!card) throw new Error(`No Bash card called: ${front}`);
    return card;
  });
  return { decks: decks.map(({ cards: _, group: __, tags: ___, ...deck }) => deck), drills };
}

export const asText = (samples: Samples) => `${JSON.stringify(samples, null, 1)}\n`;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) writeFileSync(OUT, asText(pick()));
