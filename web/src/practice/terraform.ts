// Terraform over the .tf files in the current folder. It reads simple `key = value` lines,
// keeps a state, and plans by comparing the code with what "really" exists.
import { cannot, fail, json, ok, parse, type Files, type Reply, type Tool } from "./kit.ts";

type Values = Record<string, string>;
type Config = { resources: Map<string, Values>; moved: [string, string][]; removed: string[]; imports: [string, string][]; outputs: Values; error?: string };
type Change = { address: string; kind: "create" | "update" | "replace" | "destroy" | "import"; lines: string[] };

// Changing one of these means a new resource, as with the real provider.
const REPLACES: Record<string, string[]> = { aws_s3_bucket: ["bucket"], aws_instance: ["ami", "subnet_id"], aws_security_group: ["name"], aws_ecr_repository: ["name"] };
const SIGN = { create: "+", update: "~", replace: "-/+", destroy: "-", import: "<=" };
const TAKES = ["out", "target", "replace", "var", "var-file", "chdir", "backend-config", "lock-timeout", "parallelism"];

export class Terraform {
  ready = false;
  state = new Map<string, Values>();
  saved = new Map<string, string>(); // plan file -> the plan it holds
  locked = "";
  /** Exists in the cloud, but Terraform has never heard of it. */
  unmanaged = new Map<string, Values>([["shop-uploads-2024", { type: "aws_s3_bucket", bucket: "shop-uploads-2024" }]]);

  tools(): Record<string, Tool> {
    return { terraform: (args, files) => this.run(args, files), tofu: (args, files) => this.run(args, files) };
  }

  /** Someone changes a setting by hand, in the console. */
  drift(address: string, key: string, value: string) {
    const values = this.state.get(address);
    if (values) values[`real:${key}`] = value;
  }

