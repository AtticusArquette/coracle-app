// Languages. The English text is its own key: t("Study") gives the Chinese for it, or the English
// again if nobody has translated it yet. So new text always works, and is never blank.
//
// Cards and exams have lists of their own (zh/cards.json, zh/exams.json), used in api.ts. A card
// somebody has edited no longer matches, and shows what they wrote.
export type Lang = "en" | "zh";
export type Words = Record<string, string>;
export type Translations = { words: Words; cards: Words; exams: Words };
export const LANGUAGES: { lang: Lang; name: string; locale: string }[] = [
  { lang: "en", name: "English", locale: "en-GB" },
  { lang: "zh", name: "简体中文", locale: "zh-CN" },
];

const KEY = "coracle.lang";
let current: Lang = "en";
const NONE: Translations = { words: {}, cards: {}, exams: {} };
let all = NONE;

export const language = () => current;
/** For dates, and the page's lang attribute. */
export const locale = () => LANGUAGES.find((l) => l.lang === current)!.locale;

export function setLanguage(lang: Lang, translations = NONE): void {
  current = lang;
  all = translations;
}

const look = (list: Words, text: string) => (Object.hasOwn(list, text) ? list[text]! : text);

/** Text from a card in the library. */
export const cardText = (text: string) => look(all.cards, text);
/** Text from a master exam, which can also ask a card's question. */
export const examText = (text: string) => look(all.exams, look(all.cards, text));

/** t("{n} cards", { n: 3 }) */
export function t(text: string, values: Record<string, string | number> = {}): string {
  return look(all.words, text).replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole));
}

export function savedLanguage(): Lang | null {
  try {
    const saved = localStorage.getItem(KEY);
    return LANGUAGES.find((l) => l.lang === saved)?.lang ?? null;
  } catch {
    return null;
  }
}

export function saveLanguage(lang: Lang): void {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* storage unavailable: it's chosen again next time */
  }
}

/** Call before anything is drawn. Only people reading Chinese download the Chinese. */
export async function loadLanguage(lang: Lang): Promise<void> {
  try {
    setLanguage(lang, lang === "zh" ? (await import("./zh/index.ts")).default : NONE);
  } catch {
    setLanguage("en"); // the download failed: English is better than nothing
  }
  document.documentElement.lang = locale();
}

/** What you chose, or else what your browser asks for. */
export const preferredLanguage = (): Lang => savedLanguage() ?? (/^zh\b/i.test(navigator.language) ? "zh" : "en");

/** The address of a public page in this language: /docker-flashcards, or /zh/docker-flashcards. */
export const pageIn = (lang: Lang, path: string) => (lang === "en" ? path : path === "/" ? "/zh" : `/zh${path}`);
