// The harbour: how today is going, and your decks.
import { type FormEvent, useCallback, useEffect, useState } from "react";
import { api, type Deck, type Stats, type User } from "./api";
import { Boat, Button, ChargeBar, Gauge, LimitNote, Panel } from "./hud";
import { Badge, type Earned, Reef, Sprite } from "./Sprites";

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
      setError(err instanceof Error ? err.message : "Couldn't make the deck");
    }
  }

  if (!decks || !stats) return <p className="muted">{error || "Loading…"}</p>;
  const today = stats.reviewed_today + stats.due_now;
  const progress = today ? stats.reviewed_today / today : 0;
  const mature = stats.stages?.mature ?? 0;
  const { name: title, from, next } = rank(mature);
  const perDeck = new Map(stats.decks?.map((d) => [d.id, d]));

  return (
    <>
      <div className="bridge">
        <Gauge value={progress} label={`${stats.reviewed_today} of ${today} cards done today`} tone="cyan" segments={16}>
          <strong>{stats.due_now}</strong>
          <small>to do</small>
        </Gauge>
        <div className="bridge-mid">
          <p className="hello">
            {user.name || user.username.split("@")[0]}
            {badges.map((b) => (
              <Badge key={b.slug} {...b} size={38} />
            ))}
          </p>
          <h1>{stats.due_now ? "Ready to cast off" : decks.length ? "All clear for today" : "Your boat is empty"}</h1>
          <p>
            {stats.due_now
              ? `${stats.due_now} ${stats.due_now === 1 ? "card is" : "cards are"} waiting. ${stats.reviewed_today ? `${stats.reviewed_today} done so far.` : ""}`
              : decks.length
                ? "Everything due has been studied. Come back tomorrow, or practise typing."
                : "Load some decks from the library to get going."}
          </p>
          {stats.due_now === 0 && stats.held_back > 0 && <LimitNote waiting={stats.held_back} />}
          <div className="row">
            {stats.due_now > 0 ? (
              <Button className="primary big" onClick={() => go("/study")}>
                Start studying
              </Button>
            ) : decks.length ? (
              <Button className="primary big" onClick={() => go("/terminal")}>
                Practise typing
              </Button>
            ) : (
              <Button className="primary big" onClick={() => go("/library")}>
                Open the library
              </Button>
            )}
          </div>
        </div>
        <Boat mood={stats.due_now ? "idle" : "happy"} charge={progress} beat={0} />
        <Gauge value={Math.min(1, stats.streak_days / 7)} label={`${stats.streak_days} day streak`} tone="amber" segments={7}>
          <strong>{stats.streak_days}</strong>
          <small>{stats.streak_days === 1 ? "day" : "days"} in a row</small>
        </Gauge>
      </div>

      {stats.stages && decks.length > 0 && (
        <div className="rank">
          <strong>{title}</strong>
          <ChargeBar value={mature - from} max={(next?.[0] ?? mature) - from || 1} label="Progress to the next rank" cells={24} />
          <span className="muted">
            {next ? `${next[0] - mature} more cards in long-term memory to ${next[1]}` : `${mature} cards in long-term memory`}
          </span>
        </div>
      )}

      <h2>Decks</h2>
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
                <ChargeBar value={learned?.seen ?? 0} max={d.card_count} label={`${learned?.seen ?? 0} of ${d.card_count} cards started`} cells={12} />
                <div className="deck-foot">
                  <span>
                    <b className={d.due_count ? "due" : ""}>{d.due_count}</b> due <b className={d.new_count ? "new" : ""}>{d.new_count}</b> new
                  </span>
                  <Button disabled={d.due_count + d.new_count === 0} onClick={() => go(`/study?deck=${d.id}`)}>
                    Study
                  </Button>
                </div>
              </Panel>
            </li>
          );
        })}
      </ul>
      <form className="row add" onSubmit={add}>
        <input aria-label="New deck name" placeholder="Name a new deck" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
        <Button type="submit">Make deck</Button>
        <Button className="quiet" onClick={() => go("/library")}>
          Browse the library
        </Button>
      </form>
      {error && <p className="error">{error}</p>}
      <Reef />
    </>
  );
}
