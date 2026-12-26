// A deck's master exam: a timed paper over all three levels, marked at the end.
import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type ExamPaper, type ExamQuestion, type ExamResult } from "./api";
import { Button, ChargeBar, Panel } from "./hud";
import { toneOf } from "./levels.ts";
import { Markdown } from "./Markdown";
import { matches } from "./match.ts";
import { Sprite } from "./Sprites";

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export function ExamPage({ slug, go, onPassed }: { slug: string; go: (to: string) => void; onPassed: () => void }) {
  const [paper, setPaper] = useState<ExamPaper | null>(null);
  const [started, setStarted] = useState(0);
  const [now, setNow] = useState(0);
  const [at, setAt] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<ExamResult | null>(null);
  const [error, setError] = useState("");
  const sending = useRef(false);

  const load = useCallback(() => {
    setStarted(0);
    setAt(0);
    setAnswers({});
    setResult(null);
    sending.current = false;
    api.exam(slug).then(setPaper, (e: Error) => setError(e.message));
  }, [slug]);
  useEffect(load, [load]);

  const running = started > 0 && !result;
  const left = paper ? Math.max(0, paper.minutes * 60 - Math.floor((now - started) / 1000)) : 0;

  const hand = useCallback(async () => {
    if (!paper || sending.current) return;
    sending.current = true;
    setError("");
    try {
      const all = Object.fromEntries(paper.paper.map((q) => [q.id, answers[q.id] ?? ""]));
      const marked = await api.submitExam(slug, all, Math.round((Date.now() - started) / 1000));
      setResult(marked);
      window.scrollTo(0, 0);
      if (marked.passed) onPassed();
    } catch (e) {
      sending.current = false; // your answers are still here: hand it in again
      setError(e instanceof Error ? e.message : "Couldn't hand it in. Check the connection and try again.");
    }
  }, [paper, answers, slug, started, onPassed]);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);
  useEffect(() => {
    if (running && now > started && left === 0) void hand();
  }, [running, now, started, left, hand]);

  if (!paper) return <p className="muted">{error || "Loading…"}</p>;
  if (result) return <Result paper={paper} result={result} again={load} go={go} />;

  if (!started) {
    return (
      <Panel className="finish" tone="amber">
        <Sprite slug={slug} size={170} />
        <h1>{paper.name}: master exam</h1>
        <p>
          {paper.questions} questions over all three levels, {paper.minutes} minutes, {paper.pass_percent}% to pass.{" "}
          {paper.self_marked ? "You answer out loud, then mark yourself honestly." : "Some are multiple choice, and some want you to type the command."}
        </p>
        <p className="muted">
          Pass, and you earn this deck's badge.
          {paper.best_percent !== null && ` Your best so far is ${paper.best_percent}%.`}
        </p>
        <div className="row center">
          <Button
            className="primary big"
            onClick={() => {
              setNow(Date.now());
              setStarted(Date.now());
            }}
          >
            Start the clock
          </Button>
          <Button onClick={() => history.back()}>Not yet</Button>
        </div>
      </Panel>
    );
  }

  const question = paper.paper[at]!;
  const done = Object.keys(answers).length;
  const last = at === paper.paper.length - 1;
  return (
    <div className="exam">
      <div className="study-top">
        <ChargeBar value={done} max={paper.questions} label="Questions answered" cells={paper.questions} />
        <span className="tally">
          {at + 1}/{paper.questions}
        </span>
        <span className={`combo ${left < 120 ? "late" : ""}`} role="timer">
          {clock(left)}
        </span>
      </div>
      <Panel tone={toneOf(question.level)} key={question.id}>
        <div className="tags">
          <span className={`chip lvl ${toneOf(question.level)}`}>Level {question.level}</span>
          {question.objective && <span>{question.objective}</span>}
        </div>
        <div className="front">
          <Markdown text={question.prompt} />
        </div>
        <Answer question={question} value={answers[question.id]} set={(value) => setAnswers((old) => ({ ...old, [question.id]: value }))} />
      </Panel>
      <div className="row exam-nav">
        <Button disabled={at === 0} onClick={() => setAt(at - 1)}>
          Back
        </Button>
        {last ? (
          <Button
            className="primary"
            onClick={() => {
              if (done === paper.questions || window.confirm(`${paper.questions - done} not answered yet. Hand it in anyway?`)) void hand();
            }}
          >
            Hand it in
          </Button>
        ) : (
          <Button className="primary" onClick={() => setAt(at + 1)}>
            {answers[question.id] ? "Next" : "Skip for now"}
          </Button>
        )}
      </div>
      {error && <p className="error">{error}</p>}
    </div>
  );
}

