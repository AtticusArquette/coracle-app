// Ready-made decks to add, or bring up to date.
import { type FormEvent, useCallback, useEffect, useState } from "react";
import { api, type LibraryDeck } from "./api";
import { describe } from "./DeckPage";
import { Button, Panel } from "./hud";
import { toneOf } from "./levels.ts";
import { Reef, Sprite } from "./Sprites";

export function Library({ go }: { go: (to: string) => void }) {
  const [decks, setDecks] = useState<LibraryDeck[] | null>(null);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [opened, setOpened] = useState(false); // the right key: the padlock is falling off
  const [full, setFull] = useState(false); // phones only: descriptions and level names, one deck to a row

  const load = useCallback(() => api.library().then(setDecks), []);
  useEffect(() => {
    load().catch((e: Error) => setError(e.message));
  }, [load]);

  async function install(wanted: LibraryDeck[]) {
    setError("");
    try {
      for (const deck of wanted) {
        setBusy(deck.slug);
        setMessage(`${deck.name}: ${describe(await api.install(deck.slug))}`);
      }
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't add the deck");
    } finally {
      setBusy("");
    }
  }

  /** The Hidden Booty: the right key opens it for good. */
  async function unlock(e: FormEvent<HTMLFormElement>, deck: LibraryDeck) {
    e.preventDefault();
    const key = String(new FormData(e.currentTarget).get("key")).trim();
    setError("");
    setMessage("");
    setBusy(deck.slug);
    try {
      await api.install(deck.slug, key);
      setOpened(true);
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) await new Promise((done) => setTimeout(done, 1900));
      await load();
      setOpened(false);
      setMessage("X marks the spot. The booty is yours.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't try the key");
    } finally {
      setBusy("");
    }
  }

  if (!decks) return <p className="muted">{error || "Loading…"}</p>;
  const missing = decks.filter((d) => !d.installed_deck_id && !d.locked);
  const groups = [...new Set(decks.map((d) => d.group))];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Library</h1>
          <p className="muted">Decks about running things for real, graded by the exams that cover them. Yours to edit once added.</p>
        </div>
        <div className="row">
          {missing.length > 1 && (
            <Button className="primary" disabled={busy !== ""} onClick={() => install(missing)}>
              Add all {missing.length}
            </Button>
          )}
          <Button className="phone-only" aria-pressed={full} onClick={() => setFull(!full)}>
            {full ? "Compact view" : "Show details"}
          </Button>
        </div>
      </div>
      {message && <p className="ok">{message}</p>}
      {error && <p className="error">{error}</p>}
      {groups.map((group) => (
        <section key={group}>
          <h2>{group}</h2>
          <ul className={`decks ${full ? "" : "compact"}`}>
            {decks
              .filter((d) => d.group === group)
              .map((d) => (
                <li key={d.slug}>
                  <Panel tone={d.installed_deck_id ? "lime" : d.locked ? "amber" : ""}>
                    {d.locked ? <Sprite slug="treasure-map" size={150} className={`map ${opened ? "opened" : ""}`} /> : <Sprite slug={d.slug} size={104} />}
                    <h3>{d.name}</h3>
                    <p>{d.description}</p>
                    <ul className="level-list">
                      {d.levels.map((name, i) => (
                        <li key={name}>
                          <span className={`chip lvl ${toneOf(i + 1)}`}>{i + 1}</span> <span className="level-name">{name}</span> <small>{d.level_counts[i]}</small>
                        </li>
                      ))}
                    </ul>
                    <div className="deck-foot">
                      <span className="muted">
                        {d.card_count} cards{d.typed_count > 0 && `, ${d.typed_count} typed`}
                      </span>
                      {d.locked ? (
                        <form className="unlock" onSubmit={(e) => void unlock(e, d)}>
                          <input name="key" type="password" required maxLength={200} placeholder="Key" aria-label="Key for the Hidden Booty" autoComplete="off" />
                          <Button type="submit" disabled={busy !== ""}>
                            {busy === d.slug ? "Trying…" : "Unlock"}
                          </Button>
                        </form>
                      ) : d.installed_deck_id ? (
                        <span className="row">
                          <Button className="quiet" disabled={busy !== ""} onClick={() => install([d])}>
                            Update
                          </Button>
                          <Button onClick={() => go(`/deck/${d.installed_deck_id}`)}>Open</Button>
                        </span>
                      ) : (
                        <Button disabled={busy !== ""} onClick={() => install([d])}>
                          {busy === d.slug ? "Adding…" : "Add"}
                        </Button>
                      )}
                    </div>
                  </Panel>
                </li>
              ))}
          </ul>
        </section>
      ))}
      <Reef />
    </>
  );
}
