// The exam guide: what exists for each topic, what it costs, and where to read more.
import { useEffect, useState } from "react";
import { api, type ExamSummary, type LibraryDeck } from "./api";
import { CHECKED, TOPICS } from "./exams";
import { Button, Panel } from "./hud";
import { Sprite } from "./Sprites";
import { t } from "./i18n.ts";

const External = ({ url, children }: { url: string; children: string }) => (
  <a href={url} target="_blank" rel="noreferrer">
    {children}
  </a>
);

export function Exams({ go }: { go: (to: string) => void }) {
  const [library, setLibrary] = useState<LibraryDeck[]>([]);
  const [masters, setMasters] = useState<ExamSummary[]>([]);
  useEffect(() => {
    api.exams().then(setMasters, () => {});
    api.library().then(setLibrary, () => {}); // only for the deck buttons: the guide works without
  }, []);
  return (
    <>
      <h1>{t("Exam guide")}</h1>
      <p className="lede">
        {t("The decks aim at running these tools, not passing tests on them. If you want the certificate too, here is what exists.")}{" "}
        {t("Checked on {date}; prices are in US dollars, usually before tax, so look at the official page before you pay.", { date: t(CHECKED) })}
      </p>
      <h2>{t("Master exams")}</h2>
      <p className="muted">{t("One for every deck, over all three levels. Pass it to earn the deck's badge.")}</p>
      <ul className="decks compact masters">
        {masters.map((m) => (
          <li key={m.slug}>
            <Panel tone={m.passed ? "amber" : ""}>
              <Sprite slug={m.slug} size={92} still={!m.passed} />
              <h3>{m.name}</h3>
              <div className="deck-foot">
                <span className="muted">{m.passed ? t("Mastered") : m.best_percent !== null ? t("Best {percent}%", { percent: m.best_percent }) : t("{n} questions", { n: m.questions })}</span>
                <Button onClick={() => go(`/exam/${m.slug}`)}>{m.passed ? t("Again") : t("Take it")}</Button>
              </div>
            </Panel>
          </li>
        ))}
      </ul>
      <h2>{t("The real certificates")}</h2>
      <p className="muted key">
        <span className="chip lvl lime">{t("Entry")}</span> <span className="chip lvl cyan">{t("Associate or practitioner")}</span> <span className="chip lvl coral">{t("Professional or specialist")}</span>
      </p>
      {TOPICS.map((topic) => (
        <Panel key={topic.topic} className="exam-topic">
          <div className="page-head">
            <div>
              <h2>{t(topic.topic)}</h2>
              <p>{t(topic.intro)}</p>
            </div>
            <div className="row">
              {library
                .filter((d) => topic.decks.includes(d.slug))
                .map((d) => (
                  <Button key={d.slug} onClick={() => go(d.installed_deck_id ? `/deck/${d.installed_deck_id}` : "/library")}>
                    {t("{deck} deck", { deck: d.name.split(/[:：]/)[0]! })}
                  </Button>
                ))}
            </div>
          </div>
          <ul className="exams">
            {topic.exams.map((e) => (
              <li key={e.code}>
                <h3>
                  <External url={e.url}>{e.name}</External> <span className={`chip lvl ${e.grade}`}>{e.code}</span>
                </h3>
                <p>
                  {t(e.facts)} {e.lasts !== "See page" && t("Lasts {time}.", { time: t(e.lasts) })}
                </p>
                <p className="muted">{t(e.note)}</p>
                {e.more?.map((m) => (
                  <p key={m.url}>
                    <External url={m.url}>{t(m.label)}</External>
                  </p>
                ))}
              </li>
            ))}
          </ul>
        </Panel>
      ))}
      <p className="muted">
        {t("CKAD, CKS and KCNA prices come from an October 2026 comparison rather than the official pages. AWS exam codes come from AWS's own list of exam guides.")}
      </p>
    </>
  );
}
