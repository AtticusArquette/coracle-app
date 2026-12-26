// A Docker engine with a small shop on it. The api container is broken in a very common way.
import { cannot, fail, json, ok, parse, pick, table, type Files, type Reply, type Tool } from "./kit.ts";

type Container = { id: string; name: string; image: string; up: boolean; code: number; ports: [number, number][]; env: string[]; network: string; logs: string[]; age: string };
type Image = { name: string; tag: string; id: string; mb: number };

const hex = (seed: string) => {
  let h = 2166136261;
  let out = "";
  for (let i = 0; i < 12; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i % seed.length) ^ i, 16777619) >>> 0;
    out += (h % 16).toString(16);
  }
  return out;
};
const API_FAILED = ["starting shop-api 2.1.0", "connecting to postgres at localhost:5432", "Error: connect ECONNREFUSED 127.0.0.1:5432", "exiting"];
const RUN_TAKES = ["name", "p", "publish", "e", "env", "v", "volume", "network", "net", "restart", "m", "memory", "w", "u", "user", "env-file", "platform", "entrypoint", "mount"];

export class Docker {
  images: Image[] = [
    { name: "nginx", tag: "1.29", id: hex("nginx"), mb: 192 },
    { name: "postgres", tag: "17", id: hex("postgres"), mb: 438 },
    { name: "shop-api", tag: "2.1.0", id: hex("api21"), mb: 214 },
    { name: "shop-api", tag: "2.0.0", id: hex("api20"), mb: 211 },
    { name: "shop-api", tag: "1.9.4", id: hex("api19"), mb: 846 },
    { name: "<none>", tag: "<none>", id: hex("dangling"), mb: 611 },
    { name: "node", tag: "24", id: hex("node"), mb: 1130 },
  ];
  networks = new Set(["bridge", "host", "none", "shop"]);
  volumes = new Set(["shop_pgdata"]);
  cacheMb = 2300;
  containers: Container[] = [
    this.make("web", "nginx:1.29", { ports: [[8080, 80]], network: "shop", logs: ["ready for start up", "GET / 200"] }),
    this.make("db", "postgres:17", { network: "shop", env: ["POSTGRES_DB=shop"], logs: ["database system is ready to accept connections"] }),
    this.make("api", "shop-api:2.1.0", { network: "shop", env: ["DB_HOST=localhost"], up: false, code: 1, logs: API_FAILED, ports: [[3000, 3000]] }),
    this.make("test-run", "node:24", { up: false, logs: ["done"], age: "3 weeks ago" }),
    this.make("old-api", "shop-api:1.9.4", { up: false, code: 143, logs: ["bye"], age: "2 months ago" }),
  ];

  private make(name: string, image: string, more: Partial<Container> = {}): Container {
    return { id: hex(name + image), name, image, up: true, code: 0, ports: [], env: [], network: "bridge", logs: [], age: "2 hours ago", ...more };
  }

  published(): Map<number, string | null> {
    const out = new Map<number, string | null>();
    for (const c of this.containers.filter((c) => c.up)) {
      const inside = c.image.startsWith("nginx") ? 80 : c.image.startsWith("shop-api") ? 3000 : 8000;
      for (const [host, port] of c.ports) out.set(host, port !== inside ? null : c.image.startsWith("nginx") ? "<h1>The shop</h1>" : '{"status":"ok"}');
    }
    return out;
  }

  private find = (name = "") => this.containers.find((c) => c.name === name || (name.length > 2 && c.id.startsWith(name)));

  tools(): Record<string, Tool> {
    return { docker: (args, files) => this.run(args, files) };
  }

