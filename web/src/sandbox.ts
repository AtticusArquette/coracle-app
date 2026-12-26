// The practice terminal: a real Bash interpreter (just-bash) over files that exist only in
// this tab's memory. Nothing here can touch the server or your computer.
import { Bash } from "just-bash";
import { FILES, HOME } from "./fixtures.ts";
import { matches } from "./match.ts";
import { EXTRA_FILES, type Job, type Section } from "./practice/jobs.ts";
import { World } from "./practice/world.ts";

export type Output = { stdout: string; stderr: string; exitCode: number };

// Enough for any drill; low enough that `while true; do :; done` stops quickly.
const LIMITS = { maxCommandCount: 20_000, maxLoopIterations: 20_000, maxCallDepth: 200 };

function newBash(world?: World): Bash {
  const files = Object.fromEntries(Object.entries(FILES).map(([name, text]) => [`${HOME}/${name}`, text]));
  return new Bash({
    // The drills run on the plain files; only the terminal has the practice tools.
    files: world ? { ...files, ...EXTRA_FILES } : files,
    customCommands: world?.commands() ?? [],
    cwd: HOME,
    env: { HOME, USER: "user", PATH: "/usr/bin:/bin" },
    executionLimits: LIMITS,
  });
}

async function run(bash: Bash, command: string, options = {}) {
  try {
    return await bash.exec(command, options);
  } catch (err) {
    // The interpreter throws for a few things a shell would only complain about.
    return { stdout: "", stderr: `bash: ${err instanceof Error ? err.message : err}\n`, exitCode: 2, env: {} };
  }
}

/** A shell that remembers its folder and variables between commands, like a real one. */
export class Shell {
  private world = new World();
  private bash = newBash(this.world);
  private env: Record<string, string> = {};
  cwd: string;

  constructor(section?: Section, job?: Job) {
    this.cwd = section?.cwd ?? HOME;
    job?.setup?.(this.world);
  }

  /** Did that command finish this step of a job? */
  async finished(step: Job["steps"][number], command: string, result: Output): Promise<boolean> {
    const read = async (path: string) => {
      const full = this.bash.fs.resolvePath(this.cwd, path);
      return (await this.bash.fs.exists(full)) ? this.bash.fs.readFile(full) : undefined;
    };
    return step.done({ command, exitCode: result.exitCode, stdout: result.stdout, world: this.world, read });
  }

  async exec(command: string): Promise<Output> {
    const result = await run(this.bash, command, { cwd: this.cwd, env: this.env });
    const env = result.env as Record<string, string>;
    if (env.PWD) {
      this.cwd = env.PWD;
      this.env = { ...env };
    }
    return result;
  }

  /** What Tab could complete the last word to. */
  complete(line: string): { from: number; options: string[] } {
    const from = line.search(/[^\s|;&<>]*$/);
    const word = line.slice(from);
    const slash = word.lastIndexOf("/") + 1;
    const typedFolder = word.slice(0, slash);
    const folder = this.bash.fs.resolvePath(this.cwd, typedFolder.replace(/^~(?=\/)/, HOME) || ".");
    const prefix = folder === "/" ? "/" : `${folder}/`;
    const names = new Set<string>();
    for (const path of this.bash.fs.getAllPaths()) {
      if (!path.startsWith(prefix)) continue;
      const [name, ...rest] = path.slice(prefix.length).split("/");
      if (name) names.add(name + (rest.length ? "/" : ""));
    }
    const start = word.slice(slash);
    const options = [...names]
      .filter((n) => n.startsWith(start) && (start.startsWith(".") || !n.startsWith(".")))
      .filter((n) => !names.has(`${n}/`)) // "scripts" and "scripts/" are the same folder
      .sort()
      .map((n) => typedFolder + n);
    return { from, options };
  }
}

/** Everything a command left behind: what it printed, and every file afterwards. */
async function outcome(command: string) {
  const bash = newBash();
  const result = await run(bash, command);
  const files: string[] = [];
  for (const path of bash.fs.getAllPaths().filter((p) => p.startsWith(HOME)).sort()) {
    const stat = await bash.fs.stat(path);
    const text = stat.isDirectory ? "" : await bash.fs.readFile(path);
    files.push(`${path} ${stat.mode.toString(8)} ${text}`);
  }
  return { result, files: files.join("\n") };
}

const tidy = (text: string) =>
  text
    .trimEnd()
    .split("\n")
    .map((l) => l.trimEnd())
    .join("\n");

/**
 * Runs what you typed on a fresh copy of the files, and compares the result with what each
 * accepted answer gives. Any command that ends in the same place counts, however it's written.
 */
export async function checkByRunning(command: string, answers: string[]): Promise<Output & { correct: boolean }> {
  const mine = await outcome(command);
  let correct = false;
  for (const answer of answers) {
    const wanted = await outcome(answer);
    if (wanted.result.stderr) continue; // this interpreter can't run it, so it proves nothing
    correct ||=
      mine.result.exitCode === wanted.result.exitCode &&
      tidy(mine.result.stdout) === tidy(wanted.result.stdout) &&
      mine.files === wanted.files;
  }
  const { stdout, stderr, exitCode } = mine.result;
  if (!correct && matches(command, answers)) {
    // A right answer that uses an option this interpreter doesn't have, such as cp -a.
    return { stdout: "(right, though this practice shell can't run that option)\n", stderr: "", exitCode: 0, correct: true };
  }
  return { stdout, stderr, exitCode, correct };
}
