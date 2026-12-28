// The frame: who is logged in, which page is open, and the navigation.
import { type FormEvent, type ReactNode, useCallback, useEffect, useState } from "react";
import { api, ApiError, getToken, setToken, type User } from "./api";
import { DeckPage } from "./DeckPage";
import { Exams } from "./Exams";
import { Home } from "./Home";
import { BadgesPage } from "./BadgesPage";
import { ExamPage } from "./ExamPage";
import { Boat, BugLink, Button, CodeCard, GithubLink, KofiLink, Panel, ThanksDialog, YouTubeLink } from "./hud";
import { Library } from "./Library";
import { PrivacyPage } from "./PrivacyPage";
import { SettingsPage } from "./SettingsPage";
import { Badge, badgesFrom, type Earned, Reef } from "./Sprites";
import { Stats } from "./Stats";
import { Study } from "./Study";
import { Terminal } from "./Terminal";
import { countLogin } from "./thanks.ts";
import { Welcome } from "./Welcome";

// Pages live after the # (such as #/deck/3), so the back button and bookmarks work without
// a routing library.
const go = (to: string) => {
  location.hash = to;
};
const here = () => location.hash.slice(1) || "/";

const NAV: { to: string; label: string; icon: ReactNode }[] = [
  { to: "/", label: "Harbour", icon: <path d="M12 3v18M5 13a7 7 0 0 0 14 0M8 8h8M12 3a2 2 0 1 0 0 .01" /> },
  { to: "/library", label: "Library", icon: <path d="M4 5h6v14H4zM10 5h5v14h-5zM15.5 6l4-1 2 13.5-4 1z" /> },
  { to: "/terminal", label: "Terminal", icon: <path d="M3 5h18v14H3zM7 9l3 3-3 3M12 15h5" /> },
  { to: "/exams", label: "Exams", icon: <path d="M12 3l9 5-9 5-9-5zM6 10v6c3 3 9 3 12 0v-6M21 8v6" /> },
  { to: "/badges", label: "Badges", icon: <path d="M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12M8.5 14L7 21l5-2.5L17 21l-1.5-7" /> },
  { to: "/stats", label: "Log", icon: <path d="M4 20V10M10 20V4M16 20v-7M21 20H3" /> },
  { to: "/settings", label: "Settings", icon: <path d="M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4" /> },
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [offline, setOffline] = useState(false);
  const [page, setPage] = useState(here);
  const [thanks, setThanks] = useState(false);
  const [badges, setBadges] = useState<Earned[]>([]);

  const loadBadges = useCallback(() => {
    api.exams().then(
      (all) => setBadges(badgesFrom(all)),
      () => {}, // no badges to show is no reason to stop
    );
  }, []);
  const userId = user?.id;
  useEffect(() => {
    if (userId) loadBadges();
    else setBadges([]);
  }, [userId, loadBadges]);

  useEffect(() => {
    const onHash = () => {
      setPage(here());
      window.scrollTo(0, 0);
    };
    const onLoggedOut = () => setUser(null);
    window.addEventListener("hashchange", onHash);
    window.addEventListener("coracle:logged-out", onLoggedOut);
    if (getToken()) {
      api
        .me()
        .then(setUser)
        .catch((e) => setOffline(!(e instanceof ApiError && e.status === 401)))
        .finally(() => setChecking(false));
    } else setChecking(false);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("coracle:logged-out", onLoggedOut);
    };
  }, []);

  if (checking) return <main className="shell muted">Loading…</main>;
  if (offline) {
    return (
      <main className="shell">
        <Panel tone="coral">
          <h1>Can't reach the server</h1>
          <p>You're still logged in. If you run Coracle yourself, check that its API is up: docker compose ps</p>
          <Button className="primary" onClick={() => location.reload()}>
            Try again
          </Button>
        </Panel>
      </main>
    );
  }
  if (!user && page === "/privacy") {
    return (
      <main className="shell">
        <PrivacyPage />
        <p className="row">
          <Button onClick={() => go("/")}>Back to Coracle</Button>
        </p>
      </main>
    );
  }
  if (!user) return (
      <Login
        onLogin={(u) => {
          setUser(u);
          setThanks(countLogin());
        }}
      />
    );
  if (!user.onboarded) {
    return (
      <Welcome
        onDone={(u, start) => {
          setUser(u);
          go(start ? "/study" : "/");
        }}
      />
    );
  }

  const [path = "/", search = ""] = page.split("?");
  const params = new URLSearchParams(search);
  const studying = path === "/study";

  return (
    <div className={`app ${studying ? "focus" : ""}`}>
      <nav aria-label="Main">
        <a className="brand" href="#/">
          Coracle
        </a>
        <a className="whoami" href="#/settings">
          <span>{user.name || user.username.split("@")[0]}</span>
          {badges.length > 0 && (
            <span className="badges">
              {badges.map((b) => (
                <Badge key={b.slug} {...b} />
              ))}
            </span>
          )}
        </a>
        {NAV.map(({ to, label, icon }) => (
          <a key={to} href={`#${to}`} aria-current={path === to ? "page" : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {icon}
            </svg>
            <span>{label}</span>
          </a>
        ))}
        <GithubLink />
        <YouTubeLink />
        <KofiLink />
        <BugLink />
        <button
          className="logout"
          onClick={() => {
            setToken(null);
            setUser(null);
            go("/");
          }}
        >
          Log out
        </button>
      </nav>
      {thanks && !studying && <ThanksDialog onClose={() => setThanks(false)} />}
      <main className="shell">
        {studying ? (
          <Study
            key={search}
            scope={{ deck_id: Number(params.get("deck")) || undefined, tag: params.get("tag") ?? undefined, level: Number(params.get("level")) || undefined }}
            practice={(params.get("practice") as "all" | "typed" | null) ?? undefined}
            onExit={() => go(params.get("deck") ? `/deck/${params.get("deck")}` : params.get("practice") ? "/terminal" : "/")}
          />
        ) : path.startsWith("/deck/") ? (
          <DeckPage key={path} id={Number(path.slice(6))} go={go} />
        ) : path === "/library" ? (
          <Library go={go} />
        ) : path === "/terminal" ? (
          <Terminal go={go} tab={params.get("in") ?? "bash"} />
        ) : path.startsWith("/exam/") ? (
          <ExamPage key={path} slug={path.slice(6)} go={go} onPassed={loadBadges} />
        ) : path === "/exams" ? (
          <Exams go={go} />
        ) : path === "/badges" ? (
          <BadgesPage />
        ) : path === "/stats" ? (
          <Stats go={go} />
        ) : path === "/privacy" ? (
          <PrivacyPage />
        ) : path === "/settings" ? (
          <SettingsPage user={user} setUser={setUser} />
        ) : (
          <Home go={go} user={user} badges={badges} />
        )}
      </main>
    </div>
  );
}