  private async run(args: string[], files: Files): Promise<Reply> {
    let [verb, ...rest] = args;
    if (["container", "image"].includes(verb ?? "") && rest.length) {
      const sub = rest[0]!;
      const name = verb === "image" ? ({ ls: "images", rm: "rmi", prune: "image-prune" }[sub] ?? sub) : ({ ls: "ps", prune: "container-prune" }[sub] ?? sub);
      [verb, rest] = [name, rest.slice(1)];
    }
    const missing = (name = "") => fail(`Error response from daemon: No such container: ${name}`);
    switch (verb) {
      case "ps": {
        const { flags } = parse(rest, ["format", "f", "filter", "n"]);
        const all = [...flags.keys()].some((f) => /^(all|a|aq|qa)$/.test(f));
        const list = this.containers.filter((c) => all || c.up);
        if ([...flags.keys()].some((f) => /^(q|quiet|aq|qa)$/.test(f))) return ok(list.map((c) => c.id).join("\n"));
        const rows = list.map((c) => [c.id, c.image, c.up ? "Up 2 hours" : `Exited (${c.code}) ${c.age}`, c.up ? c.ports.map(([h, p]) => `0.0.0.0:${h}->${p}/tcp`).join(", ") : "", c.name]);
        return ok(table([["CONTAINER ID", "IMAGE", "STATUS", "PORTS", "NAMES"], ...rows]));
      }
      case "images":
        return ok(table([["REPOSITORY", "TAG", "IMAGE ID", "SIZE"], ...this.images.map((i) => [i.name, i.tag, i.id, i.mb > 999 ? `${(i.mb / 1000).toFixed(2)}GB` : `${i.mb}MB`])]));
      case "logs": {
        const { words, flags } = parse(rest, ["tail", "n", "since"]);
        const c = this.find(words[0]);
        if (!c) return missing(words[0]);
        const n = Number(pick(flags, "tail", "n") ?? 100);
        return ok(c.logs.slice(-n).join("\n"));
      }
      case "inspect": {
        const { words, flags } = parse(rest, ["f", "format"]);
        const c = this.find(words[0]);
        if (!c) return fail(`Error: No such object: ${words[0] ?? ""}`);
        const ip = c.up ? `172.18.0.${2 + this.containers.indexOf(c)}` : "";
        const format = pick(flags, "f", "format");
        if (format) {
          if (format.includes("IPAddress")) return ok(ip);
          if (format.includes("ExitCode")) return ok(String(c.code));
          if (format.includes(".Config.Env")) return ok(`[${c.env.join(" ")}]`);
          return cannot("only IPAddress, ExitCode and Config.Env work with --format here. Pipe the full output to jq instead.");
        }
        return json([{ Id: c.id, Name: `/${c.name}`, State: { Status: c.up ? "running" : "exited", ExitCode: c.code, OOMKilled: false }, Config: { Image: c.image, Env: c.env }, NetworkSettings: { Networks: { [c.network]: { IPAddress: ip } } } }]);
      }
      case "exec": {
        const { words } = parse(rest, ["e", "u", "w"]);
        const c = this.find(words[0]);
        if (!c) return missing(words[0]);
        if (!c.up) return fail(`Error response from daemon: container ${c.id} is not running`);
        const command = rest.slice(rest.indexOf(words[0]!) + 1).join(" ");
        if (/^env|printenv/.test(command)) return ok(["PATH=/usr/local/bin:/usr/bin:/bin", ...c.env].join("\n"));
        if (/pg_isready/.test(command) && c.name === "db") return ok("/var/run/postgresql:5432 - accepting connections");
        if (/^(ba)?sh$/.test(command)) return cannot(`you can't step into a container here. Run one command, such as: docker exec ${c.name} env`);
        return cannot("only env and pg_isready can be run inside these containers");
      }
      case "stop":
      case "start":
      case "restart":
      case "kill": {
        const { words } = parse(rest, ["t", "s"]);
        for (const name of words) {
          const c = this.find(name);
          if (!c) return missing(name);
          if (verb === "start" || verb === "restart") this.boot(c);
          else Object.assign(c, { up: false, code: verb === "kill" ? 137 : 0, age: "1 second ago" });
        }
        return ok(words.join("\n"));
      }
      case "rm": {
        const { words, flags } = parse(rest);
        for (const name of words) {
          const c = this.find(name);
          if (!c) return missing(name);
          if (c.up && !pick(flags, "f", "force", "fv", "vf")) return fail(`Error response from daemon: cannot remove container "${c.name}": container is running: stop the container before removing or force remove`);
          this.containers = this.containers.filter((x) => x !== c);
        }
        return ok(words.join("\n"));
      }
      case "rmi": {
        const { words } = parse(rest);
        for (const name of words) {
          const image = this.images.find((i) => `${i.name}:${i.tag}` === name || i.id === name);
          if (!image) return fail(`Error response from daemon: No such image: ${name}`);
          if (this.containers.some((c) => c.image === name)) return fail(`Error response from daemon: conflict: unable to remove repository reference "${name}" (must force) - a container is using it`);
          this.images = this.images.filter((i) => i !== image);
        }
        return ok(words.map((w) => `Untagged: ${w}`).join("\n"));
      }
      case "run":
        return this.start(rest);
      case "build": {
        const { words, flags } = parse(rest, ["t", "tag", "f", "file", "build-arg", "platform"]);
        const folder = (words[0] ?? "").replace(/\/$/, "");
        if (!folder) return fail('ERROR: "docker buildx build" requires exactly 1 argument (the folder to build from, often a dot).');
        const file = await files.read(pick(flags, "f", "file") ?? (folder === "." ? "Dockerfile" : `${folder}/Dockerfile`));
        if (file === undefined) return fail("ERROR: failed to read dockerfile: open Dockerfile: no such file or directory");
        const steps = file.split("\n").filter((l) => /^(FROM|RUN|COPY|WORKDIR|ADD)\b/.test(l));
        const [name = "<none>", tag = "latest"] = (pick(flags, "t", "tag") ?? "").split(":").filter(Boolean);
        this.images = this.images.filter((i) => !(i.name === name && i.tag === tag));
        this.images.unshift({ name, tag, id: hex(name + tag), mb: /slim|alpine/.test(file) ? 148 : 1080 });
        return ok([...steps.map((s, i) => ` => [${i + 1}/${steps.length}] ${s}`), ` => exporting to image`, ` => naming to docker.io/library/${name}:${tag}`].join("\n"));
      }
      case "network": {
        const [sub, name] = parse(rest.slice(0)).words;
        if (sub === "ls") return ok(table([["NAME", "DRIVER"], ...[...this.networks].map((n) => [n, n === "host" || n === "none" ? n.replace("none", "null") : "bridge"])]));
        if (sub === "create" && name) return this.networks.add(name), ok(hex(name));
        if (sub === "inspect" && name) return this.networks.has(name) ? json([{ Name: name, Containers: this.containers.filter((c) => c.up && c.network === name).map((c) => c.name) }]) : fail(`Error response from daemon: network ${name} not found`);
        return cannot("network ls, create and inspect work here");
      }
      case "volume":
        return rest[0] === "ls" ? ok(table([["DRIVER", "VOLUME NAME"], ...[...this.volumes].map((v) => ["local", v])])) : cannot("only volume ls works here");
      case "stats":
        return ok(table([["NAME", "CPU %", "MEM USAGE / LIMIT"], ...this.containers.filter((c) => c.up).map((c) => [c.name, c.name === "db" ? "2.14%" : "0.03%", c.name === "db" ? "91MiB / 3.8GiB" : "14MiB / 3.8GiB"])]));
      case "system": {
        if (rest[0] === "df") {
          const used = new Set(this.containers.map((c) => c.image));
          const total = this.images.reduce((s, i) => s + i.mb, 0);
          const free = this.images.filter((i) => !used.has(`${i.name}:${i.tag}`)).reduce((s, i) => s + i.mb, 0);
          const gb = (mb: number) => (mb > 999 ? `${(mb / 1000).toFixed(2)}GB` : `${mb}MB`);
          const stopped = this.containers.filter((c) => !c.up).length;
          return ok(table([["TYPE", "TOTAL", "ACTIVE", "SIZE", "RECLAIMABLE"], ["Images", this.images.length, used.size, gb(total), gb(free)], ["Containers", this.containers.length, this.containers.length - stopped, gb(this.containers.length * 12), gb(stopped * 12)], ["Local Volumes", this.volumes.size, 1, "412MB", "0MB"], ["Build Cache", this.cacheMb ? 34 : 0, 0, gb(this.cacheMb), gb(this.cacheMb)]]));
        }
        return rest[0] === "prune" ? this.prune(rest.some((r) => /^-\w*a|--all/.test(r)), true) : cannot("system df and system prune work here");
      }
      case "container-prune":
        this.containers = this.containers.filter((c) => c.up);
        return ok("Deleted the stopped containers.");
      case "image-prune":
        return this.prune(rest.some((r) => /^-\w*a|--all/.test(r)), false);
      case "builder":
        this.cacheMb = 0;
        return ok("Total: 2.3GB");
      case "version":
      case "--version":
        return ok("Docker version 29.1.3 (practice)");
      case undefined:
        return cannot("try: docker ps -a, images, logs, inspect, run, build, stop, rm, system df");
      default:
        return cannot(`docker ${verb} isn't part of this imitation. It knows ps, images, logs, inspect, exec, run, build, start, stop, rm, rmi, network, stats and system.`);
    }
  }

