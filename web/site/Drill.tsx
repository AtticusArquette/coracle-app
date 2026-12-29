// The front page's terminal: a few of the Bash deck's typed cards, marked the way the app marks them.
import { useState } from "react";
import { Markdown } from "../src/Markdown";
import { Button, Panel, SvgBoat } from "../src/hud";
import { TypedAnswer } from "../src/TypedAnswer";
import samples from "./samples.json";
import type { Sample } from "./library.ts";
import { cardText, t } from "../src/i18n.ts";

const DRILLS = samples.drills as Sample[];
const FILES = ["app.log", "config.json", "access.log"];

export function Drill() {
  const [at, setAt] = useState(0);
  const [solved, setSolved] = useState(false);
  const [shown, setShown] = useState(false);
  const card = DRILLS[at]!;
  const last = at === DRILLS.length - 1;
  const next = () => {
    setAt(at + 1);
    setSolved(false);
    setShown(false);
  };
  return (
    <div className="drill">
      <SvgBoat mood={solved ? "happy" : "idle"} charge={0} beat={0} />
      <Panel tone={solved ? "lime" : ""}>
        <p className="muted">
          {t("Try one. {n} of {all}", { n: at + 1, all: DRILLS.length })}
        </p>
        <div className="front">
          <Markdown text={cardText(card.front)} />
        </div>
        <TypedAnswer key={at} card={card} revealed={shown} onSolved={() => setSolved(true)} calm />
        {(solved || shown) && (
          <div className="after">
            {shown && !solved && <pre className="accepted">{card.answers.split("\n")[0]}</pre>}
            <Markdown text={cardText(card.back)} />
          </div>
        )}
        <div className="row">
          {solved ? (
            last ? (
              <a className="btn primary" href="/app#/try">
                {t("That's all three. Keep going")}
              </a>
            ) : (
              <Button className="primary" onClick={next}>
                {t("Next one")}
              </Button>
            )
          ) : (
            <>
              {!shown && (
                <Button className="quiet" onClick={() => setShown(true)}>
                  {t("Show me the answer")}
                </Button>
              )}
              <span className="muted">
                {t("Not sure? Have a look first:")} <code>cat {FILES[at]}</code>
              </span>
            </>
          )}
        </div>
      </Panel>
    </div>
  );
}
