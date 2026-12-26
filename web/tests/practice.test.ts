// The terminal's sections: every example works, and every job can be finished as written.
import assert from "node:assert/strict";
import { test } from "node:test";
import { SECTIONS } from "../src/practice/jobs.ts";
import { Shell } from "../src/sandbox.ts";

for (const section of SECTIONS) {
  test(`${section.name}: the examples work, in order`, async () => {
    const shell = new Shell(section);
    for (const { command } of section.examples) {
      const result = await shell.exec(command);
      assert.equal(result.stderr, "", `${command}\n${result.stderr}`);
      assert.ok(result.stdout.trim(), `${command} printed nothing`);
    }
  });

  for (const job of section.jobs) {
    test(`${section.name}: ${job.title}`, async () => {
      const shell = new Shell(section, job);
      for (const step of job.steps) {
        const nothing = await shell.exec("true");
        assert.equal(await shell.finished(step, "true", nothing), false, `done before you start: ${step.goal}`);
        const result = await shell.exec(step.answer);
        assert.ok(await shell.finished(step, step.answer, result), `${step.answer}\n${result.stdout}${result.stderr}`);
      }
    });
  }
}

const out = async (section: string, ...commands: string[]) => {
  const shell = new Shell(SECTIONS.find((s) => s.id === section));
  let last = { stdout: "", stderr: "", exitCode: 0 };
  for (const command of commands) last = await shell.exec(command);
  return last;
};

test("mistakes get the answer the real tool would give", async () => {
  assert.match((await out("terraform", "terraform plan")).stderr, /terraform init/);
  assert.match((await out("terraform", "terraform init", "terraform apply")).stderr, /-auto-approve/);
  assert.match((await out("kubernetes", "kubectl drain worker-1")).stderr, /--ignore-daemonsets/);
  assert.match((await out("kubernetes", "kubectl get pods")).stderr, /No resources found in default/);
  assert.match((await out("docker", "docker run -d -p 8080:80 nginx:1.29")).stderr, /port is already allocated/);
  assert.match((await out("docker", "docker rm web")).stderr, /container is running/);
  assert.match((await out("aws", "aws s3 ls s3://nope")).stderr, /NoSuchBucket/);
  assert.match((await out("bash", "curl https://example.com")).stderr, /no network/);
});

test("a saved plan goes stale when something changes", async () => {
  const result = await out("terraform", "terraform init", "terraform plan -out p", "sed -i 's/t3.small/t3.large/' main.tf", "terraform apply p");
  assert.match(result.stderr, /stale/);
});

test("changing the AMI replaces the server", async () => {
  const result = await out("terraform", "terraform init", "terraform apply -auto-approve", "sed -i 's/ami-0abc1234/ami-0def5678/' main.tf", "terraform plan");
  assert.match(result.stdout, /forces replacement/);
  assert.match(result.stdout, /1 to add, 0 to change, 1 to destroy/);
});
