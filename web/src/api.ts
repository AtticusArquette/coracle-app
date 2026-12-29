// A thin, typed wrapper around the Coracle API. Every call goes to /api/..., which Caddy
// (in Docker) or Vite's proxy (in `npm run dev`) forwards to FastAPI.
//
// The server speaks English. The library's cards and exams are put into the reader's language here,
// on their way in, so nothing else has to know. What is stored doesn't change with the language.
import { cardText, examText, t } from "./i18n.ts";

export type User = {
  id: number;
  username: string;
  has_recovery_code: boolean;
  guest: boolean; // skipped login
  name: string;
  plan: "free" | "pro";
  created_at: string;
  onboarded: boolean;
  timezone: string;
  new_per_day: number;
  scheduler: "sm2" | "fsrs";
  desired_retention: number;
};
export type Settings = Pick<User, "name" | "onboarded" | "timezone" | "new_per_day" | "scheduler" | "desired_retention">;
export type Deck = {
  id: number;
  name: string;
  description: string;
  language: string;
  library_slug: string;
  card_count: number;
  due_count: number;
  new_count: number;
  created_at: string;
};
export type CheckMode = "" | "run" | "match";
export type CardFields = { front: string; back: string; tag: string; answers: string; check_mode: CheckMode; level: number; objective: string };
export type Card = CardFields & {
  id: number;
  deck_id: number;
  created_at: string;
  suspended: boolean;
  state: "new" | "learning" | "review" | "relearning";
  due: string | null;
  interval_days: number;
  lapses: number;
  original?: { front: string; back: string }; // what is stored, when a translation is shown
};
export type Grade = 1 | 2 | 3 | 4;
export type QueueCard = Card & { deck_name: string; language: string; previews: Record<Grade, number> };
export type Counts = { learning: number; due: number; new: number; held_back: number };
export type LibraryDeck = {
  slug: string;
  name: string;
  description: string;
  group: string;
  card_count: number;
  typed_count: number;
  levels: string[];
  level_counts: number[];
  installed_deck_id: number | null;
  locked: boolean;
};
export type ImportResult = { added: number; updated: number; unchanged: number; kept_yours: number; problems: string[] };
export type Stats = {
  due_now: number;
  held_back: number;
  reviewed_today: number;
  streak_days: number;
  total_reviews: number;
  // The rest is Pro.
  minutes_today?: number;
  retention_30d?: number | null;
  stages?: Record<"new" | "learning" | "young" | "mature", number>;
  history?: { date: string; reviews: number }[];
  forecast?: { date: string; due: number }[];
  hardest?: { id: number; deck_id: number; front: string; deck: string; lapses: number }[];
  decks?: { id: number; name: string; cards: number; seen: number; mature: number }[];
};
export type Level = { level: number; name: string; cards: number; learned: number; cleared: boolean };
export type ExamSummary = {
  slug: string;
  name: string;
  questions: number;
  minutes: number;
  pass_percent: number;
  self_marked: boolean;
  attempts: number;
  best_percent: number | null;
  passed: boolean;
  cards: number;
  learned: number;
};
export type ExamQuestion = {
  id: string;
  kind: "choice" | "typed" | "self";
  level: number;
  objective: string;
  prompt: string;
  options: { id: string; text: string }[];
  answers: string;
  check_mode: CheckMode;
  back: string;
};
export type ExamPaper = ExamSummary & { paper: ExamQuestion[] };
export type ExamResult = {
  right: number;
  total: number;
  percent: number;
  passed: boolean;
  by_level: Record<string, [number, number]>;
  marks: { id: string; level: number; objective: string; prompt: string; right: boolean; chosen: string; correct: string; why: string }[];
};
export type ApiKey = { id: number; name: string; prefix: string; created_at: string; last_used_at: string | null };
export type Format = "csv" | "tsv" | "md";

const TOKEN_KEY = "coracle.token";

