// The first-run walkthrough: choose decks, choose a pace, learn the four grades, start.
// `pick` is the deck whose public page you came from: only that one is ticked.
import { useEffect, useState } from "react";
import { api, type LibraryDeck, type User } from "./api";
import { Boat, Button, ChargeBar, GradeOrbs, Panel } from "./hud";
import { t } from "./i18n.ts";
import { Rich } from "./Rich";

const EXAMPLE = { 1: 1, 2: 6, 3: 10, 4: 11520 };

export function Welcome({ guest, pick, onDone }: { guest: boolean; pick: string | null; onDone: (u: User, start: boolean) => void }) {
  const [step, setStep] = useState(0);
  const [library, setLibrary] = useState<LibraryDeck[]>([]);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [pace, setPace] = useState(20);
  const [adding, setAdding] = useState("");
  const [tried, setTried] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    api.library().then(
      (all) => {
        const l = all.filter((d) => !d.locked); // the treasure map is for the Library to show
        setLibrary(l);
        const slugs = l.map((d) => d.slug);
        setChosen(new Set(pick && slugs.includes(pick) ? [pick] : slugs));
      },
      (e: Error) => setError(e.message),
    );
  }, []); // once: changing your mind is what the ticks are for

  const cards = library.filter((d) => chosen.has(d.slug)).reduce((sum, d) => sum + d.card_count, 0);

  async function finish(start: boolean) {
    setError("");
    try {
      if (start) {
        for (const deck of library.filter((d) => chosen.has(d.slug))) {
          setAdding(deck.name);
          await api.install(deck.slug);
        }
      }
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      onDone(await api.settings({ onboarded: true, ...(start && { new_per_day: pace, timezone }) }), start && cards > 0);
    } catch (e) {
      setAdding("");
      setError(e instanceof Error ? e.message : t("Something went wrong. Try again."));
    }
  }

  return (
    <main className="shell welcome">
      <Boat mood={tried > 1 ? "happy" : tried === 1 ? "oops" : "idle"} charge={(step + 1) / 3} beat={tried} />
      <ChargeBar value={step + 1} max={3} label={t("Step {n} of {all}", { n: step + 1, all: 3 })} cells={3} />
      <Panel>
        {step === 0 && (
          <>
            <h1>{t("Load the boat")}</h1>
            <p>{t("Pick the decks you want aboard. You can add and remove them later.")}</p>
            <div className="picks">
              {library.map((d) => (
                <label key={d.slug} className="pick">
                  <input
                    type="checkbox"
                    checked={chosen.has(d.slug)}
                    onChange={(e) => {
                      const next = new Set(chosen);
                      if (e.target.checked) next.add(d.slug);
                      else next.delete(d.slug);
                      setChosen(next);
                    }}
                  />
                  <span>
                    <b>{d.name}</b>
                    <small>{t("{n} cards", { n: d.card_count })}</small>
                  </span>
                </label>
              ))}
            </div>
          </>
        )}
        {step === 1 && (
          <>
            <h1>{t("Set your pace")}</h1>
            <p>
              <Rich text="How many <b>new</b> cards a day? Old ones come back on top of these, just before you'd forget them." />
            </p>
            <div className="row center">
              {[5, 10, 20, 40].map((n) => (
                <Button key={n} className={`big ${pace === n ? "primary" : ""}`} aria-pressed={pace === n} onClick={() => setPace(n)}>
                  {n}
                </Button>
              ))}
            </div>
            {cards > 0 && (
              <p className="muted">
                {t("{n} cards at {pace} a day: you'll have met them all in about {days} days.", { n: cards, pace, days: Math.ceil(cards / pace) })}
              </p>
            )}
          </>
        )}
        {step === 2 && (
          <>
            <h1>{t("Grade yourself honestly")}</h1>
            <p>{t("Think of the answer first, then look. Your grade decides when the card returns. Have a go:")}</p>
            <GradeOrbs previews={EXAMPLE} disabled={false} onGrade={setTried} />
            <p className="tip" aria-live="polite">
              {
                [
                  t("The time under each one is when you'd see the card again."),
                  t("Forgetting is fine. It comes straight back, and that's when it sticks."),
                  t("You got it, but it was a struggle. Back soon."),
                  t("The normal choice. The gap grows each time you know it."),
                  t("Too easy: you won't see it for days."),
                ][tried]
              }
            </p>
            <p className="muted">{t("Some cards want you to type a command. Those run in a real Bash, so any command that works counts.")}</p>
          </>
        )}
        {error && <p className="error">{error}</p>}
        <div className="row">
          {step > 0 && (
            <Button disabled={adding !== ""} onClick={() => setStep(step - 1)}>
              {t("Back")}
            </Button>
          )}
          <Button
            className="primary"
            disabled={adding !== "" || (step === 0 && library.length === 0)}
            onClick={() => (step < 2 ? setStep(step + 1) : finish(true))}
          >
            {adding ? t("Loading {deck}…", { deck: adding }) : step < 2 ? t("Next") : t("Cast off")}
          </Button>
          {step === 0 && (
            <Button className="quiet" disabled={adding !== "" || (guest && library.length === 0)} onClick={() => finish(guest)}>
              {guest ? t("Skip, load every deck") : t("Skip, start empty")}
            </Button>
          )}
        </div>
      </Panel>
    </main>
  );
}
