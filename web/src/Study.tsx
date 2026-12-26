// The review session: see a card, answer, grade yourself, next.
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, type Counts, type Grade, type QueueCard, type Scope } from "./api";
import { CardEditor } from "./CardEditor";
import { blip, Boat, Button, ChargeBar, GradeOrbs, LimitNote, type Mood, Panel } from "./hud";
import { toneOf } from "./levels.ts";
import { Markdown } from "./Markdown";
import { TypedAnswer } from "./TypedAnswer";

type Props = { scope: Scope; practice?: "all" | "typed"; onExit: () => void };

const left = (c: Counts) => c.learning + c.due + c.new;

function speak(text: string, language: string) {
  speechSynthesis.cancel();
  const words = new SpeechSynthesisUtterance(text.replaceAll(/[`*]/g, ""));
  words.lang = language;
  speechSynthesis.speak(words);
}

export function Study({ scope, practice, onExit }: Props) {
  const [cards, setCards] = useState<QueueCard[] | null>(null);
  const [counts, setCounts] = useState<Counts>({ learning: 0, due: 0, new: 0, held_back: 0 });
  const [done, setDone] = useState(0);
  const [combo, setCombo] = useState(0);
  const [best, setBest] = useState(0);
  const [mood, setMood] = useState<Mood>("idle");
  const [shown, setShown] = useState(false);
  const [suggested, setSuggested] = useState<Grade>();
  const [turn, setTurn] = useState(0); // goes up with every card, so each starts afresh
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const startedAt = useRef(Date.now());
  const { deck_id, tag, level } = scope;

  const load = useCallback(async () => {
    if (practice) {
      return setCards(await api.practice({ deck_id, tag, level, typed: practice === "typed", limit: practice === "typed" ? 10 : 30 }));
    }
    const queue = await api.queue({ deck_id, tag, level });
    setCounts(queue.counts);
    setCards(queue.cards);
  }, [deck_id, tag, level, practice]);

  useEffect(() => {
    load().catch((e: Error) => setError(e.message));
  }, [load]);

  const card = cards?.[0];
  const typed = Boolean(card?.check_mode);

  const nextCard = useCallback(() => {
    setShown(false);
    setSuggested(undefined);
    setTurn((t) => t + 1);
    startedAt.current = Date.now();
  }, []);

  const reveal = useCallback(() => {
    if (!card || shown) return;
    setShown(true);
    if (card.check_mode) setSuggested(1); // asked to see it: that is a "forgot"
    if (card.language) speak(card.back, card.language);
  }, [card, shown]);

  const grade = useCallback(
    async (value: Grade) => {
      if (!card || !cards || busy || !shown) return;
      const knew = value > 1;
      const streak = knew ? combo + 1 : 0;
      const rest = cards.slice(1);
      setBusy(true);
      setError("");
      try {
        if (practice) {
          setCards(rest);
        } else {
          await api.grade(card.id, value, Math.min(Date.now() - startedAt.current, 600_000));
          // Ask again after every card: one you forgot has to come back this session.
          const queue = await api.queue({ deck_id, tag, level });
          const others = queue.cards.filter((c) => c.id !== card.id);
          setCards(others.length ? others : queue.cards);
          setCounts(queue.counts);
        }
        blip(...(knew ? [440, streak % 5 === 0 ? 880 : 660] : [220]));
        setMood(knew ? "happy" : "oops");
        setCombo(streak);
        setBest((b) => Math.max(b, streak));
        setDone((d) => d + 1);
        nextCard();
      } catch (e) {
        // The card stays where it is, so nothing is lost: grade it again.
        setError(e instanceof ApiError ? e.message : "Couldn't save that. Check the connection and grade it again.");
      } finally {
        setBusy(false);
      }
    },
    [card, cards, busy, shown, combo, practice, deck_id, tag, level, nextCard],
  );

  const undo = useCallback(async () => {
    if (busy || practice || done === 0) return;
    setBusy(true);
    try {
      const undone = await api.undo();
      const queue = await api.queue({ deck_id, tag, level }, 100);
      const first = queue.cards.find((c) => c.id === undone.id);
      setCards(first ? [first, ...queue.cards.filter((c) => c !== first)] : queue.cards);
      setCounts(queue.counts);
      setDone((d) => d - 1);
      setCombo(0);
      setMood("idle");
      nextCard();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't undo");
    } finally {
      setBusy(false);
    }
  }, [busy, practice, done, deck_id, tag, level, nextCard]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      if (editing || e.ctrlKey || e.metaKey || e.altKey || target.matches("input, textarea, select")) return;
      if (e.key === " " || e.key === "Enter") {
        // Space on a focused button should press that button, not flip the card.
        if (target.matches("button, a")) return;
        e.preventDefault();
        reveal();
      } else if (/^[1-4]$/.test(e.key)) void grade(Number(e.key) as Grade);
      else if (e.key === "u") void undo();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reveal, grade, undo, editing]);

  async function saveCard(changes: Parameters<typeof api.updateCard>[1]) {
    if (!card || !cards) return;
    const updated = await api.updateCard(card, changes);
    setEditing(false);
    if (updated.suspended) {
      setCards(cards.slice(1));
      nextCard();
      if (cards.length === 1) await load();
    } else {
      setCards([{ ...card, ...updated }, ...cards.slice(1)]);
    }
  }

  if (!cards) return <p className="muted">{error || "Launching…"}</p>;

  const total = practice ? done + cards.length : done + left(counts);

  if (!card) {
    const limited = !practice && counts.new === 0 && counts.held_back > 0;
    return (
      <Panel className="finish" tone="lime">
        <Boat mood={done ? "happy" : "idle"} charge={1} beat={done} />
        <h1>{done ? "Back in harbour" : practice ? "Nothing to practise" : "All clear"}</h1>
        <p>
          {done
            ? `${done} ${done === 1 ? "card" : "cards"} done${best > 2 ? `, with a best run of ${best}` : ""}.`
            : practice
              ? "Add a deck with some cards first."
              : limited
                ? "Your reviews are up to date."
                : "Nothing is due here. The next cards come back when you're about to forget them."}
        </p>
        {limited && <LimitNote waiting={counts.held_back} />}
        <div className="row center">
          <Button className="primary" onClick={onExit}>
            Done
          </Button>
          {!practice && done > 0 && <Button onClick={undo}>Undo last grade</Button>}
        </div>
        {error && <p className="error">{error}</p>}
      </Panel>
    );
  }

  return (
    <div className="study">
      <div className="study-top">
        <Button className="quiet" onClick={onExit}>
          End
        </Button>
        <ChargeBar value={done} max={total} label="Cards done this session" cells={20} />
        <span className="tally" aria-live="polite">
          {done}/{total}
        </span>
        <span className={`combo ${combo > 2 ? "lit" : ""}`} title="Cards in a row that you knew">
          ×{combo}
        </span>
      </div>

      <div className="deckside">
        <Boat mood={mood} charge={total ? done / total : 0} beat={done} />
        <Panel key={turn} className={`flash ${shown ? "open" : ""}`} tone={card.state === "new" ? "lime" : ""}>
          <div className="tags">
            <span>{card.deck_name}</span>
            {card.level > 0 && <span className={`chip lvl ${toneOf(card.level)}`}>Level {card.level}</span>}
            {card.tag && <span>{card.tag}</span>}
            {practice ? <span className="chip">practice</span> : card.state === "new" && <span className="chip">new</span>}
          </div>
          <div className="front">
            <Markdown text={card.front} />
          </div>
          {typed && (
            <TypedAnswer
              card={card}
              revealed={shown}
              onSolved={({ tries }) => {
                if (shown) return; // typed after seeing the answer: still a "forgot"
                setShown(true);
                setSuggested(tries > 3 ? 2 : 3);
              }}
            />
          )}
          {shown && (
            <div className="answer">
              {typed && (
                <pre className="accepted">
                  {card.answers
                    .split("\n")
                    .map((a) => `${a}`)
                    .join("\n")}
                </pre>
              )}
              <Markdown text={card.back} />
              {card.objective && <p className="muted objective">{card.objective}</p>}
              {card.language && (
                <Button className="quiet" onClick={() => speak(card.back, card.language)}>
                  Listen again
                </Button>
              )}
            </div>
          )}
          {!shown && (
            <div className="row">
              <Button className={typed ? "" : "primary wide"} onClick={reveal}>
                Show answer
              </Button>
            </div>
          )}
        </Panel>
      </div>

      {shown && practice && (
        <div className="row center">
          <Button className="primary" onClick={() => grade(suggested ?? 3)}>
            Next
          </Button>
        </div>
      )}
      {shown && !practice && <GradeOrbs previews={card.previews} suggested={suggested} disabled={busy} onGrade={grade} />}
      {error && <p className="error">{error}</p>}

      <div className="study-foot">
        <span className="keys">
          <kbd>space</kbd> show <kbd>1</kbd>–<kbd>4</kbd> grade <kbd>u</kbd> undo
        </span>
        {!practice && (
          <Button className="quiet" onClick={undo} disabled={done === 0 || busy}>
            Undo
          </Button>
        )}
        <Button className="quiet" onClick={() => setEditing(true)}>
          Edit card
        </Button>
        <Button className="quiet" onClick={() => saveCard({ suspended: true })} title="Keep it, but stop showing it">
          Set aside
        </Button>
      </div>
      {editing && <CardEditor card={card} onSave={saveCard} onClose={() => setEditing(false)} />}
    </div>
  );
}
