// The harbour: how today is going, and your decks.
import { type FormEvent, useCallback, useEffect, useState } from "react";
import { api, type Deck, type Stats, type User } from "./api";
import { Boat, Button, ChargeBar, Gauge, LimitNote, nameOf, Panel } from "./hud";
import { Badge, type Earned, Reef, Sprite } from "./Sprites";
import { t } from "./i18n.ts";

const RANKS: [number, string][] = [
  [0, "Deckhand"],
  [15, "Able sailor"],
  [60, "Bosun"],
  [150, "First mate"],
  [300, "Skipper"],
  [450, "Harbour master"],
];

/** Your rank comes from cards in long-term memory (due 21+ days out), so it can't be rushed. */
function rank(mature: number) {
  const at = RANKS.findLastIndex(([needed]) => mature >= needed);
  const [from, name] = RANKS[at]!;
  return { name, from, next: RANKS[at + 1] };
}

export function Home({ go, user, badges }: { go: (to: string) => void; user: User; badges: Earned[] }) {
  const [decks, setDecks] = useState<Deck[] | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [d, s] = await Promise.all([api.decks(), api.stats()]);
    setDecks(d);
    setStats(s);
  }, []);
  useEffect(() => {
    load().catch((e: Error) => setError(e.message));
  }, [load]);

  async function add(e: FormEvent) {
    e.preventDefault();
    try {
      go(`/deck/${(await api.createDeck(name)).id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Couldn't make the deck"));
    }
  }

  if (!decks || !stats) return <p className="muted">{error || t("Loading…")}</p>;
  const today = stats.reviewed_today + stats.due_now;
  const progress = today ? stats.reviewed_today / today : 0;
  const mature = stats.stages?.mature ?? 0;
  const { name: title, from, next } = rank(mature);
  const perDeck = new Map(stats.decks?.map((d) => [d.id, d]));

  return (
    <>
      <div className="bridge">
        <Gauge value={progress} label={t("{n} of {all} cards done today", { n: stats.reviewed_today, all: today })} tone="cyan" segments={16}>
          <strong>{stats.due_now}</strong>
          <small>{t("to do")}</small>
        </Gauge>
        <div className="bridge-mid">
          <p className="hello">
            {nameOf(user)}
            {badges.map((b) => (
              <Badge key={b.slug} {...b} size={38} />
            ))}
          </p>
          <h1>{stats.due_now ? t("Ready to cast off") : decks.length ? t("All clear for today") : t("Your boat is empty")}</h1>
          <p>
            {stats.due_now
              ? `${t(stats.due_now === 1 ? "1 card is waiting." : "{n} cards are waiting.", { n: stats.due_now })} ${stats.reviewed_today ? t("{n} done so far.", { n: stats.reviewed_today }) : ""}`
              : decks.length
                ? t("Everything due has been studied. Come back tomorrow, or practise typing.")
                : t("Load some decks from the library to get going.")}
          </p>
          {stats.due_now === 0 && stats.held_back > 0 && <LimitNote waiting={stats.held_back} />}
          <div className="row">
            {stats.due_now > 0 ? (
              <Button className="primary big" onClick={() => go("/study")}>
                {t("Start studying")}
              </Button>
            ) : decks.length ? (
              <Button className="primary big" onClick={() => go("/terminal")}>
                {t("Practise typing")}
              </Button>
            ) : (
              <Button className="primary big" onClick={() => go("/library")}>
                {t("Open the library")}
              </Button>
            )}
          </div>
        </div>
        <Boat mood={stats.due_now ? "idle" : "happy"} charge={progress} beat={0} />
        <Gauge value={Math.min(1, stats.streak_days / 7)} label={t("{n} day streak", { n: stats.streak_days })} tone="amber" segments={7}>
          <strong>{stats.streak_days}</strong>
          <small>{t(stats.streak_days === 1 ? "day in a row" : "days in a row")}</small>
        </Gauge>
      </div>

      {stats.stages && decks.length > 0 && (
        <div className="rank">
          <strong>{t(title)}</strong>
          <ChargeBar value={mature - from} max={(next?.[0] ?? mature) - from || 1} label={t("Progress to the next rank")} cells={24} />
          <span className="muted">
            {next ? t("{n} more cards in long-term memory to {rank}", { n: next[0] - mature, rank: t(next[1]) }) : t("{n} cards in long-term memory", { n: mature })}
          </span>
        </div>
      )}

      <h2>{t("Decks")}</h2>
      <ul className="decks compact">
        {decks.map((d) => {
          const learned = perDeck.get(d.id);
          return (
            <li key={d.id}>
              <Panel>
                {d.library_slug && <Sprite slug={d.library_slug} size={76} />}
                <button className="deck-name" onClick={() => go(`/deck/${d.id}`)}>
                  {d.name}
                </button>
                <ChargeBar value={learned?.seen ?? 0} max={d.card_count} label={t("{n} of {all} cards started", { n: learned?.seen ?? 0, all: d.card_count })} cells={12} />
                <div className="deck-foot">
                  <span>
                    <b className={d.due_count ? "due" : ""}>{d.due_count}</b> {t("due")} <b className={d.new_count ? "new" : ""}>{d.new_count}</b> {t("new")}
                  </span>
                  <Button disabled={d.due_count + d.new_count === 0} onClick={() => go(`/study?deck=${d.id}`)}>
                    {t("Study")}
                  </Button>
                </div>
              </Panel>
            </li>
          );
        })}
      </ul>
      <form className="row add" onSubmit={add}>
        <input aria-label={t("New deck name")} placeholder={t("Name a new deck")} required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
        <Button type="submit">{t("Make deck")}</Button>
        <Button className="quiet" onClick={() => go("/library")}>
          {t("Browse the library")}
        </Button>
      </form>
      {error && <p className="error">{error}</p>}
      <Reef />
    </>
  );
}
