// A dialog for writing or changing one card.
import { type FormEvent, useEffect, useRef, useState } from "react";
import type { Card, CardFields, CheckMode } from "./api";
import { Button } from "./hud";
import { t } from "./i18n.ts";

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
    if (check_mode && !answers.trim()) return setError(t("A typed card needs at least one accepted answer."));
    try {
      await onSave({ front, back, tag: tag.trim(), answers: check_mode ? answers.trim() : "", check_mode, level, objective: level ? objective : "" });
      if (!card) setFields({ ...EMPTY, tag, check_mode, level, objective }); // ready for the next one
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Couldn't save the card"));
    }
  }

  return (
    <dialog ref={dialog} className="dialog" onClose={onClose}>
      <form onSubmit={submit}>
        <h2>{card ? t("Edit card") : t("New card")}</h2>
        <label>
          {t("Question")}
          <textarea required maxLength={2000} rows={2} value={fields.front} onChange={(e) => set({ front: e.target.value })} />
        </label>
        <label>
          {t("How you answer")}
          <select value={fields.check_mode} onChange={(e) => set({ check_mode: e.target.value as CheckMode })}>
            <option value="">{t("Think, then flip the card")}</option>
            <option value="match">{t("Type it: compared with the accepted answers")}</option>
            <option value="run">{t("Type a Bash command: run, and judged by its result")}</option>
          </select>
        </label>
        {fields.check_mode && (
          <label>
            {t("Accepted answers, one per line")}
            <textarea className="mono" rows={2} maxLength={2000} value={fields.answers} onChange={(e) => set({ answers: e.target.value })} />
          </label>
        )}
        <label>
          {fields.check_mode ? t("Explanation") : t("Answer")} <small>{t("**bold**, `code`, lists and ``` blocks work")}</small>
          <textarea required maxLength={5000} rows={5} value={fields.back} onChange={(e) => set({ back: e.target.value })} />
        </label>
        <label>
          {t("Topic")} <small>{t("optional")}</small>
          <input maxLength={100} list="tags" value={fields.tag} onChange={(e) => set({ tag: e.target.value })} />
        </label>
        <label>
          {t("Level")} <small>{t("optional")}</small>
          <select value={fields.level} onChange={(e) => set({ level: Number(e.target.value) })}>
            <option value={0}>{t("None")}</option>
            <option value={1}>1</option>
            <option value={2}>2</option>
            <option value={3}>3</option>
          </select>
        </label>
        <datalist id="tags">
          {tags.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        {error && <p className="error">{error}</p>}
        <div className="row">
          <Button type="submit" className="primary">
            {card ? t("Save") : t("Add card")}
          </Button>
          <Button onClick={() => dialog.current?.close()}>{card ? t("Cancel") : t("Finished")}</Button>
        </div>
      </form>
    </dialog>
  );
}
