// A dialog for writing or changing one card.
import { type FormEvent, useEffect, useRef, useState } from "react";
import type { Card, CardFields, CheckMode } from "./api";
import { Button } from "./hud";

const EMPTY: CardFields = { front: "", back: "", tag: "", answers: "", check_mode: "", level: 0, objective: "" };

export function CardEditor(props: { card?: Card; tags?: string[]; onSave: (c: CardFields) => Promise<void>; onClose: () => void }) {
  const { card, tags = [], onSave, onClose } = props;
  const [fields, setFields] = useState<CardFields>(card ?? EMPTY);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const set = (changes: Partial<CardFields>) => setFields((f) => ({ ...f, ...changes }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const { front, back, tag, answers, check_mode, level, objective } = fields;
    if (check_mode && !answers.trim()) return setError("A typed card needs at least one accepted answer.");
    try {
      await onSave({ front, back, tag: tag.trim(), answers: check_mode ? answers.trim() : "", check_mode, level, objective: level ? objective : "" });
      if (!card) setFields({ ...EMPTY, tag, check_mode, level, objective }); // ready for the next one
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the card");
    }
  }

  return (
    <dialog ref={dialog} className="dialog" onClose={onClose}>
      <form onSubmit={submit}>
        <h2>{card ? "Edit card" : "New card"}</h2>
        <label>
          Question
          <textarea required maxLength={2000} rows={2} value={fields.front} onChange={(e) => set({ front: e.target.value })} />
        </label>
        <label>
          How you answer
          <select value={fields.check_mode} onChange={(e) => set({ check_mode: e.target.value as CheckMode })}>
            <option value="">Think, then flip the card</option>
            <option value="match">Type it: compared with the accepted answers</option>
            <option value="run">Type a Bash command: run, and judged by its result</option>
          </select>
        </label>
        {fields.check_mode && (
          <label>
            Accepted answers, one per line
            <textarea className="mono" rows={2} maxLength={2000} value={fields.answers} onChange={(e) => set({ answers: e.target.value })} />
          </label>
        )}
        <label>
          {fields.check_mode ? "Explanation" : "Answer"} <small>**bold**, `code`, lists and ``` blocks work</small>
          <textarea required maxLength={5000} rows={5} value={fields.back} onChange={(e) => set({ back: e.target.value })} />
        </label>
        <label>
          Topic <small>optional</small>
          <input maxLength={100} list="tags" value={fields.tag} onChange={(e) => set({ tag: e.target.value })} />
        </label>
        <label>
          Level <small>optional</small>
          <select value={fields.level} onChange={(e) => set({ level: Number(e.target.value) })}>
            <option value={0}>None</option>
            <option value={1}>1</option>
            <option value={2}>2</option>
            <option value={3}>3</option>
          </select>
        </label>
        <datalist id="tags">
          {tags.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
        {error && <p className="error">{error}</p>}
        <div className="row">
          <Button type="submit" className="primary">
            {card ? "Save" : "Add card"}
          </Button>
          <Button onClick={() => dialog.current?.close()}>{card ? "Cancel" : "Finished"}</Button>
        </div>
      </form>
    </dialog>
  );
}