function Login({ onLogin }: { onLogin: (u: User) => void }) {
  const [mode, setMode] = useState<"login" | "register" | "recover">("login");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [signups, setSignups] = useState("closed");
  const [code, setCode] = useState<{ code: string; username: string } | null>(null); // to be kept before going in
  useEffect(() => {
    api.version().then((v) => setSignups(v.signups), () => {});
  }, []);
  const isNew = mode === "register";
  const lost = mode === "recover";

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const username = String(data.get("username")).trim();
    const password = String(data.get("password"));
    setError("");
    setBusy(true);
    try {
      if (lost) {
        setCode({ code: await api.recover(username, String(data.get("recovery")), password), username });
      } else if (isNew) {
        const made = await api.register(username, password, String(data.get("code") ?? ""));
        setCode({ code: made.recovery_code, username: made.username }); // first, in case logging in fails
        await api.login(username, password);
      } else {
        await api.login(username, password);
        onLogin(await api.me());
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Can't reach the server");
    } finally {
      setBusy(false);
    }
  }

  async function enter(e: FormEvent) {
    e.preventDefault();
    try {
      onLogin(await api.me());
    } catch {
      setCode(null); // it's saved, so log in the usual way
      setMode("login");
    }
  }

  const change = (to: typeof mode) => () => {
    setMode(to);
    setError("");
  };

  return (
    <main className="shell login">
      <Boat mood={code ? "happy" : "idle"} charge={0} beat={0} />
      <h1 className="wordmark">Coracle</h1>
      <Panel tone={code ? "amber" : ""}>
        {code ? (
          <form onSubmit={enter}>
            <h2>Keep your recovery code</h2>
            <p>
              It's the only way back in if you forget your password, because Coracle doesn't have your email address. It won't be shown again
              {lost && ", and your old one no longer works"}.
            </p>
            <CodeCard {...code} />
            <label className="pick">
              <input type="checkbox" required />
              <span>I've saved it somewhere safe</span>
            </label>
            <Button type="submit" className="primary wide">
              Come aboard
            </Button>
          </form>
        ) : (
          <form onSubmit={submit}>
            <h2>{isNew ? "Create an account" : lost ? "Forgot your password" : "Log in"}</h2>
            <label>
              Username {isNew && <small>3 to 30 letters, digits, - or _. It needn't be your real name</small>}
              <input
                name="username"
                required
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                {...(isNew && { minLength: 3, maxLength: 30, pattern: "[A-Za-z0-9_\\-]+", title: "Letters, digits, - and _ only" })}
              />
            </label>
            {lost && (
              <label>
                Recovery code <small>You were given it when you made your account</small>
                <input name="recovery" required autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={100} />
              </label>
            )}
            <label>
              {lost ? "New password" : "Password"} {(isNew || lost) && <small>8 characters or more</small>}
              <input type="password" name="password" required minLength={isNew || lost ? 8 : 1} maxLength={128} autoComplete={isNew || lost ? "new-password" : "current-password"} />
            </label>
            {isNew && signups === "code" && (
              <label>
                Invite code
                <input name="code" required autoComplete="off" />
              </label>
            )}
            {error && <p className="error">{error}</p>}
            <Button type="submit" className="primary wide" disabled={busy}>
              {isNew ? "Create account" : lost ? "Set new password" : "Log in"}
            </Button>
            {mode !== "login" ? (
              <Button className="quiet" onClick={change("login")}>
                Back to log in
              </Button>
            ) : (
              <>
                {signups !== "closed" && (
                  <Button className="quiet" onClick={change("register")}>
                    New here? Create an account
                  </Button>
                )}
                <Button className="quiet" onClick={change("recover")}>
                  Forgot your password?
                </Button>
              </>
            )}
          </form>
        )}
      </Panel>
      <p className="center row login-links">
        <GithubLink />
        <YouTubeLink />
        <KofiLink />
        <BugLink />
        <a href="#/privacy">Privacy</a>
      </p>
      <Reef />
    </main>
  );
}
