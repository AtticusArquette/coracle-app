// One deck: its cards, and everything you can do to them.
import { useCallback, useEffect, useMemo, useState } from "react";
import { api, type Card, type CardFields, type Deck, type ExamSummary, type Format, type ImportResult, type Level } from "./api";
import { CardEditor } from "./CardEditor";
import { download } from "./download";
import { Button, ChargeBar, Panel, wait } from "./hud";
import { toneOf } from "./levels.ts";
import { Markdown } from "./Markdown";
import { Sprite } from "./Sprites";
import { t } from "./i18n.ts";

const SHOW = 40;

export function describe(r: ImportResult): string {
  const parts = [
    r.added && t("{n} added", { n: r.added }),
    r.updated && t("{n} updated", { n: r.updated }),
    r.kept_yours && t("{n} left as you edited them", { n: r.kept_yours }),
    r.unchanged && t("{n} already up to date", { n: r.unchanged }),
  ].filter(Boolean);
  return parts.length ? `${parts.join(t(", "))}${t(".")}` : t("No cards found in that file.");
}

function status(card: Card): string {
  if (card.suspended) return t("set aside");
  if (card.state === "new") return t("new");
  if (!card.due) return t(card.state);
  const minutes = (new Date(card.due).getTime() - Date.now()) / 60_000;
  return minutes <= 0 ? t("due now") : t("due in {time}", { time: wait(minutes) });
}

