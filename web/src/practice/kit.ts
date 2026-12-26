// Shared pieces for the practice tools. Each tool is a small imitation: it keeps some state,
// answers in the real tool's words, and says so plainly when it can't do something.
export type Reply = { stdout: string; stderr: string; exitCode: number };
export type Files = {
  read: (path: string) => Promise<string | undefined>;
  write: (path: string, text: string) => Promise<void>;
  list: (folder: string) => string[];
};
export type Tool = (args: string[], files: Files, input: string) => Reply | Promise<Reply>;

export const ok = (text = ""): Reply => ({ stdout: text && !text.endsWith("\n") ? `${text}\n` : text, stderr: "", exitCode: 0 });
export const fail = (text: string, exitCode = 1): Reply => ({ stdout: "", stderr: `${text}\n`, exitCode });
export const cannot = (what: string) => fail(`practice terminal: ${what}`, 2);

/** Splits arguments into words and flags. `takes` lists the flags that are followed by a value. */
export function parse(args: string[], takes: string[] = []): { words: string[]; flags: Map<string, string>; rest: string[] } {
  const words: string[] = [];
  const flags = new Map<string, string>();
  const cut = args.indexOf("--");
  const own = cut < 0 ? args : args.slice(0, cut);
  for (let i = 0; i < own.length; i++) {
    const arg = own[i]!;
    if (!arg.startsWith("-") || arg === "-") words.push(arg);
    else {
      const [name, ...value] = arg.replace(/^--?/, "").split("=");
      const key = value.length ? value.join("=") : takes.includes(name!) ? (own[++i] ?? "") : "true";
      flags.set(name!, flags.has(name!) ? `${flags.get(name!)}\n${key}` : key);
    }
  }
  return { words, flags, rest: cut < 0 ? [] : args.slice(cut + 1) };
}

export const pick = (flags: Map<string, string>, ...names: string[]) => names.map((n) => flags.get(n)).find((v) => v !== undefined);

/** Columns lined up the way kubectl and docker print them. */
export function table(rows: (string | number)[][], gap = 3): string {
  const widths = rows[0]!.map((_, i) => Math.max(...rows.map((r) => String(r[i] ?? "").length)));
  return rows.map((r) => r.map((c, i) => (i === r.length - 1 ? String(c) : String(c).padEnd(widths[i]! + gap))).join("").trimEnd()).join("\n");
}

export const json = (value: unknown) => ok(JSON.stringify(value, null, 4));