  private prune(all: boolean, everything: boolean): Reply {
    const before = this.images.reduce((s, i) => s + i.mb, 0) + this.cacheMb;
    if (everything) {
      this.containers = this.containers.filter((c) => c.up);
      this.cacheMb = 0;
    }
    const used = new Set(this.containers.map((c) => c.image));
    this.images = this.images.filter((i) => (all ? used.has(`${i.name}:${i.tag}`) : i.name !== "<none>"));
    const freed = before - this.images.reduce((s, i) => s + i.mb, 0) - this.cacheMb;
    return ok(`Total reclaimed space: ${(freed / 1000).toFixed(2)}GB`);
  }

  private start(args: string[]): Reply {
    const { words, flags } = parse(args, RUN_TAKES);
    const [name, given] = (words[0] ?? "").split(":");
    if (!name) return fail('docker: "docker run" requires at least 1 argument.');
    const image = `${name}:${given ?? "latest"}`;
    if (name === "hello-world") return ok("Hello from Docker! (practice)");
    if (!this.images.some((i) => `${i.name}:${i.tag}` === image)) return fail(`Unable to find image '${image}' locally\ndocker: Error response from daemon: pull access denied for ${name}, repository does not exist or may require 'docker login'\n(this practice engine has no network: see docker images)`, 125);
    const label = flags.get("name") ?? `busy_${name.replace(/\W/g, "")}`;
    if (this.find(label)) return fail(`docker: Error response from daemon: Conflict. The container name "/${label}" is already in use. You have to remove (or rename) that container to be able to reuse that name.`, 125);
    const ports = (pick(flags, "p", "publish") ?? "").split("\n").filter(Boolean).map((p) => p.split(":").slice(-2).map(Number) as [number, number]);
    const taken = ports.find(([host]) => this.published().has(host));
    if (taken) return fail(`docker: Error response from daemon: Bind for 0.0.0.0:${taken[0]} failed: port is already allocated`, 125);
    const network = pick(flags, "network", "net") ?? "bridge";
    if (!this.networks.has(network)) return fail(`docker: Error response from daemon: network ${network} not found`, 125);
    const env = [pick(flags, "e") ?? "", pick(flags, "env") ?? ""].join("\n").split("\n").filter(Boolean);
    const c = this.make(label, image, { ports, network, env, age: "1 second ago", logs: ["listening"] });
    this.containers.unshift(c);
    this.boot(c);
    return [...flags.keys()].some((f) => /^(d|detach|\w*d\w*)$/.test(f) && f.length < 4) || flags.has("detach") ? ok(c.id) : ok(c.logs.join("\n"));
  }

  /** The api only starts if it can find the database: by name, on the same network. */
  private boot(c: Container) {
    if (!c.image.startsWith("shop-api")) return void Object.assign(c, { up: true, code: 0 });
    const host = c.env.find((e) => e.startsWith("DB_HOST="))?.slice(8) ?? "localhost";
    const db = this.find(host);
    const good = Boolean(db?.up && db.image.startsWith("postgres") && db.network === c.network && c.network !== "bridge");
    const reason = host === "localhost" ? API_FAILED[2]! : `Error: getaddrinfo ENOTFOUND ${host}`;
    Object.assign(c, { up: good, code: good ? 0 : 1, logs: ["starting shop-api 2.1.0", `connecting to postgres at ${host}:5432`, ...(good ? ["connected", "listening on 3000"] : [reason, "exiting"])] });
  }
}
