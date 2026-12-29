// A card you answer by typing. "run" cards execute in the practice shell and are judged by the
// result; "match" cards (kubectl, terraform, PromQL...) are compared with the accepted answers.
import { type FormEvent, useEffect, useRef, useState } from "react";
import type { QueueCard } from "./api";
import { matches } from "./match.ts";
import { t } from "./i18n.ts";

export type TypedResult = { solved: boolean; tries: number };
type Line = { kind: "in" | "out" | "err" | "note"; text: string };

type Props = {
  card: Pick<QueueCard, "answers" | "check_mode">;
  revealed: boolean;
  onSolved: (r: TypedResult) => void;
  calm?: boolean; // on a page with other things on it: wait to be clicked before taking the keyboard, or fetching Bash
};

export function TypedAnswer({ card, revealed, onSolved, calm = false }: Props) {
  const [lines, setLines] = useState<Line[]>([]);
  const [value, setValue] = useState("");
  const [tries, setTries] = useState(0);
  const [state, setState] = useState<"typing" | "busy" | "solved">("typing");
  const [shake, setShake] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const answers = card.answers.split("\n").filter(Boolean);
  const runs = card.check_mode === "run";
  const shell = runs || /^(\$|sudo |docker |kubectl |terraform |aws |go |git |python|promtool |ss |lsof |journalctl |echo |CGO|GOOS)/.test(answers[0] ?? "");

  // Braces matter in these: an effect must return nothing, or a clean-up function.
  useEffect(() => {
    if (!calm || revealed) input.current?.focus();
  }, [revealed, calm]);
  useEffect(() => {
    void screen.current?.scrollTo(0, screen.current.scrollHeight);
  }, [lines]);
  useEffect(() => {
    if (runs && !calm) void import("./sandbox.ts"); // fetch the interpreter while you read the question
  }, [runs, calm]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const typed = value.trim();
    if (!typed || state !== "typing") return;
    setValue("");
    setState("busy");
    const added: Line[] = [{ kind: "in", text: typed }];
    let correct: boolean;
    if (runs) {
      const { checkByRunning } = await import("./sandbox.ts");
      const result = await checkByRunning(typed, answers);
      if (result.stdout) added.push({ kind: "out", text: result.stdout.trimEnd() });
      if (result.stderr) added.push({ kind: "err", text: result.stderr.trimEnd() });
      correct = result.correct;
    } else {
      correct = matches(typed, answers);
      if (!correct) added.push({ kind: "note", text: t("Not one of the accepted answers. Try again, or show the answer.") });
    }
    if (correct) added.push({ kind: "note", text: revealed ? t("That's it. Now it's in your fingers.") : t("Correct.") });
    setLines((old) => [...old, ...added]);
    setTries(tries + 1);
    if (correct) {
      setState("solved");
      input.current?.blur(); // so that 1-4 grade the card instead of being typed
      onSolved({ solved: true, tries: tries + 1 });
    } else {
      setState("typing");
      if (!runs) setShake(shake + 1);
      requestAnimationFrame(() => input.current?.focus());
    }
  }

  return (
    <div className={`term ${state === "solved" ? "solved" : ""}`} key={shake} data-shake={shake > 0 || undefined}>
      <div className="term-bar">
        <span>{runs ? t("bash: runs for real, on practice files") : t("type the answer")}</span>
        {runs && <span>{t("every command starts from the same files")}</span>}
      </div>
      <div className="term-screen" ref={screen} onClick={() => input.current?.focus()}>
        {lines.map((line, i) => (
          <pre key={i} className={line.kind}>
            {line.kind === "in" && <b>{shell ? "$ " : "> "}</b>}
            {line.text}
          </pre>
        ))}
        {state !== "solved" && (
          <form onSubmit={submit}>
            <b>{shell ? "$" : ">"}</b>
            <input
              ref={input}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onFocus={() => runs && void import("./sandbox.ts")}
              onKeyDown={(e) => {
                if (e.key === "Escape") e.currentTarget.blur();
                if (e.key === "ArrowUp" && !value) setValue(lines.findLast((l) => l.kind === "in")?.text ?? "");
              }}
              aria-label={t("Type your answer")}
              placeholder={revealed ? t("now type it once yourself") : calm && lines.length === 0 ? t("type your command here") : ""}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              readOnly={state === "busy"}
            />
          </form>
        )}
      </div>
    </div>
  );
}
