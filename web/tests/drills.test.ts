// Every typed card in the library must be passable: each accepted answer is checked the same
// way yours would be. Run with `npm test`.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { matches } from "../src/match.ts";
import { checkByRunning, Shell } from "../src/sandbox.ts";

const library = new URL("../../api/app/library/", import.meta.url);
type Drill = { front: string; mode: string; answers: string[] };
const drills: Drill[] = [];
for (const file of readdirSync(library).filter((f) => f.endsWith(".md"))) {
  let current: Drill | undefined;
  for (const line of readFileSync(new URL(file, library), "utf8").split("\n")) {
    if (line.startsWith("**")) drills.push((current = { front: `${file}: ${line}`, mode: "", answers: [] }));
    const typed = line.match(/^(run)?\$ (.+)/);
    if (typed && current) {
      current.mode = typed[1] ? "run" : "match";
      current.answers.push(typed[2]!.trim());
    }
  }
}

for (const drill of drills.filter((d) => d.mode === "run")) {
  test(drill.front, async () => {
    const [first, ...others] = drill.answers;
    const result = await checkByRunning(first!, [first!]);
    assert.equal(result.stderr, "");
    assert.ok(result.correct, "running it twice gives different results");
    // Doing nothing must not pass, or the drill checks nothing.
    assert.equal((await checkByRunning("true", drill.answers)).correct, false);
    for (const other of others) {
      const alternative = await checkByRunning(other, drill.answers);
      assert.ok(alternative.correct && !alternative.stderr, `${other}: ${alternative.stderr}`);
    }
  });
}

test("matched answers accept themselves and refuse something else", () => {
  for (const drill of drills.filter((d) => d.mode === "match")) {
    for (const answer of drill.answers) assert.ok(matches(answer, drill.answers), answer);
    assert.equal(matches("echo hello", drill.answers), false, drill.front);
  }
});

test("a different command with the same result is accepted", async () => {
  assert.ok((await checkByRunning("awk '/ERROR/' app.log", ["grep ERROR app.log"])).correct);
  assert.ok((await checkByRunning("cat app.log | grep -c ERROR", ["grep -c ERROR app.log"])).correct);
  assert.equal((await checkByRunning("grep WARN app.log", ["grep ERROR app.log"])).correct, false);
});

test("order matters for arguments but not for flags", () => {
  assert.ok(matches("kubectl -n web get pods", ["kubectl get pods -n web"]));
  assert.ok(matches("terraform plan -out tfplan", ["terraform plan -out tfplan"]));
  assert.ok(matches("aws eks update-kubeconfig --name=lab", ["aws eks update-kubeconfig --name lab"]));
  assert.ok(matches("sum by(route)(rate(x[5m]))", ["sum by (route) (rate(x[5m]))"]));
  assert.equal(matches("docker tag b a", ["docker tag a b"]), false);
  assert.equal(matches("docker run nginx -d", ["docker run -d nginx"]), false);
});

test("the shell remembers its folder and variables, and completes names", async () => {
  const shell = new Shell();
  await shell.exec("cd scripts && x=5");
  assert.equal(shell.cwd, "/home/user/scripts");
  assert.equal((await shell.exec('echo "$x in $(pwd)"')).stdout, "5 in /home/user/scripts\n");
  assert.deepEqual(shell.complete("cat dep").options, ["deploy.sh"]);
  await shell.exec("cd ..");
  assert.deepEqual(shell.complete("cat scr").options, ["scripts/"]);
  assert.deepEqual(shell.complete("cat scripts/b").options, ["scripts/backup.sh"]);
});

test("a loop that never ends is stopped", async () => {
  const result = await new Shell().exec("while true; do :; done");
  assert.notEqual(result.exitCode, 0);
});