  private async config(files: Files): Promise<Config> {
    const out: Config = { resources: new Map(), moved: [], removed: [], imports: [], outputs: {} };
    for (const name of files.list(".").filter((f) => f.endsWith(".tf"))) {
      let depth = 0;
      let head = "";
      let values: Values = {};
      const lines = ((await files.read(name)) ?? "").split("\n");
      for (const [i, raw] of lines.entries()) {
        const line = raw.replace(/\s*(#|\/\/).*$/, "").trim();
        if (depth === 0 && line.endsWith("{")) [head, values] = [line.slice(0, -1).trim(), {}];
        else if (depth === 1 && /^[\w-]+\s*=/.test(line)) {
          const [key, ...value] = line.split("=");
          const text = value.join("=").trim();
          if ((text.match(/"/g) ?? []).length % 2) out.error = `Error: Invalid multi-line string\n\n  on ${name} line ${i + 1}`;
          values[key!.trim()] = text.replace(/^"|"$/g, "");
        }
        depth += (line.match(/[{[]/g) ?? []).length - (line.match(/[}\]]/g) ?? []).length;
        if (depth === 0 && head) {
          const [kind, type, label] = head.split(/\s+/).map((w) => w.replaceAll('"', ""));
          if (kind === "resource") {
            const address = `${type}.${label}`;
            if (out.resources.has(address)) out.error = `Error: Duplicate resource "${type}" configuration\n\n  on ${name} line ${i + 1}`;
            out.resources.set(address, values);
          }
          if (kind === "moved") out.moved.push([values.from ?? "", values.to ?? ""]);
          if (kind === "removed") out.removed.push(values.from ?? "");
          if (kind === "import") out.imports.push([values.to ?? "", values.id ?? ""]);
          if (kind === "output") out.outputs[type!] = values.value ?? "";
          head = "";
        }
      }
      if (depth !== 0) out.error = `Error: Unclosed configuration block\n\n  on ${name} line ${lines.length}`;
    }
    return out;
  }

  private changes(config: Config, options: { replace: string; destroy: boolean }): { changes: Change[]; notes: string[] } {
    const changes: Change[] = [];
    const notes: string[] = [];
    const state = new Map(this.state);
    for (const [from, to] of config.moved) {
      if (state.has(from) && !state.has(to)) {
        state.set(to, state.get(from)!);
        state.delete(from);
        notes.push(`  # ${from} has moved to ${to}`);
      }
    }
    for (const from of config.removed) if (state.delete(from)) notes.push(`  # ${from} will no longer be managed by Terraform, but will not be destroyed`);
    if (options.destroy) return { changes: [...state.keys()].map((address) => ({ address, kind: "destroy", lines: [] })), notes };
    for (const [address, wanted] of config.resources) {
      const now = state.get(address);
      const type = address.split(".")[0]!;
      if (!now) {
        const incoming = config.imports.find(([to]) => to === address);
        if (incoming && this.unmanaged.has(incoming[1])) changes.push({ address, kind: "import", lines: [`      id = "${incoming[1]}"`] });
        else changes.push({ address, kind: "create", lines: Object.entries(wanted).map(([k, v]) => `      + ${k} = "${v}"`) });
        continue;
      }
      const lines: string[] = [];
      let replace = options.replace === address;
      for (const [key, value] of Object.entries(wanted)) {
        const real = now[`real:${key}`] ?? now[key];
        if (real === value) continue;
        const forces = REPLACES[type]?.includes(key);
        replace ||= Boolean(forces);
        lines.push(`      ~ ${key} = "${real ?? ""}" -> "${value}"${forces ? " # forces replacement" : ""}`);
      }
      if (lines.length || replace) changes.push({ address, kind: replace ? "replace" : "update", lines });
    }
    for (const address of state.keys()) if (!config.resources.has(address)) changes.push({ address, kind: "destroy", lines: [] });
    return { changes, notes };
  }

  private describe({ changes, notes }: { changes: Change[]; notes: string[] }): string {
    if (!changes.length && !notes.length) return "No changes. Your infrastructure matches the configuration.";
    const words = { create: "will be created", update: "will be updated in-place", replace: "must be replaced", destroy: "will be destroyed", import: "will be imported" };
    const blocks = changes.map((c) => [`  # ${c.address} ${words[c.kind]}`, `${SIGN[c.kind].padStart(3)} resource "${c.address.split(".").join('" "')}" {`, ...c.lines, "    }"].join("\n"));
    return ["Terraform will perform the following actions:", ...notes, ...blocks, this.count(changes, "Plan:", ["to add", "to change", "to destroy"])].join("\n\n");
  }

  private count(changes: Change[], lead: string, [add, change, destroy]: string[]): string {
    const n = (...kinds: string[]) => changes.filter((c) => kinds.includes(c.kind)).length;
    const imported = n("import") ? `${n("import")} to import, ` : "";
    return `${lead} ${imported}${n("create", "replace")} ${add}, ${n("update")} ${change}, ${n("destroy", "replace")} ${destroy}.`;
  }

  private carryOut(config: Config, options: { replace: string; destroy: boolean }): string {
    const { changes } = this.changes(config, options);
    for (const [from, to] of config.moved)
      if (this.state.has(from) && !this.state.has(to)) {
        this.state.set(to, this.state.get(from)!);
        this.state.delete(from);
      }
    for (const from of config.removed) this.state.delete(from);
    const log: string[] = [];
    for (const c of changes) {
      const id = `${c.address.split(".")[0]!.replace("aws_", "").slice(0, 3)}-0${(c.address.length * 7919).toString(16)}`;
      if (c.kind === "destroy" || c.kind === "replace") log.push(`${c.address}: Destroying...`, `${c.address}: Destruction complete after 1s`);
      if (c.kind === "destroy") this.state.delete(c.address);
      else {
        this.state.set(c.address, { id, ...config.resources.get(c.address)! });
        log.push({ update: `${c.address}: Modifications complete after 2s`, import: `${c.address}: Import complete` }[c.kind as "update"] ?? `${c.address}: Creation complete after 2s [id=${id}]`);
      }
    }
    log.push("", this.count(changes, options.destroy ? "Destroy complete! Resources:" : "Apply complete! Resources:", ["added", "changed", "destroyed"]));
    return log.join("\n");
  }

  private async run(args: string[], files: Files): Promise<Reply> {
    const { words, flags } = parse(args, TAKES);
    const [verb, sub, ...others] = words;
    if (verb === "version" || flags.has("version")) return ok("Terraform v1.12.2 (practice)");
    if (!verb) return cannot("try: terraform init, fmt, validate, plan, apply, state list, output, destroy");
    const config = await this.config(files);
    if (!files.list(".").some((f) => f.endsWith(".tf"))) return fail("Error: No configuration files\n\nThis folder has no .tf files. The practice project is in ~/infra: cd ~/infra");
    if (verb === "init") {
      if (config.error) return fail(config.error);
      this.ready = true;
      return ok("Initializing the backend...\nInitializing provider plugins...\n- Installing hashicorp/aws v6.27.0...\n\nTerraform has been successfully initialized!");
    }
    if (verb === "fmt") {
      const changed: string[] = [];
      for (const name of files.list(".").filter((f) => f.endsWith(".tf"))) {
        const text = (await files.read(name)) ?? "";
        const tidy = this.format(text);
        if (tidy !== text) {
          changed.push(name);
          if (!flags.has("check")) await files.write(name, tidy);
        }
      }
      return { ...ok(changed.join("\n")), exitCode: flags.has("check") && changed.length ? 3 : 0 };
    }
    if (!this.ready) return fail('Error: Inconsistent dependency lock file\n\nThe provider isn\'t installed yet. Run "terraform init" first.');
    if (config.error) return fail(config.error);
    const needsLock = ["plan", "apply", "destroy", "import"].includes(verb) || (verb === "state" && ["mv", "rm"].includes(sub ?? ""));
    if (this.locked && needsLock) return fail(`Error: Error acquiring the state lock\n\nLock Info:\n  ID:        ${this.locked}\n  Path:      shop-tfstate/prod.tfstate\n  Operation: OperationTypeApply\n  Who:       runner@ci-1\n  Created:   2026-12-25 07:58:12 UTC`);
    const options = { replace: flags.get("replace") ?? "", destroy: flags.has("destroy") || verb === "destroy" };

    switch (verb) {
      case "validate":
        return ok("Success! The configuration is valid.");
      case "plan": {
        const plan = this.changes(config, options);
        const text = this.describe(plan);
        const out = flags.get("out");
        if (out) {
          this.saved.set(out, text);
          await files.write(out, "(a saved plan, in Terraform's own binary format)\n");
        }
        const code = flags.has("detailed-exitcode") && (plan.changes.length || plan.notes.length) ? 2 : 0;
        return { ...ok(out ? `${text}\n\nSaved the plan to: ${out}` : text), exitCode: code };
      }
      case "apply":
      case "destroy": {
        const text = this.describe(this.changes(config, options));
        if (verb === "apply" && sub) {
          if (!this.saved.has(sub)) return fail(`Error: Failed to load "${sub}" as a plan file`);
          if (this.saved.get(sub) !== text) return fail("Error: Saved plan is stale\n\nThe given plan file can no longer be applied because the state was changed by another operation after the plan was created.");
          return ok(this.carryOut(config, options));
        }
        if (!flags.has("auto-approve")) return { stdout: `${text}\n\nDo you want to perform these actions? `, stderr: "\npractice terminal: it can't answer questions. Save a plan and apply that (terraform plan -out tfplan), or add -auto-approve.\n", exitCode: 1 };
        return ok(this.carryOut(config, options));
      }
      case "state": {
        const known = (address = "") => this.state.has(address);
        if (sub === "list") return ok([...this.state.keys()].sort().join("\n"));
        if (sub === "show") return known(others[0]) ? ok(`# ${others[0]}:\n${Object.entries(this.state.get(others[0]!)!).filter(([k]) => !k.startsWith("real:")).map(([k, v]) => `    ${k} = "${v}"`).join("\n")}`) : fail("No instance found for the given address!");
        if (sub === "rm") return known(others[0]) ? (this.state.delete(others[0]!), ok(`Removed ${others[0]}\nSuccessfully removed 1 resource instance(s).`)) : fail(`Error: Invalid target address\n\nNo matching objects found.`);
        if (sub === "mv") {
          if (!known(others[0]) || !others[1]) return fail("Error: Invalid source address\n\nCannot move: the source isn't in the state.");
          this.state.set(others[1], this.state.get(others[0]!)!);
          this.state.delete(others[0]!);
          return ok(`Move "${others[0]}" to "${others[1]}"\nSuccessfully moved 1 object(s).`);
        }
        return cannot("state list, show, mv and rm work here");
      }
      case "show":
        return flags.has("json") ? json({ values: { root_module: { resources: [...this.state].map(([address, values]) => ({ address, values })) } } }) : ok([...this.state.keys()].join("\n"));
      case "output": {
        const values = Object.entries(config.outputs).map(([k, v]) => {
          const [type, label, attribute] = v.split(".");
          return [k, this.state.get(`${type}.${label}`)?.[attribute ?? "id"] ?? "(known after apply)"] as const;
        });
        if (sub) return ok(values.find(([k]) => k === sub)?.[1] ?? "");
        return flags.has("json") ? json(Object.fromEntries(values.map(([k, value]) => [k, { value }]))) : ok(values.map(([k, v]) => `${k} = "${v}"`).join("\n"));
      }
      case "import": {
        const id = others[0] ?? "";
        if (!config.resources.has(sub ?? "")) return fail(`Error: resource address "${sub ?? ""}" does not exist in the configuration.\n\nBefore importing this resource, please create its configuration in the root module.`);
        if (!this.unmanaged.has(id)) return fail(`Error: Cannot import non-existent remote object`);
        this.state.set(sub!, { id, ...config.resources.get(sub!)! });
        return ok("Import successful!");
      }
      case "force-unlock": {
        if (!this.locked || sub !== this.locked) return fail(`Failed to unlock state: no lock with the ID "${sub ?? ""}"`);
        if (!flags.has("force")) return cannot("it would ask you to confirm. Make sure nobody is running Terraform, then add -force.");
        this.locked = "";
        return ok("Terraform state has been successfully unlocked!");
      }
      default:
        return cannot(`terraform ${verb} isn't part of this imitation. It knows init, fmt, validate, plan, apply, destroy, state, show, output, import and force-unlock.`);
    }
  }

  private format(text: string): string {
    let depth = 0;
    const lines = text.split("\n").map((raw) => {
      const line = raw.trim();
      if (/^[}\]]/.test(line)) depth--;
      const out = line ? "  ".repeat(Math.max(0, depth)) + line.replace(/^([\w-]+)\s*=\s*/, "$1 = ") : "";
      if (/[{[]$/.test(line)) depth++;
      return out;
    });
    // Line up the equals signs of neighbouring lines, as terraform fmt does.
    for (let i = 0; i < lines.length; ) {
      let j = i;
      while (j < lines.length && /^\s*[\w-]+ = (?!.*[{[]$)/.test(lines[j]!)) j++;
      const widths = lines.slice(i, j).map((l) => l.indexOf(" = "));
      for (let k = i; k < j; k++) lines[k] = lines[k]!.replace(" = ", `${" ".repeat(Math.max(...widths) - widths[k - i]!)} = `);
      i = Math.max(j, i + 1);
    }
    return lines.join("\n");
  }
}