// A guest's login is kept in sessionStorage, so it ends when the tab closes.
// localStorage can throw (private browsing, blocked storage), so every use is guarded:
// at worst you are asked to log in again.
export function getToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY) ?? localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null, guest = false): void {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_KEY);
    if (token) (guest ? sessionStorage : localStorage).setItem(TOKEN_KEY, token);
  } catch {
    /* storage unavailable: the session lasts until the tab closes */
  }
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && typeof init.body === "string") headers.set("Content-Type", "application/json");

  const res = await fetch(`/api${path}`, { ...init, headers });
  if (res.status === 204) return undefined as T;
  if (res.status === 401 && token) {
    // The login has expired, or the password was changed on another device.
    setToken(null);
    window.dispatchEvent(new Event("coracle:logged-out"));
  }
  if (res.ok && !res.headers.get("Content-Type")?.includes("json")) return (await res.text()) as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    // FastAPI puts the reason in "detail": a string, or a list of validation errors.
    const detail = body.detail;
    const message = typeof detail === "string" ? detail : Array.isArray(detail) ? detail[0]?.msg : res.statusText;
    throw new ApiError(res.status, t(message ?? "Request failed"));
  }
  return body as T;
}

const send = <T>(method: string, path: string, body?: unknown) =>
  request<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });

function query(params: Record<string, string | number | boolean | undefined>): string {
  const used = Object.entries(params).filter(([, v]) => v !== undefined && v !== "");
  return used.length ? `?${new URLSearchParams(used.map(([k, v]) => [k, String(v)]))}` : "";
}

// ---------- translation ----------

function shown<C extends Card>(card: C): C {
  const { front, back } = card;
  return { ...card, front: cardText(front), back: cardText(back), original: { front, back } };
}

/** The changes to send. Text you left alone stays as it is stored, and doesn't become a translation. */
function changed(card: Pick<Card, "id" | "deck_id"> & Partial<Card>, changes: Partial<CardFields & { suspended: boolean }>) {
  const { original } = card;
  if (!original) return changes;
  return {
    ...changes,
    ...(changes.front === card.front && { front: original.front }),
    ...(changes.back === card.back && { back: original.back }),
  };
}

const shownDeck = (deck: Deck): Deck => (deck.library_slug ? { ...deck, name: t(deck.name), description: t(deck.description) } : deck);
const shownExam = <E extends ExamSummary>(exam: E): E => ({ ...exam, name: t(exam.name) });

export type Scope = { deck_id?: number; tag?: string; level?: number };

