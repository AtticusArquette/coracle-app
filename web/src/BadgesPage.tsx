// Every badge there is. The ones you haven't earned are faded, and each leads to its exam.
import { useEffect, useState } from "react";
import { api, type ExamSummary, type LibraryDeck } from "./api";
import { Badge, CaptainBadge, Reef, SEAL } from "./Sprites";
import { t } from "./i18n.ts";
import { Rich } from "./Rich";

export function BadgesPage() {
  const [exams, setExams] = useState<ExamSummary[] | null>(null);
  const [booty, setBooty] = useState<LibraryDeck>();
  const [error, setError] = useState("");
  useEffect(() => {
    api.exams().then(setExams, (e: Error) => setError(e.message));
    api.library().then((all) => setBooty(all.find((d) => d.slug === "infra-ascent")), () => {}); // only for the captain
  }, []);
  if (!exams) return <p className="muted">{error || t("Loading…")}</p>;

  const earned = exams.filter((e) => e.passed).length;
  const all = earned === exams.length;
  return (
    <>
      <h1>{t("Badges")}</h1>
      <p className="muted">
        {all
          ? t("The whole crew is aboard. Every deck mastered.")
          : t("Pass a deck's master exam to bring its badge to life. The bar shows how much of the deck you've learned. Press a faded one to take the exam.")}
      </p>
      <ul className="badge-wall">
        <li className="grand">
          <a href="#/exams" className={all ? "earned" : "locked"} aria-label={`${t(SEAL.name)}. ${all ? t("Every deck mastered") : t("{n} of {all} decks mastered", { n: earned, all: exams.length })}`}>
            <Badge {...SEAL} size={210} plain still={!all} />
            <span className="thin-bar" role="progressbar" aria-label={t("Decks mastered")} aria-valuenow={earned} aria-valuemin={0} aria-valuemax={exams.length}>
              <i style={{ width: `${Math.round((earned / exams.length) * 100)}%` }} />
            </span>
            <span className="badge-name" aria-hidden="true">
              {t(SEAL.name)}
              <small>{all ? t("Every deck mastered") : t("Master every deck to earn it")}</small>
            </span>
          </a>
        </li>
        {exams.map((e) => (
          <li key={e.slug}>
            <a href={`#/exam/${e.slug}`} className={e.passed ? "earned" : "locked"} aria-label={`${e.name}: ${t("Master exam")}. ${e.passed ? t("Mastered") : t("Not earned yet")}`}>
              <Badge slug={e.slug} name={e.name} size={132} plain still={!e.passed} />
              <span className="thin-bar" role="progressbar" aria-label={t("{n} of {all} cards learned", { n: e.learned, all: e.cards })} aria-valuenow={e.learned} aria-valuemin={0} aria-valuemax={e.cards}>
                <i style={{ width: `${e.passed ? 100 : Math.round((e.learned / e.cards) * 100)}%` }} />
              </span>
              <span className="badge-name" aria-hidden="true">
                {e.name}
                <small>
                  {e.passed ? t("Earned, best {percent}%", { percent: e.best_percent! }) : t("{n} of {all} cards learned", { n: e.learned, all: e.cards })}
                  {!e.passed && e.best_percent !== null && t(", best exam {percent}%", { percent: e.best_percent })}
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
                t("The captain is free, and he remembers who had the key.")
              ) : (
                <Rich text="The captain is locked in the brig. The key to the <a>Hidden Booty</a> opens his door too." tags={{ a: (s) => <a href="#/library">{s}</a> }} />
              )}
            </p>
          </div>
        </section>
      )}
      <Reef />
    </>
  );
}
