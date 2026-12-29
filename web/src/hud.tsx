// The instrument panel: gauges, charge bars, orbs, and the little boat.
import { type ButtonHTMLAttributes, lazy, type ReactNode, Suspense, useEffect, useRef, useState } from "react";
import { api, type Grade, setToken, type User } from "./api";
import { download } from "./download";
import { saveJobs } from "./progress.ts";
import { neverAgain } from "./thanks.ts";
import { type Lang, language, LANGUAGES, pageIn, saveLanguage, t } from "./i18n.ts";
import { Rich } from "./Rich";

/** A point on a circle, with 0 at the top and going clockwise. */
function polar(radius: number, turn: number): string {
  const angle = (turn - 0.25) * 2 * Math.PI;
  return `${(50 + radius * Math.cos(angle)).toFixed(2)} ${(50 + radius * Math.sin(angle)).toFixed(2)}`;
}

function segment(from: number, to: number, inner: number, outer: number): string {
  return `M${polar(outer, from)} A${outer} ${outer} 0 0 1 ${polar(outer, to)} L${polar(inner, to)} A${inner} ${inner} 0 0 0 ${polar(inner, from)}Z`;
}

export function Gauge(props: { value: number; label: string; children: ReactNode; tone?: string; segments?: number }) {
  const { value, label, children, tone = "cyan", segments = 12 } = props;
  const lit = value > 0 ? Math.max(1, Math.round(Math.min(1, value) * segments)) : 0;
  const gap = 0.012;
  return (
    <div className={`gauge ${tone}`} role="img" aria-label={label}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle className="rim" cx="50" cy="50" r="48" />
        {Array.from({ length: segments }, (_, i) => (
          <path
            key={i}
            className={i < lit ? "seg on" : "seg"}
            style={{ transitionDelay: `${i * 25}ms` }}
            d={segment(i / segments + gap, (i + 1) / segments - gap, 35, 44)}
          />
        ))}
        <circle className="face" cx="50" cy="50" r="32" />
      </svg>
      <div className="gauge-face">{children}</div>
    </div>
  );
}

export function ChargeBar({ value, max, label, cells = 16 }: { value: number; max: number; label: string; cells?: number }) {
  const lit = max > 0 && value > 0 ? Math.max(1, Math.round((value / max) * cells)) : 0;
  return (
    <div className="charge" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      {Array.from({ length: cells }, (_, i) => (
        <i key={i} className={i < lit ? "on" : ""} />
      ))}
    </div>
  );
}

export const GRADES: { grade: Grade; name: string; hint: string }[] = [
  { grade: 1, name: "Again", hint: "Forgot it" },
  { grade: 2, name: "Hard", hint: "Got there" },
  { grade: 3, name: "Good", hint: "Knew it" },
  { grade: 4, name: "Easy", hint: "Instant" },
];

export function wait(minutes: number): string {
  const round = (n: number) => n.toFixed(1).replace(".0", "");
  if (minutes < 60) return t("{n} min", { n: Math.max(1, Math.round(minutes)) });
  if (minutes < 60 * 24) return t("{n} h", { n: Math.round(minutes / 60) });
  const days = Math.round(minutes / 60 / 24);
  if (days < 31) return t(days === 1 ? "1 day" : "{n} days", { n: days });
  if (days < 365) return t("{n} mo", { n: round(days / 30.4) });
  return t("{n} yr", { n: round(days / 365) });
}

export function GradeOrbs(props: { previews: Record<Grade, number>; suggested?: Grade; disabled: boolean; onGrade: (g: Grade) => void }) {
  return (
    <div className="orbs" role="group" aria-label={t("How well did you know it?")}>
      {GRADES.map(({ grade, name, hint }) => (
        <button
          key={grade}
          className={`orb g${grade} ${props.suggested === grade ? "suggested" : ""}`}
          disabled={props.disabled}
          onClick={() => props.onGrade(grade)}
        >
          <span className="ball" aria-hidden="true">
            <span className="fill" />
            <kbd>{grade}</kbd>
          </span>
          <strong>{t(name)}</strong>
          <small>{t(hint)}</small>
          <span className="next">{wait(props.previews[grade])}</span>
        </button>
      ))}
    </div>
  );
}

export function Panel({ children, className = "", tone = "" }: { children: ReactNode; className?: string; tone?: string }) {
  return (
    <section className={`hud ${tone} ${className}`}>
      <div className="hud-in">{children}</div>
    </section>
  );
}

