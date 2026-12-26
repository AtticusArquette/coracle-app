// The log: how much you study, how well it sticks, and what's coming.
import { useEffect, useState } from "react";
import { api, type Stats as Data } from "./api";
import { ChargeBar, Gauge, Panel } from "./hud";

const day = (iso: string, options: Intl.DateTimeFormatOptions) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", options);

function Heatmap({ history }: { history: NonNullable<Data["history"]> }) {
  const most = Math.max(1, ...history.map((d) => d.reviews));
  // Weeks run down the columns, Monday first, so pad the first one.
  const pad = (new Date(`${history[0]!.date}T12:00:00`).getDay() + 6) % 7;
  return (
    <div className="heat" role="img" aria-label={`Reviews per day over ${history.length} days. Busiest day: ${most}.`}>
      {Array.from({ length: pad }, (_, i) => (
        <i key={`pad${i}`} className="blank" />
      ))}
      {history.map((d) => (
        <i
          key={d.date}
          data-level={d.reviews ? Math.ceil((d.reviews / most) * 4) : 0}
          title={`${day(d.date, { weekday: "short", day: "numeric", month: "short" })}: ${d.reviews} reviews`}
        />
      ))}
    </div>
  );
}

export function Stats({ go }: { go: (to: string) => void }) {
  const [stats, setStats] = useState<Data | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api.stats().then(setStats, (e: Error) => setError(e.message));
  }, []);
  if (!stats) return <p className="muted">{error || "Loading…"}</p>;
  const { stages, history, forecast, hardest, decks, retention_30d: retention } = stats;
  const busiest = Math.max(1, ...(forecast ?? []).map((d) => d.due));

  return (
    <>
      <h1>Log</h1>
      <div className="gauges">
        <Gauge value={stats.streak_days / 7} label={`${stats.streak_days} day streak`} tone="amber" segments={7}>
          <strong>{stats.streak_days}</strong>
          <small>day streak</small>
        </Gauge>
        <Gauge value={retention ?? 0} label="Remembered in the last 30 days" tone="lime">
          <strong>{retention == null ? "–" : `${Math.round(retention * 100)}%`}</strong>
          <small>remembered</small>
        </Gauge>
        <Gauge
          value={stages ? stages.mature / Math.max(1, stages.new + stages.learning + stages.young + stages.mature) : 0}
          label="Cards in long-term memory"
        >
          <strong>{stages?.mature ?? 0}</strong>
          <small>long-term</small>
        </Gauge>
        <dl className="figures">
          <div>
            <dt>Today</dt>
            <dd>
              {stats.reviewed_today} cards, {stats.minutes_today ?? 0} min
            </dd>
          </div>
          <div>
            <dt>All time</dt>
            <dd>{stats.total_reviews} reviews</dd>
          </div>
          {stages && (
            <div>
              <dt>Cards</dt>
              <dd>
                {stages.new} new, {stages.learning} learning, {stages.young} young, {stages.mature} long-term
              </dd>
            </div>
          )}
        </dl>
      </div>
      <p className="muted">
        {retention == null
          ? "“Remembered” fills in once cards start coming back after a day or more."
          : "“Remembered” covers cards that came back after at least a day, over the last 30 days."}
      </p>

      {history && (
        <Panel>
          <h2>Last six months</h2>
          <Heatmap history={history} />
        </Panel>
      )}
      {forecast && (
        <Panel>
          <h2>Coming back in the next two weeks</h2>
          <ol className="forecast">
            {forecast.map((d, i) => (
              <li key={d.date} title={day(d.date, { weekday: "long", day: "numeric", month: "long" })}>
                <span>{d.due || ""}</span>
                <i style={{ height: `${(d.due / busiest) * 100}%` }} />
                <small>{i === 0 ? "now" : day(d.date, { weekday: "narrow" })}</small>
              </li>
            ))}
          </ol>
          <p className="muted">Without the new cards you'll start on the way.</p>
        </Panel>
      )}
      {decks && decks.length > 0 && (
        <Panel>
          <h2>Decks</h2>
          <ul className="progress">
            {decks.map((d) => (
              <li key={d.id}>
                <button className="link" onClick={() => go(`/deck/${d.id}`)}>
                  {d.name}
                </button>
                <ChargeBar value={d.seen} max={d.cards} label={`${d.seen} of ${d.cards} started`} cells={20} />
                <span className="muted">
                  {d.seen}/{d.cards} started, {d.mature} long-term
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {hardest && hardest.length > 0 && (
        <Panel tone="coral">
          <h2>Cards that keep slipping</h2>
          <p className="muted">Usually the card's fault: split it, or make the question more specific.</p>
          <ul className="slips">
            {hardest.map((c) => (
              <li key={c.id}>
                <button className="link" onClick={() => go(`/deck/${c.deck_id}`)}>
                  {c.front.replaceAll("`", "")}
                </button>
                <span className="muted">
                  {c.deck}, forgotten {c.lapses}×
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}
