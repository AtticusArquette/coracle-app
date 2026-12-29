// 简体中文. words.ts is the app and the public pages, cards.json the decks, exams.json the master exams.
// The keys are the English text exactly. `npm run translations` lists what is missing or out of date.
import type { Translations } from "../i18n.ts";
import cards from "./cards.json" with { type: "json" };
import exams from "./exams.json" with { type: "json" };
import { words } from "./words.ts";

export default { words, cards, exams } satisfies Translations;