export function Button({ className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={`btn ${className}`} {...rest} />;
}

/** What to call someone. */
export const nameOf = (user: User) => user.name || (user.guest ? t("Guest") : user.username.split("@")[0]);

/** Log out. A guest can't come back, so what they did is deleted. */
export function logOut(user: User, setUser: (u: null) => void) {
  if (user.guest) {
    if (!window.confirm(t("You skipped login, so everything you've done here will be deleted. Carry on?"))) return;
    api.leave().catch(() => {}); // the server does it after about a day anyway
    saveJobs(true, []);
  }
  setToken(null);
  setUser(null);
  location.hash = "/";
}

/** Pinned to the top of every page for someone who skipped login. */
export function GuestBar() {
  return (
    <div className="guest-bar" role="note">
      <span>{t("All progress will be lost unless you create an account.")}</span>
      <a className="btn" href="#/register">
        {t("Create account")}
      </a>
    </div>
  );
}

/** `site`: on the public pages each language has its own address, so these are links there. */
export function LanguageSwitch({ site }: { site?: (lang: Lang) => string }) {
  return (
    <div className="languages" role="group" aria-label={`${t("Language")} / Language`}>
      {LANGUAGES.map(({ lang, name, locale }) =>
        site ? (
          <a key={lang} href={site(lang)} hrefLang={locale} lang={locale} aria-current={language() === lang ? "true" : undefined}>
            {name}
          </a>
        ) : (
          <button
            key={lang}
            type="button"
            lang={locale}
            aria-pressed={language() === lang}
            onClick={() => {
              if (language() === lang) return;
              saveLanguage(lang);
              location.reload(); // every page is drawn afresh; where you were is in the address
            }}
          >
            {name}
          </button>
        ),
      )}
    </div>
  );
}

/** Back to the front page. "home" because / alone sends anyone who is logged in to the app. */
export function HomepageLink({ className = "" }: { className?: string }) {
  return (
    <a className={`homepage ${className}`} href={`${pageIn(language(), "/")}?home`}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M20 12H5M11 5l-7 7 7 7" />
      </svg>
      <span>{t("Homepage")}</span>
    </a>
  );
}

/** Coracle is free. This is the tip jar. */
export function KofiLink() {
  return (
    <a className="kofi" href="https://ko-fi.com/nepenthefox" target="_blank" rel="noreferrer">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 9h2a2.5 2.5 0 0 1 0 5h-2M8 2v3M12 2v3" />
      </svg>
      <span>{t("Support on Ko-fi")}</span>
    </a>
  );
}

export function GithubLink() {
  return (
    <a className="kofi github" href="https://github.com/AtticusArquette" target="_blank" rel="noreferrer">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14" />
      </svg>
      <span>{t("My GitHub")}</span>
    </a>
  );
}

export function YouTubeLink() {
  return (
    <a className="kofi youtube" href="https://www.youtube.com/@AtticusArquette" target="_blank" rel="noreferrer">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 5h12a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4zM10 9l5 3-5 3z" />
      </svg>
      <span>{t("My YouTube")}</span>
    </a>
  );
}

/** Bugs go to a repo of their own, with a form. */
export function BugLink() {
  return (
    <a className="kofi bug" href="https://github.com/AtticusArquette/coracle-feedback/issues/new?template=bug.yml" target="_blank" rel="noreferrer">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8 9a4 4 0 0 1 8 0v6a4 4 0 0 1-8 0zM8 11h8M3 8l5 3M21 8l-5 3M3 14h5M21 14h-5M4 20l4.5-3M20 20l-4.5-3M9 3l1.5 2.5M15 3l-1.5 2.5" />
      </svg>
      <span>{t("Report a bug")}</span>
    </a>
  );
}

/** A recovery code, shown this once, with ways to keep it. */
export function CodeCard({ code, username }: { code: string; username: string }) {
  const [copied, setCopied] = useState("");
  const text = `Coracle\n${t("Username")}: ${username}\n${t("Recovery code")}: ${code}\n`;
  return (
    <div className="code-card">
      <code>{code}</code>
      <div className="row">
        <Button
          onClick={() =>
            navigator.clipboard.writeText(text).then(
              () => setCopied(t("Copied.")),
              () => setCopied(t("Couldn't copy it. Write it down instead.")),
            )
          }
        >
          {t("Copy")}
        </Button>
        <Button onClick={() => download("coracle-recovery-code.txt", text, "text/plain")}>{t("Save as a file")}</Button>
        <span role="status">{copied}</span>
      </div>
    </div>
  );
}

/** Now and then, a word about the tip jar. It says how to make it stop. */
export function ThanksDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [never, setNever] = useState(false);
  useEffect(() => {
    dialog.current?.showModal();
    dialog.current?.querySelector("button")?.focus(); // so that Enter carries on, not off to Ko-fi
  }, []);
  return (
    <dialog
      ref={dialog}
      className="dialog thanks"
      aria-labelledby="thanks-title"
      onClose={() => {
        if (never) neverAgain(); // however it was closed: a button, or Escape
        onClose();
      }}
    >
      <Boat mood="happy" charge={0} beat={0} />
      <h2 id="thanks-title">{t("Welcome back aboard")}</h2>
      <p>{t("Coracle is free, with no adverts. If it's helping you, you can buy its maker a coffee.")}</p>
      <div className="row center">
        <a className="btn btn-kofi" href="https://ko-fi.com/nepenthefox" target="_blank" rel="noreferrer" onClick={() => dialog.current?.close()}>
          {t("Support on Ko-fi")}
        </a>
        <Button onClick={() => dialog.current?.close()}>
          {t("Carry on")}
        </Button>
      </div>
      <label className="pick">
        <input type="checkbox" checked={never} onChange={(e) => setNever(e.target.checked)} />
        <span>{t("Don't show this again")}</span>
      </label>
    </dialog>
  );
}

