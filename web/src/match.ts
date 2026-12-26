// Checking typed answers that can't be run here (kubectl, terraform, PromQL...) by comparing
// the text, while forgiving differences that don't change the meaning.

function tokens(command: string): string[] {
  return command
    .trim()
    .replaceAll(/[\u2018\u2019]/g, "'") // phones like to type curly quotes
    .replaceAll(/[\u201c\u201d]/g, '"')
    .replaceAll(/(\s--[\w-]+)=/g, "$1 ") // --name=x and --name x are the same
    .split(/\s+/)
    .map((t) => t.replace(/^(["'])([^"'\s]*)\1$/, "$2")); // "web" and web, if one plain word
}

/** The words whose order matters: not flags, and not the word straight after a flag. */
const positional = (words: string[]) => words.filter((w, i) => !w.startsWith("-") && !words[i - 1]?.startsWith("-"));

const same = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

export function matches(typed: string, answers: string[]): boolean {
  const mine = tokens(typed);
  // For code and PromQL, spacing doesn't matter at all: sum by(x) (y) and sum by (x)(y).
  const squash = (s: string) => tokens(s).join("").replaceAll('"', "'");
  return answers.some((answer) => {
    const theirs = tokens(answer);
    return (
      squash(typed) === squash(answer) ||
      // The same words, with flags allowed in any order: `-n web get pods`, `get pods -n web`.
      (same([...mine].sort(), [...theirs].sort()) && same(positional(mine), positional(theirs)))
    );
  });
}