function Answer({ question, value, set }: { question: ExamQuestion; value?: string; set: (value: string) => void }) {
  const [typed, setTyped] = useState("");
  const [shown, setShown] = useState(value !== undefined);
  const [busy, setBusy] = useState(false);

  if (question.kind === "choice") {
    return (
      <div className="options" role="radiogroup" aria-label="Answers">
        {question.options.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={value === o.id} className="option" onClick={() => set(o.id)}>
            <Markdown text={o.text} />
          </button>
        ))}
      </div>
    );
  }
  if (question.kind === "self") {
    return shown ? (
      <div className="answer">
        <Markdown text={question.back} />
        <div className="row">
          <Button className={value === "right" ? "primary" : ""} aria-pressed={value === "right"} onClick={() => set("right")}>
            I said that
          </Button>
          <Button className={value === "wrong" ? "primary" : ""} aria-pressed={value === "wrong"} onClick={() => set("wrong")}>
            Not really
          </Button>
        </div>
      </div>
    ) : (
      <Button onClick={() => setShown(true)}>I've answered out loud. Show me</Button>
    );
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!typed.trim() || busy) return;
    setBusy(true);
    const accepted = question.answers.split("\n").filter(Boolean);
    let right = matches(typed, accepted);
    if (!right && question.check_mode === "run") {
      const { checkByRunning } = await import("./sandbox.ts");
      right = (await checkByRunning(typed, accepted)).correct;
    }
    set(right ? "right" : "wrong");
    setBusy(false);
  }
  return value !== undefined ? (
    <p className="ok">Answer noted. You'll see how it went at the end.</p>
  ) : (
    <form className="row" onSubmit={submit}>
      <input className="mono" aria-label="Type your answer" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} autoFocus />
      <Button type="submit" disabled={busy}>
        That's my answer
      </Button>
    </form>
  );
}

function Result({ paper, result, again, go }: { paper: ExamPaper; result: ExamResult; again: () => void; go: (to: string) => void }) {
  const wrong = useMemo(() => result.marks.filter((m) => !m.right), [result]);
  return (
    <>
      <Panel className="finish" tone={result.passed ? "amber" : "coral"}>
        <Sprite slug={result.passed ? "seal" : paper.slug} size={190} />
        <h1>{result.passed ? "The KubeSeal of approval" : "Not this tide"}</h1>
        <p className="score">
          {result.percent}% <small>{result.right} of {result.total}</small>
        </p>
        <p>
          {result.passed
            ? `You've mastered ${paper.name}. The badge is next to your name.`
            : `You need ${paper.pass_percent}%. Go over the ones below, and come back when they feel easy.`}
        </p>
        <div className="by-level">
          {Object.entries(result.by_level).map(([level, [right, asked]]) => (
            <div key={level}>
              <span className={`chip lvl ${toneOf(Number(level))}`}>Level {level}</span>
              <ChargeBar value={right} max={asked} label={`Level ${level}: ${right} of ${asked}`} cells={asked} />
              <span>
                {right}/{asked}
              </span>
            </div>
          ))}
        </div>
        <div className="row center">
          <Button className="primary" onClick={() => go("/")}>
            Harbour
          </Button>
          <Button onClick={again}>New paper</Button>
        </div>
      </Panel>
      {wrong.length > 0 && (
        <>
          <h2>To go over</h2>
          <ul className="cards">
            {wrong.map((m) => (
              <li key={m.id}>
                <details>
                  <summary>
                    <Markdown text={m.prompt} />
                    <span className="status">{m.objective}</span>
                  </summary>
                  <div className="answer">
                    {m.chosen && (
                      <div className="error">
                        <Markdown text={`You chose: ${m.chosen}`} />
                      </div>
                    )}
                    {m.correct && (
                      <div className="ok">
                        <Markdown text={`Answer: ${m.correct}`} />
                      </div>
                    )}
                    <Markdown text={m.why} />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