export const api = {
  register: (username: string, password: string, code: string) =>
    send<User & { recovery_code: string }>("POST", "/auth/register", { username, password, code }),
  /** Skip login: a temporary account for this tab. */
  skipLogin: async () => {
    setToken((await send<{ access_token: string }>("POST", "/auth/guest")).access_token, true);
  },
  /** Turns a guest into an account, with everything they have done. */
  keep: (username: string, password: string, code: string) => send<User & { recovery_code: string }>("POST", "/auth/keep", { username, password, code }),
  leave: () => send<void>("DELETE", "/auth/guest"),
  /** A new password for the recovery code. Logs you in, and gives you the next code. */
  recover: async (username: string, recovery_code: string, new_password: string) => {
    const r = await send<{ access_token: string; recovery_code: string }>("POST", "/auth/recover", { username, recovery_code, new_password });
    setToken(r.access_token);
    return r.recovery_code;
  },

  // The login endpoint takes a form, not JSON (OAuth2's password flow).
  login: async (username: string, password: string) => {
    const form = new URLSearchParams({ username, password });
    const { access_token } = await request<{ access_token: string }>("/auth/login", { method: "POST", body: form });
    setToken(access_token);
  },
  me: () => request<User>("/auth/me"),
  version: () => request<{ version: string; edition: string; signups: "open" | "code" | "closed" }>("/version"),

  decks: async () => (await request<Deck[]>("/decks")).map(shownDeck),
  deck: async (id: number) => shownDeck(await request<Deck>(`/decks/${id}`)),
  createDeck: (name: string, description = "") => send<Deck>("POST", "/decks", { name, description }),
  updateDeck: (id: number, changes: Partial<Pick<Deck, "name" | "description" | "language">>) =>
    send<Deck>("PATCH", `/decks/${id}`, changes),
  deleteDeck: (id: number) => send<void>("DELETE", `/decks/${id}`),
  importCards: (id: number, format: Format, text: string) =>
    send<ImportResult>("POST", `/decks/${id}/import`, { format, text }),
  exportCards: (id: number, format: Format) => request<string>(`/decks/${id}/export?format=${format}`),

  levels: (deckId: number) => request<Level[]>(`/decks/${deckId}/levels`),
  cards: async (deckId: number) => (await request<Card[]>(`/decks/${deckId}/cards`)).map(shown),
  createCard: (deckId: number, card: CardFields) => send<Card>("POST", `/decks/${deckId}/cards`, card),
  updateCard: async (card: Pick<Card, "id" | "deck_id"> & Partial<Card>, changes: Partial<CardFields & { suspended: boolean }>) =>
    shown(await send<Card>("PATCH", `/decks/${card.deck_id}/cards/${card.id}`, changed(card, changes))),
  deleteCard: (card: Pick<Card, "id" | "deck_id">) => send<void>("DELETE", `/decks/${card.deck_id}/cards/${card.id}`),

  queue: async (scope: Scope = {}, limit = 10) => {
    const queue = await request<{ cards: QueueCard[]; counts: Counts }>(`/review/queue${query({ ...scope, limit })}`);
    return { ...queue, cards: queue.cards.map((c) => ({ ...shown(c), deck_name: t(c.deck_name) })) };
  },
  practice: async (scope: Scope & { typed?: boolean; limit?: number }) =>
    (await request<QueueCard[]>(`/review/practice${query(scope)}`)).map((c) => ({ ...shown(c), deck_name: t(c.deck_name) })),
  grade: (cardId: number, grade: Grade, duration_ms: number) =>
    send<{ card: Card; counts: Counts }>("POST", `/review/cards/${cardId}`, { grade, duration_ms }),
  undo: () => send<Card>("POST", "/review/undo"),
  stats: async (): Promise<Stats> => {
    const stats = await request<Stats>("/review/stats");
    return {
      ...stats,
      decks: stats.decks?.map((d) => ({ ...d, name: t(d.name) })),
      hardest: stats.hardest?.map((c) => ({ ...c, front: cardText(c.front), deck: t(c.deck) })),
    };
  },

  library: async () =>
    (await request<LibraryDeck[]>("/library")).map((d) => ({ ...d, name: t(d.name), description: t(d.description), group: t(d.group), levels: d.levels.map((l) => t(l)) })),
  install: (slug: string, key?: string) => send<ImportResult & { deck_id: number }>("POST", `/library/${slug}`, key === undefined ? undefined : { key }),

  exams: async () => (await request<ExamSummary[]>("/exams")).map(shownExam),
  exam: async (slug: string): Promise<ExamPaper> => {
    const exam = shownExam(await request<ExamPaper>(`/exams/${slug}`));
    const paper = exam.paper.map((q) => ({
      ...q,
      prompt: examText(q.prompt),
      back: examText(q.back),
      options: q.options.map((o) => ({ ...o, text: examText(o.text) })),
    }));
    return { ...exam, paper };
  },
  submitExam: async (slug: string, answers: Record<string, string>, seconds: number): Promise<ExamResult> => {
    const result = await send<ExamResult>("POST", `/exams/${slug}`, { answers, seconds });
    const marks = result.marks.map((m) => ({ ...m, prompt: examText(m.prompt), chosen: examText(m.chosen), correct: examText(m.correct), why: examText(m.why) }));
    return { ...result, marks };
  },

  settings: (changes: Partial<Settings>) => send<User>("PATCH", "/account/settings", changes),
  changeUsername: (username: string, password: string) => send<User>("POST", "/account/username", { username, password }),
  newRecoveryCode: async (password: string) => (await send<{ recovery_code: string }>("POST", "/account/recovery", { password })).recovery_code,
  changePassword: async (current_password: string, new_password: string) => {
    const { access_token } = await send<{ access_token: string }>("POST", "/account/password", {
      current_password,
      new_password,
    });
    setToken(access_token);
  },
  exportAccount: () => request<unknown>("/account/export"),
  deleteAccount: (password: string) => send<void>("POST", "/account/delete", { password }),
  keys: () => request<ApiKey[]>("/account/keys"),
  createKey: (name: string) => send<ApiKey & { key: string }>("POST", "/account/keys", { name }),
  revokeKey: (id: number) => send<void>("DELETE", `/account/keys/${id}`),
};
