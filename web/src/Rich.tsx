// Translated text with a tag or two inside it: <Rich text="How many <b>new</b> cards?" />
import { Fragment, type ReactNode } from "react";
import { t } from "./i18n.ts";

type Props = { text: string; values?: Record<string, string | number>; tags?: Record<string, (inside: string) => ReactNode> };
const PLAIN: NonNullable<Props["tags"]> = { b: (s) => <b>{s}</b>, strong: (s) => <strong>{s}</strong> };

export function Rich({ text, values, tags = {} }: Props) {
  const all = { ...PLAIN, ...tags };
  const parts = t(text, values).split(/<(\w+)>(.*?)<\/\1>/gs); // text, tag, inside, text, tag, inside...
  return (
    <>
      {parts.map((part, i) => (i % 3 === 0 ? part : i % 3 === 1 ? <Fragment key={i}>{all[part]?.(parts[i + 1]!)}</Fragment> : null))}
    </>
  );
}
