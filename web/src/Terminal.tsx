// The practice terminal: five sections, each with one-liners from real life and jobs to do.
import { type KeyboardEvent, useCallback, useEffect, useRef, useState } from "react";
import { Button, Panel } from "./hud";
import { toneOf } from "./levels.ts";
import type { Job, Section } from "./practice/jobs.ts";
import { finishedJobs, saveJobs } from "./progress.ts";
import type { Shell } from "./sandbox.ts";
import { Sprite } from "./Sprites";
import { t } from "./i18n.ts";

type Line = { kind: "in" | "out" | "err" | "note"; text: string; at?: string };
/** Text with `code` in it. */
const Plain = ({ text }: { text: string }) => <>{text.split("`").map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part))}</>;

const MAX_LINES = 500;
const TABS = [
  ["bash", "General Bash"],
  ["docker", "Docker"],
  ["kubernetes", "Kubernetes"],
  ["terraform", "Terraform"],
  ["aws", "AWS"],
] as const;

/** `guest` is someone who skipped login. */
export function Terminal({ go, tab, guest = false }: { go: (to: string) => void; tab: string; guest?: boolean }) {
  const [section, setSection] = useState<Section | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [step, setStep] = useState(0);
  const [hint, setHint] = useState(false);
  const [finished, setFinished] = useState(() => finishedJobs(guest));
  const [lines, setLines] = useState<Line[]>([]);
  const [value, setValue] = useState("");
  const [cwd, setCwd] = useState("~");
  const [busy, setBusy] = useState(true);
  const shell = useRef<Shell>(null);
  const history = useRef<string[]>([]);
  const at = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const place = () => shell.current!.cwd.replace(/^\/home\/user(?=\/|$)/, "~");

  /** A fresh server for this section, set up for a job if there is one. */
  const connect = useCallback(
    async (next: Job | null) => {
      setBusy(true);
      const [{ Shell }, { SECTIONS }] = await Promise.all([import("./sandbox.ts"), import("./practice/jobs.ts")]);
      const found = SECTIONS.find((s) => s.id === tab) ?? SECTIONS[0]!;
      shell.current = new Shell(found, next ?? undefined);
      setSection(found);
      setJob(next);
      setStep(0);
      setHint(false);
      setCwd(place());
      setLines([{ kind: "note", text: t(found.welcome) }]);
      setBusy(false);
    },
    [tab],
  );
  useEffect(() => {
    connect(null).catch(() => setLines([{ kind: "err", text: t("The shell didn't load. Check the connection and reload the page.") }]));
  }, [connect]);
  useEffect(() => {
    void screen.current?.scrollTo(0, screen.current.scrollHeight);
    if (!busy) input.current?.focus({ preventScroll: true });
  }, [lines, busy]);

  async function run(command: string) {
    const entry: Line = { kind: "in", text: command, at: cwd };
    setValue("");
    if (command.trim()) history.current.push(command);
    at.current = history.current.length;
    if (command.trim() === "clear") return setLines([]);
    if (!shell.current) return;
    setBusy(true);
    const result = await shell.current.exec(command);
    const added: Line[] = [entry];
    if (result.stdout) added.push({ kind: "out", text: result.stdout.replace(/\n$/, "") });
    if (result.stderr) added.push({ kind: "err", text: result.stderr.replace(/\n$/, "") });
    const current = job?.steps[step];
    if (job && current && (await shell.current.finished(current, command, result))) {
      const last = step + 1 === job.steps.length;
      added.push({ kind: "note", text: last ? `✔ ${t("Job done:")} ${t(job.title)}` : `✔ ${t("Step {n} of {all}", { n: step + 1, all: job.steps.length })}` });
      setStep(step + 1);
      setHint(false);
      if (last && section) {
        const all = [...new Set([...finished, `${section.id}/${job.id}`])];
        setFinished(all);
        saveJobs(guest, all);
      }
    }
    setLines((old) => [...old, ...added].slice(-MAX_LINES));
    setCwd(place());
    setBusy(false);
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") void run(value);
    else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      at.current = Math.max(0, Math.min(history.current.length, at.current + (e.key === "ArrowUp" ? -1 : 1)));
      setValue(history.current[at.current] ?? "");
    } else if (e.key === "Tab" && !e.shiftKey && value.trim() && shell.current) {
      e.preventDefault();
      const { from, options } = shell.current.complete(value);
      if (options.length === 1) setValue(value.slice(0, from) + options[0] + (options[0]!.endsWith("/") ? "" : " "));
      else if (options.length > 1) {
        let shared = options[0]!;
        while (!options.every((o) => o.startsWith(shared))) shared = shared.slice(0, -1);
        setValue(value.slice(0, from) + shared);
        if (shared === value.slice(from))
          setLines((old) => [...old, { kind: "in", text: value, at: cwd }, { kind: "out", text: options.join("  ") }]);
      }
    } else if (e.ctrlKey && e.key === "l") {
      e.preventDefault();
      setLines([]);
    } else if (e.ctrlKey && e.key === "c" && !window.getSelection()?.toString()) {
      setLines((old) => [...old, { kind: "in", text: `${value}^C`, at: cwd }]);
      setValue("");
    }
  }

  const put = (command: string) => {
    setValue(command);
    input.current?.focus();
  };
  const now = job?.steps[step];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t("Terminal")}</h1>
          <p className="muted">
            {section && !section.real
              ? t("Bash is real. The tools are practice versions that remember what you do. They run in this tab and can't reach a real account.")
              : t("Real Bash, in this tab only. Break anything you like: Start again puts it back.")}
          </p>
        </div>
        <div className="row">
          {!guest && <Button onClick={() => go("/study?practice=typed")}>{t("10 typing drills")}</Button>}
          <Button onClick={() => void connect(job)}>{t("Start again")}</Button>
        </div>
      </div>
      <div className="tabs" role="tablist" aria-label={t("Sections")}>
        {TABS.map(([id, name]) => (
          <button key={id} type="button" role="tab" aria-selected={section?.id === id} onClick={() => go(`/terminal?in=${id}`)}>
            {t(name)}
          </button>
        ))}
      </div>

      {job && (
        <Panel tone={toneOf(job.level)} className="job">
          <div className="page-head">
            <div>
              <h2>{t(job.title)}</h2>
              <p><Plain text={t(job.story)} /></p>
            </div>
            <Button className="quiet" onClick={() => void connect(null)}>
              {t("Leave the job")}
            </Button>
          </div>
          <ol>
            {job.steps.map((s, i) => (
              <li key={s.goal} className={i < step ? "done" : i === step ? "now" : ""} aria-current={i === step ? "step" : undefined}>
                <Plain text={t(s.goal)} />
              </li>
            ))}
          </ol>
          {now ? (
            hint ? (
              <button type="button" className="chip" onClick={() => put(now.answer)}>
                {now.answer}
              </button>
            ) : (
              <Button className="quiet" onClick={() => setHint(true)}>
                {t("Show me one way")}
              </Button>
            )
          ) : (
            <p className="ok"><Plain text={t(job.lesson)} /></p>
          )}
        </Panel>
      )}

      <div className="term full">
        <div className="term-screen" ref={screen} onClick={() => !window.getSelection()?.toString() && input.current?.focus()}>
          {lines.map((line, i) => (
            <pre key={i} className={line.kind}>
              {line.kind === "in" && (
                <b>
                  <i>{line.at}</i> ${" "}
                </b>
              )}
              {line.text}
            </pre>
          ))}
          <form onSubmit={(e) => e.preventDefault()}>
            <b>
              <i>{cwd}</i> $
            </b>
            <input
              ref={input}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={onKey}
              readOnly={busy}
              aria-label={t("Command")}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
            />
          </form>
        </div>
      </div>

      {section && (
        <>
          <h2>{t("Jobs")}</h2>
          <ul className="decks jobs">
            {section.jobs.map((j) => (
              <li key={j.id}>
                <Panel tone={toneOf(j.level)}>
                  <h3>{t(j.title)}</h3>
                  <p><Plain text={t(j.story)} /></p>
                  <div className="deck-foot">
                    <span className="muted">
                      {t("Level {level}, {n} steps", { level: j.level, n: j.steps.length })}
                      {finished.includes(`${section.id}/${j.id}`) && <b className="ok"> {t("✔ done")}</b>}
                    </span>
                    <Button
                      onClick={() => {
                        void connect(j);
                        window.scrollTo(0, 0);
                      }}
                    >
                      {finished.includes(`${section.id}/${j.id}`) ? t("Again") : t("Start")}
                    </Button>
                  </div>
                </Panel>
              </li>
            ))}
          </ul>
          <Panel className="tools">
            <div className="with-sprite">
              <div>
                <h2>{t("What people really type")}</h2>
                <ul className="examples">
                  {section.examples.map((e) => (
                    <li key={e.command}>
                      <span>{t(e.why)}</span>
                      <button type="button" className="chip" onClick={() => put(e.command)}>
                        {e.command}
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="muted">{t("Press one to put it in the terminal, change it if you like, then press Enter. Or type it yourself: that's what makes it stick.")}</p>
              </div>
              <Sprite slug={section.slug} size={150} />
            </div>
          </Panel>
        </>
      )}
    </>
  );
}
