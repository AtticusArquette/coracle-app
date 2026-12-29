// Study settings, sound, the Claude connector, and your account.
import { type FormEvent, type ReactNode, useCallback, useEffect, useState } from "react";
import { api, type ApiKey, type Settings, type User } from "./api";
import { download } from "./download";
import { blip, BugLink, Button, CodeCard, GithubLink, KofiLink, LanguageSwitch, logOut, Panel, setSound, soundOn, YouTubeLink } from "./hud";
import { locale, t } from "./i18n.ts";
import { Rich } from "./Rich";

function Section({ title, children, run }: { title: string; children: (act: (a: () => Promise<string>) => void) => ReactNode; run?: string }) {
  const [message, setMessage] = useState(run ?? "");
  const [failed, setFailed] = useState(false);
  const act = (action: () => Promise<string>) => {
    action().then(
      (m) => (setFailed(false), setMessage(m)),
      (e: Error) => (setFailed(true), setMessage(e.message)),
    );
  };
  return (
    <Panel>
      <h2>{title}</h2>
      {children(act)}
      {message && <p className={failed ? "error" : "ok"}>{message}</p>}
    </Panel>
  );
}

export function SettingsPage({ user, setUser }: { user: User; setUser: (u: User | null) => void }) {
  const [sound, setSoundState] = useState(soundOn);
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [recovery, setRecovery] = useState("");
  const [newKey, setNewKey] = useState("");
  const [version, setVersion] = useState("");
  const zones = Intl.supportedValuesOf("timeZone");

  const loadKeys = useCallback(() => api.keys().then(setKeys), []);
  useEffect(() => {
    if (!user.guest) loadKeys().catch(() => {});
    api.version().then((v) => setVersion(`Coracle ${v.version}`), () => {});
  }, [loadKeys, user.guest]);

  const save = (changes: Partial<Settings>) => async () => {
    setUser(await api.settings(changes));
    return t("Saved.");
  };
  const connect = `claude mcp add --transport http coracle ${location.origin}/mcp --header "Authorization: Bearer ${newKey || "YOUR_KEY"}"`;

  return (
    <>
      <h1>{t("Settings")}</h1>
      <LanguageSwitch />
      <Section title={t("You")}>
        {(act) => (
          <label className="inline">
            {t("Display name")}
            <input
              maxLength={40}
              defaultValue={user.name}
              placeholder={user.guest ? t("Guest") : user.username.split("@")[0]}
              onBlur={(e) => {
                const wanted = e.target.value.trim();
                if (wanted !== user.name) act(save({ name: wanted }));
              }}
            />
            <small>{t("Shown next to the badges you earn.")}</small>
          </label>
        )}
      </Section>
      <Section title={t("Studying")}>
        {(act) => (
          <>
            <label className="inline">
              {t("New cards a day")}
              <input
                type="number"
                min={0}
                max={500}
                defaultValue={user.new_per_day}
                onBlur={(e) => {
                  const wanted = e.target.valueAsNumber;
                  if (wanted !== user.new_per_day) act(save({ new_per_day: wanted }));
                }}
              />
              <small>{t("Each one brings several reviews over the next weeks. Expect 20 a day to settle at around half an hour.")}</small>
            </label>
            <label className="inline">
              {t("Aim to remember")}
              <select value={user.desired_retention} onChange={(e) => act(save({ desired_retention: Number(e.target.value) }))}>
                {[0.8, 0.85, 0.9, 0.93, 0.95].map((r) => (
                  <option key={r} value={r}>
                    {Math.round(r * 100)}%
                  </option>
                ))}
              </select>
              <small>{t("Higher means more reviews. 90% suits most people. FSRS only.")}</small>
            </label>
            <label className="inline">
              {t("Scheduler")}
              <select value={user.scheduler} onChange={(e) => act(save({ scheduler: e.target.value as Settings["scheduler"] }))}>
                <option value="fsrs">{t("FSRS (models your memory)")}</option>
                <option value="sm2">{t("SM-2 (the 1987 classic)")}</option>
              </select>
              <small>{t("You can switch at any time; cards keep their place.")}</small>
            </label>
            <label className="inline">
              {t("Time zone")}
              <select value={user.timezone} onChange={(e) => act(save({ timezone: e.target.value }))}>
                {[...new Set([user.timezone, ...zones])].map((z) => (
                  <option key={z}>{z}</option>
                ))}
              </select>
              <small>{t("Your day starts at 4 am, so a late night counts as one day.")}</small>
            </label>
            <label className="inline">
              {t("Sounds")}
              <input
                type="checkbox"
                checked={sound}
                onChange={(e) => {
                  setSound(e.target.checked);
                  setSoundState(e.target.checked);
                  blip(440, 660);
                }}
              />
            </label>
          </>
        )}
      </Section>

      {!user.guest && (
        <>
      <Section title={t("Connect Claude")}>
        {(act) => (
          <>
            <p>
              {t("Lets Claude add cards to your decks and quiz you, with every answer going into your schedule. Make a key, then run this where Claude Code is installed:")}
            </p>
            <pre className="copy">{connect}</pre>
            <div className="row">
              <Button
                className="primary"
                onClick={() =>
                  act(async () => {
                    setNewKey((await api.createKey(`Claude, ${new Date().toLocaleDateString(locale())}`)).key);
                    await loadKeys();
                    return t("Key made, and filled in above. Copy the command now: the key is not shown again.");
                  })
                }
              >
                {t("Make a key")}
              </Button>
              <Button onClick={() => act(() => navigator.clipboard.writeText(connect).then(() => t("Copied.")))}>{t("Copy command")}</Button>
            </div>
            {keys.length > 0 && (
              <ul className="slips">
                {keys.map((k) => (
                  <li key={k.id}>
                    <span>
                      <code>{k.prefix}…</code> {k.name}
                    </span>
                    <span className="muted">{k.last_used_at ? t("used {time}", { time: new Date(k.last_used_at).toLocaleString(locale()) }) : t("never used")}</span>
                    <Button
                      className="quiet danger"
                      onClick={() =>
                        act(async () => {
                          await api.revokeKey(k.id);
                          await loadKeys();
                          return t("Key revoked.");
                        })
                      }
                    >
                      {t("Revoke")}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <p className="muted">
              {t("The Claude website and phone app connect from Anthropic's servers, so they need Coracle to be on a public address first.")}
            </p>
          </>
        )}
      </Section>

      <Section title={t("Username")}>
        {(act) => (
          <form
            onSubmit={(e: FormEvent<HTMLFormElement>) => {
              e.preventDefault();
              const form = e.currentTarget;
              const data = new FormData(form);
              act(async () => {
                setUser(await api.changeUsername(String(data.get("username")).trim(), String(data.get("password"))));
                form.reset();
                return t("Username changed. Use the new one next time you log in.");
              });
            }}
          >
            <p>
              <Rich text="You log in as <strong>{name}</strong>." values={{ name: user.username }} />
              {user.username.includes("@") && ` ${t("Coracle no longer needs your email address. Pick a username below and it's gone.")}`}
            </p>
            <label className="inline">
              {t("New username")}
              <input name="username" required minLength={3} maxLength={30} pattern="[A-Za-z0-9_\-]+" title={t("Letters, digits, - and _ only")} autoComplete="off" autoCapitalize="none" spellCheck={false} />
            </label>
            <label className="inline">
              {t("Password")}
              <input type="password" name="password" required autoComplete="current-password" />
            </label>
            <Button type="submit">{t("Change username")}</Button>
          </form>
        )}
      </Section>

      <Section title={t("Recovery code")}>
        {(act) => (
          <form
            onSubmit={(e: FormEvent<HTMLFormElement>) => {
              e.preventDefault();
              const form = e.currentTarget;
              act(async () => {
                setRecovery(await api.newRecoveryCode(String(new FormData(form).get("password"))));
                form.reset();
                setUser(await api.me());
                return t("Keep this somewhere safe. It won't be shown again.");
              });
            }}
          >
            <p>
              {user.has_recovery_code
                ? t("You have one. If you've lost it, make another: the old one stops working.")
                : t("You don't have one yet. It's the only way back in if you forget your password.")}
            </p>
            {recovery && <CodeCard code={recovery} username={user.username} />}
            <label className="inline">
              {t("Password")}
              <input type="password" name="password" required autoComplete="current-password" />
            </label>
            <Button type="submit">{t("Make a recovery code")}</Button>
          </form>
        )}
      </Section>

      <Section title={t("Password")}>
        {(act) => (
          <form
            onSubmit={(e: FormEvent<HTMLFormElement>) => {
              e.preventDefault();
              const form = e.currentTarget;
              const data = new FormData(form);
              act(async () => {
                await api.changePassword(String(data.get("current")), String(data.get("new")));
                form.reset();
                return t("Password changed. Other devices have been logged out.");
              });
            }}
          >
            <input name="username" autoComplete="username" value={user.username} readOnly hidden />
            <label className="inline">
              {t("Current")}
              <input type="password" name="current" required autoComplete="current-password" />
            </label>
            <label className="inline">
              {t("New")} <input type="password" name="new" required minLength={8} maxLength={128} autoComplete="new-password" />
            </label>
            <Button type="submit">{t("Change password")}</Button>
          </form>
        )}
      </Section>
        </>
      )}

      <Panel>
        <h2>{t("Support Coracle")}</h2>
        <p>{t("Coracle is free. If it helps you, you can buy its maker a coffee.")}</p>
        <div className="row">
          <GithubLink />
          <YouTubeLink />
          <KofiLink />
          <BugLink />
        </div>
      </Panel>

      <Section title={t("Your data")}>
        {(act) => (
          <>
            <p className="muted">
              {user.guest ? t("Guest") : user.username}. {version}. <a href="#/privacy">{t("What Coracle keeps about you")}</a>
            </p>
            <div className="row">
              <Button
                onClick={() =>
                  act(async () => {
                    download("coracle-export.json", JSON.stringify(await api.exportAccount(), null, 2), "application/json");
                    return t("Downloaded.");
                  })
                }
              >
                {t("Download everything")}
              </Button>
              <Button
                onClick={() => logOut(user, setUser)}
              >
                {user.guest ? t("Delete it all and leave") : t("Log out")}
              </Button>
            </div>
            {!user.guest && (
            <form
              className="row"
              onSubmit={(e: FormEvent<HTMLFormElement>) => {
                e.preventDefault();
                const password = String(new FormData(e.currentTarget).get("password"));
                if (!window.confirm(t("Delete your account, decks and history? This can't be undone."))) return;
                act(async () => {
                  await api.deleteAccount(password);
                  setUser(null);
                  return t("Deleted.");
                });
              }}
            >
              <input type="password" name="password" required placeholder={t("Password, to delete your account")} autoComplete="current-password" aria-label={t("Password")} />
              <Button type="submit" className="danger">
                {t("Delete account")}
              </Button>
            </form>
            )}
          </>
        )}
      </Section>
    </>
  );
}