export function DeckPage({ id, go }: { id: number; go: (to: string) => void }) {
  const [deck, setDeck] = useState<Deck | null>(null);
  const [cards, setCards] = useState<Card[]>([]);
  const [levels, setLevels] = useState<Level[]>([]);
  const [exam, setExam] = useState<ExamSummary>();
  const [level, setLevel] = useState(0);
  const [tag, setTag] = useState("");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(SHOW);
  const [editing, setEditing] = useState<Card | "new" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [d, c] = await Promise.all([api.deck(id), api.cards(id)]);
    setDeck(d);
    setCards(c);
    setLevels(await api.levels(id));
    if (d.library_slug) setExam((await api.exams()).find((e) => e.slug === d.library_slug));
  }, [id]);
  useEffect(() => {
    load().catch((e: Error) => setError(e.message));
  }, [load]);

  const tags = useMemo(() => [...new Set(cards.map((c) => c.tag).filter(Boolean))], [cards]);
  const found = useMemo(() => {
    const words = search.toLowerCase();
    return cards.filter((c) => (!level || c.level === level) && (!tag || c.tag === tag) && (!words || `${c.front} ${c.back} ${c.answers}`.toLowerCase().includes(words)));
  }, [cards, tag, level, search]);

  /** Runs an action, then shows what happened and reloads. */
  async function act(action: () => Promise<string | void>) {
    setError("");
    setMessage("");
    try {
      setMessage((await action()) ?? "");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("That didn't work"));
    }
  }

  async function save(fields: CardFields) {
    if (editing && editing !== "new") {
      await api.updateCard(editing, fields);
      setEditing(null);
    } else {
      await api.createCard(id, fields);
    }
    await load();
  }

  const importFile = (file: File) =>
    act(async () => {
      const extension = file.name.split(".").pop()?.toLowerCase();
      const format: Format = extension === "md" ? "md" : extension === "csv" ? "csv" : "tsv";
      const result = await api.importCards(id, format, await file.text());
      return `${describe(result)} ${result.problems.slice(0, 3).join(" ")}`;
    });

  if (!deck) return <p className="muted">{error || t("Loading…")}</p>;
  const query = `deck=${id}${tag ? `&tag=${encodeURIComponent(tag)}` : ""}${level ? `&level=${level}` : ""}`;

  return (
    <>
      <div className="page-head">
        <Sprite slug={deck.library_slug} size={120} />
        <div className="grow">
          <h1>{deck.name}</h1>
          <p className="muted">{deck.description || t("{n} cards", { n: deck.card_count })}</p>
        </div>
        <div className="row">
          <Button className="primary" onClick={() => go(`/study?${query}`)}>
            {t("Study")}
          </Button>
          <Button onClick={() => go(`/study?${query}&practice=all`)} title={t("Doesn't affect your schedule")}>
            {t("Practise")}
          </Button>
          <Button onClick={() => setEditing("new")}>{t("Add cards")}</Button>
        </div>
      </div>

      {levels.length > 0 && (
        <ol className="ladder compact">
          {levels.map((l) => (
            <li key={l.level}>
              <Panel tone={toneOf(l.level)}>
                <strong>{t("Level {n}", { n: l.level })}</strong>
                <span>{t(l.name)}</span>
                <ChargeBar value={l.learned} max={l.cards} label={t("{n} of {all} cards learned", { n: l.learned, all: l.cards })} cells={12} />
                <div className="deck-foot">
                  <span className="muted">
                    {l.cleared ? <b className="ok">{t("✔ cleared")}</b> : t("{n} of {all} learned", { n: l.learned, all: l.cards })}
                  </span>
                  <Button aria-label={`${t("Study")}: ${t("Level {n}", { n: l.level })}`} onClick={() => go(`/study?deck=${id}&level=${l.level}`)}>
                    {t("Study")}
                  </Button>
                </div>
              </Panel>
            </li>
          ))}
          {exam && (
            <li>
              <Panel tone="amber">
                <strong>{t("Master exam")}</strong>
                <span>
                  {t("{questions} questions, {minutes} minutes", { questions: exam.questions, minutes: exam.minutes })}
                </span>
                <p className="muted">
                  {exam.passed ? t("Mastered. The badge is yours.") : levels.every((l) => l.cleared) ? t("You're ready for this.") : t("Best once all three levels are cleared.")}
                </p>
                <div className="deck-foot">
                  <span className="muted">{exam.best_percent !== null && t("Best {percent}%", { percent: exam.best_percent })}</span>
                  <Button onClick={() => go(`/exam/${exam.slug}`)}>{exam.passed ? t("Take it again") : t("Take it")}</Button>
                </div>
              </Panel>
            </li>
          )}
        </ol>
      )}
      {deck.library_slug && cards.length > 0 && levels.length === 0 && (
        <p className="ok">{t("This deck now has levels. Press Update next to it in the Library; your progress stays.")}</p>
      )}

      <div className="row filters">
        <input aria-label={t("Search cards")} type="search" placeholder={t("Search cards")} value={search} onChange={(e) => setSearch(e.target.value)} />
        {tags.length > 0 && (
          <select aria-label={t("Topic")} value={tag} onChange={(e) => setTag(e.target.value)}>
            <option value="">{t("All topics")}</option>
            {tags.map((name) => (
              <option key={name} value={name}>
                {t(name)}
              </option>
            ))}
          </select>
        )}
        {levels.length > 0 && (
          <select aria-label={t("Level")} value={level} onChange={(e) => setLevel(Number(e.target.value))}>
            <option value={0}>{t("All levels")}</option>
            {levels.map((l) => (
              <option key={l.level} value={l.level}>
                {t("Level {n}", { n: l.level })}
              </option>
            ))}
          </select>
        )}
        <span className="muted">
          {t("{n} of {all}", { n: found.length, all: cards.length })}
        </span>
      </div>
      {message && <p className="ok">{message}</p>}
      {error && <p className="error">{error}</p>}

      <ul className="cards">
        {found.slice(0, limit).map((c) => (
          <li key={c.id} className={c.suspended ? "aside" : ""}>
            <details>
              <summary>
                <Markdown text={c.front} />
                <span className="status">
                  {c.level > 0 && <span className={`chip lvl ${toneOf(c.level)}`}>{c.level}</span>} {c.check_mode && <span className="chip">{t("typed")}</span>} {status(c)}
                </span>
              </summary>
              <div className="answer">
                {c.answers && <pre className="accepted">{c.answers}</pre>}
                <Markdown text={c.back} />
                {c.objective && <p className="muted objective">{t(c.objective)}</p>}
                <div className="row">
                  <Button onClick={() => setEditing(c)}>{t("Edit")}</Button>
                  <Button className="quiet" onClick={() => act(async () => void (await api.updateCard(c, { suspended: !c.suspended })))}>
                    {c.suspended ? t("Bring back") : t("Set aside")}
                  </Button>
                  <Button
                    className="quiet danger"
                    onClick={() => window.confirm(t("Delete this card?")) && act(() => api.deleteCard(c))}
                  >
                    {t("Delete")}
                  </Button>
                </div>
              </div>
            </details>
          </li>
        ))}
      </ul>
      {found.length > limit && <Button onClick={() => setLimit(limit + SHOW)}>{t("Show more")}</Button>}
      {cards.length === 0 && <p className="muted">{t("No cards yet. Add some, or import a file below.")}</p>}

      <Panel className="tools">
        <h2>{t("Deck settings")}</h2>
        <div className="row">
          <Button
            onClick={() => {
              const name = window.prompt(t("Deck name"), deck.name)?.trim();
              if (name && name !== deck.name) void act(async () => void (await api.updateDeck(id, { name })));
            }}
          >
            {t("Rename")}
          </Button>
          <label className="btn">
            {t("Import a file")}
            <input
              type="file"
              accept=".md,.csv,.tsv,.txt"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void importFile(file);
              }}
            />
          </label>
          {(["md", "csv", "tsv"] as const).map((f) => (
            <Button key={f} onClick={() => act(async () => download(`${deck.name}.${f === "tsv" ? "txt" : f}`, await api.exportCards(id, f)))}>
              {{ md: t("Export Markdown"), csv: t("Export CSV"), tsv: t("Export for Anki") }[f]}
            </Button>
          ))}
          <Button
            className="danger"
            onClick={() =>
              window.confirm(t('Delete "{deck}" and its {n} cards?', { deck: deck.name, n: deck.card_count })) &&
              api.deleteDeck(id).then(
                () => go("/"),
                (e: Error) => setError(e.message),
              )
            }
          >
            {t("Delete deck")}
          </Button>
        </div>
        <label className="inline">
          {t("Read answers aloud in")}
          <select value={deck.language} onChange={(e) => act(async () => void (await api.updateDeck(id, { language: e.target.value })))}>
            <option value="">{t("(off)")}</option>
            <option value="zh-CN">{t("Mandarin")}</option>
            <option value="en-GB">{t("English")}</option>
            <option value="fr-FR">{t("French")}</option>
            <option value="de-DE">{t("German")}</option>
            <option value="es-ES">{t("Spanish")}</option>
            <option value="ja-JP">{t("Japanese")}</option>
          </select>
        </label>
        <p className="muted">
          {t("Importing the same file again updates its cards and keeps your progress. Cards you've edited here stay as you wrote them.")}
        </p>
      </Panel>
      {editing && <CardEditor card={editing === "new" ? undefined : editing} tags={tags} onSave={save} onClose={() => setEditing(null)} />}
    </>
  );
}
