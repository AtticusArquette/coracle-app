// Every badge there is. The ones you haven't earned are faded, and each leads to its exam.
import { useEffect, useState } from "react";
import { api, type ExamSummary, type LibraryDeck } from "./api";
import { Badge, CaptainBadge, Reef, SEAL } from "./Sprites";

export function BadgesPage() {
  const [exams, setExams] = useState<ExamSummary[] | null>(null);
  const [booty, setBooty] = useState<LibraryDeck>();
  const [error, setError] = useState("");
  useEffect(() => {
    api.exams().then(setExams, (e: Error) => setError(e.message));
    api.library().then((all) => setBooty(all.find((d) => d.slug === "infra-ascent")), () => {}); // only for the captain
  }, []);
  if (!exams) return <p className="muted">{error || "Loading…"}</p>;

  const earned = exams.filter((e) => e.passed).length;
  const all = earned === exams.length;
  return (
    <>
      <h1>Badges</h1>
      <p className="muted">
        {all
          ? "The whole crew is aboard. Every deck mastered."
          : "Pass a deck's master exam to bring its badge to life. The bar shows how much of the deck you've learned. Press a faded one to take the exam."}
      </p>
      <ul className="badge-wall">
        <li className="grand">
          <a href="#/exams" className={all ? "earned" : "locked"} aria-label={`${SEAL.name}: ${all ? "earned" : `${earned} of ${exams.length} decks mastered`}. Go to the exams`}>
            <Badge {...SEAL} size={210} plain still={!all} />
            <span className="thin-bar" role="progressbar" aria-label="Decks mastered" aria-valuenow={earned} aria-valuemin={0} aria-valuemax={exams.length}>
              <i style={{ width: `${Math.round((earned / exams.length) * 100)}%` }} />
            </span>
            <span className="badge-name" aria-hidden="true">
              {SEAL.name}
              <small>{all ? "Every deck mastered" : "Master every deck to earn it"}</small>
            </span>
          </a>
        </li>
        {exams.map((e) => (
          <li key={e.slug}>
            <a href={`#/exam/${e.slug}`} className={e.passed ? "earned" : "locked"} aria-label={`${e.name}: ${e.passed ? "earned" : "not earned yet"}. Go to its master exam`}>
              <Badge slug={e.slug} name={e.name} size={132} plain still={!e.passed} />
              <span className="thin-bar" role="progressbar" aria-label={`${e.name}: cards learned`} aria-valuenow={e.learned} aria-valuemin={0} aria-valuemax={e.cards}>
                <i style={{ width: `${e.passed ? 100 : Math.round((e.learned / e.cards) * 100)}%` }} />
              </span>
              <span className="badge-name" aria-hidden="true">
                {e.name}
                <small>
                  {e.passed ? `Earned, best ${e.best_percent}%` : `${e.learned} of ${e.cards} cards learned`}
                  {!e.passed && e.best_percent !== null && `, best exam ${e.best_percent}%`}
                </small>
              </span>
            </a>
          </li>
        ))}
      </ul>
      {booty && (
        <section className="brig">
          <CaptainBadge size={170} locked={!booty.installed_deck_id} />
          <div>
            <h2>Atticus Arquette</h2>
            <p>
              {booty.installed_deck_id ? (
                "The captain is free, and he remembers who had the key."
              ) : (
                <>
                  The captain is locked in the brig. The key to the <a href="#/library">Hidden Booty</a> opens his door too.
                </>
              )}
            </p>
          </div>
        </section>
      )}
      <Reef />
    </>
  );
}