/** Shown when the day's new cards are done but the decks still have more. */
export function LimitNote({ waiting }: { waiting: number }) {
  return (
    <p className="limit-note" role="note">
      <strong>{t("You've reached today's limit for new cards.")}</strong> {t(waiting === 1 ? "1 more is waiting in your decks." : "{n} more are waiting in your decks.", { n: waiting })}{" "}
      <Rich text='To study more each day, raise "New cards a day" in <a>Settings</a>.' tags={{ a: (s) => <a href="#/settings">{s}</a> }} />
    </p>
  );
}

// ---------- the boat ----------

export type Mood = "idle" | "happy" | "oops";
export type BoatProps = { mood: Mood; charge: number; beat: number };

/** Drawn here in SVG. If public/hud.riv exists, the animated Rive version takes over. */
export function SvgBoat({ mood }: BoatProps) {
  return (
    <svg className={`boat ${mood}`} viewBox="0 0 200 130" role="img" aria-label={t("A small round boat")}>
      <g className="hull">
        <path className="paddle" d="M146 22 L122 84" />
        <ellipse className="blade" cx="150" cy="16" rx="7" ry="13" transform="rotate(22 150 16)" />
        <path className="bowl" d="M44 58 Q48 108 100 110 Q152 108 156 58Z" />
        <path className="weave" d="M52 76 Q100 90 148 76 M60 92 Q100 104 140 92 M76 62 Q78 90 88 108 M100 64 V110 M124 62 Q122 90 112 108" />
        <ellipse className="rim" cx="100" cy="58" rx="57" ry="11" />
        <ellipse className="inside" cx="100" cy="59" rx="47" ry="6.5" />
        <circle className="eye" cx="84" cy="80" r="7.5" />
        <circle className="eye" cx="116" cy="80" r="7.5" />
        <circle className="pupil" cx="86" cy="80" r="3.4" />
        <circle className="pupil" cx="114" cy="80" r="3.4" />
        <path className="mouth" d={mood === "oops" ? "M93 98 Q100 92 107 98" : "M91 93 Q100 102 109 93"} />
      </g>
      <path className="wave back" d="M0 108 q12.5 -9 25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 V130 H0Z" />
      <path className="wave" d="M-25 115 q12.5 -8 25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 V130 H-25Z" />
    </svg>
  );
}

const RiveBoat = lazy(() => import("./RiveBoat"));
let riveFile: Promise<boolean> | undefined;

/** Has a hud.riv been published into the site? Asked once; a missing file is normal. */
function hasRive(): Promise<boolean> {
  riveFile ??= fetch("/hud.riv", { method: "HEAD" })
    .then((r) => r.ok && !(r.headers.get("Content-Type") ?? "").includes("html")) // html: a fallback page
    .catch(() => false);
  return riveFile;
}

export function Boat(props: BoatProps) {
  const [rive, setRive] = useState(false);
  useEffect(() => {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) hasRive().then(setRive);
  }, []);
  const drawn = <SvgBoat {...props} />;
  return rive ? <Suspense fallback={drawn}>{<RiveBoat {...props} fallback={drawn} />}</Suspense> : drawn;
}

// ---------- sound ----------

const SOUND_KEY = "coracle.sound";
export const soundOn = () => {
  try {
    return localStorage.getItem(SOUND_KEY) === "on";
  } catch {
    return false;
  }
};
export const setSound = (on: boolean) => {
  try {
    localStorage.setItem(SOUND_KEY, on ? "on" : "off");
  } catch {
    /* storage unavailable: stays silent */
  }
};
let audio: AudioContext | undefined;

/** A short blip. Off unless you turn it on in Settings. */
export function blip(...notes: number[]) {
  if (!soundOn()) return;
  audio ??= new AudioContext();
  const context = audio;
  notes.forEach((frequency, i) => {
    const at = context.currentTime + i * 0.07;
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.type = "triangle";
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.08, at);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.16);
    tone.connect(volume).connect(context.destination);
    tone.start(at);
    tone.stop(at + 0.17);
  });
}
