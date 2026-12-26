// A three-node cluster with a shop in it. Two things are broken when you arrive.
import { cannot, fail, json, ok, parse, pick, table, type Files, type Reply, type Tool } from "./kit.ts";

type Deployment = { ns: string; name: string; image: string; replicas: number; memory: number; needs: number; history: string[]; seed: number };
type Service = { ns: string; name: string; port: number; selector: string };
type Pod = { ns: string; name: string; app: string; ready: boolean; status: string; restarts: number; node: string; ip: string; dep: Deployment };

const GOOD_IMAGES = ["nginx:1.28", "nginx:1.29", "shop-api:2.0.0", "shop-api:2.1.0", "redis:8", "coredns:1.13"];
const TAKES = ["n", "namespace", "o", "output", "l", "selector", "f", "filename", "replicas", "limits", "requests", "tail", "since", "as", "to-revision", "c", "container", "sort-by", "field-selector", "timeout", "grace-period", "image", "port", "target-port"];
const KINDS: Record<string, string> = { po: "pod", pods: "pod", deploy: "deployment", deployments: "deployment", svc: "service", services: "service", no: "node", nodes: "node", ns: "namespace", namespaces: "namespace", ev: "event", events: "event", ep: "endpoints", endpoint: "endpoints", rs: "replicaset", cm: "configmap", configmaps: "configmap" };
const code = (n: number) => (n * 7919 + 104729).toString(36).slice(-5).padStart(5, "x");

export class Kube {
  namespace = "default";
  cordoned = new Set<string>();
  drained = new Set<string>();
  deployments: Deployment[] = [
    { ns: "shop", name: "web", image: "nginx:1.92", replicas: 2, memory: 128, needs: 40, history: ["nginx:1.28", "nginx:1.92"], seed: 3 },
    { ns: "shop", name: "api", image: "shop-api:2.1.0", replicas: 2, memory: 64, needs: 180, history: ["shop-api:2.1.0"], seed: 11 },
    { ns: "shop", name: "cache", image: "redis:8", replicas: 1, memory: 128, needs: 30, history: ["redis:8"], seed: 21 },
    { ns: "kube-system", name: "coredns", image: "coredns:1.13", replicas: 2, memory: 170, needs: 30, history: ["coredns:1.13"], seed: 31 },
  ];
  services: Service[] = [
    { ns: "shop", name: "web", port: 80, selector: "app=web" },
    { ns: "shop", name: "api", port: 3000, selector: "app=backend" },
    { ns: "shop", name: "cache", port: 6379, selector: "app=cache" },
    { ns: "default", name: "kubernetes", port: 443, selector: "component=apiserver" },
  ];

  health(d: Deployment): "ok" | "image" | "memory" {
    return !GOOD_IMAGES.includes(d.image) ? "image" : d.memory < d.needs ? "memory" : "ok";
  }

  pods(): Pod[] {
    const nodes = ["worker-1", "worker-2"].filter((n) => !this.drained.has(n));
    return this.deployments.flatMap((d) =>
      Array.from({ length: d.replicas }, (_, i) => {
        const health = this.health(d);
        const node = nodes[i % Math.max(1, nodes.length)] ?? "<none>";
        return {
          ns: d.ns,
          name: `${d.name}-${code(d.seed + d.history.length * 50)}-${code(d.seed * 10 + i)}`,
          app: d.name,
          ready: health === "ok" && nodes.length > 0,
          status: !nodes.length ? "Pending" : { ok: "Running", image: "ImagePullBackOff", memory: "CrashLoopBackOff" }[health],
          restarts: health === "memory" ? 14 : 0,
          node,
          ip: health === "image" ? "<none>" : `10.244.${node.endsWith("1") ? 1 : 2}.${d.seed + i}`,
          dep: d,
        };
      }),
    );
  }

  endpoints(s: Service): string[] {
    return this.pods().filter((p) => p.ns === s.ns && p.ready && s.selector === `app=${p.app}`).map((p) => `${p.ip}:${s.port}`);
  }

  tools(): Record<string, Tool> {
    const kubectl: Tool = (args, files, input) => this.run(args, files, input);
    return { kubectl, k: kubectl };
  }

  private async run(args: string[], files: Files, input: string): Promise<Reply> {
    const { words, flags, rest } = parse(args, TAKES);
    const [verb, ...what] = words;
    const everywhere = flags.has("A") || flags.has("all-namespaces");
    const ns = pick(flags, "n", "namespace") ?? this.namespace;
    const [first = "", ...others] = what;
    const [rawKind, slashName] = first.split("/");
    const kind = KINDS[rawKind!] ?? rawKind!;
    const name = slashName ?? others[0] ?? "";
    const notFound = (k: string, n: string) => fail(`Error from server (NotFound): ${k} "${n}" not found`);
    const deployment = (n: string) => this.deployments.find((d) => d.ns === ns && d.name === n);
    const podNamed = (n: string) => this.pods().find((p) => p.ns === ns && (p.name === n || (slashName !== undefined && kind === "deployment" && p.app === n)));

    switch (verb) {
      case "get":
        return this.get(kind, name, ns, everywhere, flags);
      case "describe": {
        if (kind === "pod") {
          const p = podNamed(name);
          return p ? ok(this.describePod(p)) : notFound("pods", name);
        }
        if (kind === "service") {
          const s = this.services.find((s) => s.ns === ns && s.name === name);
          return s ? ok(`Name:       ${s.name}\nNamespace:  ${s.ns}\nSelector:   ${s.selector}\nType:       ClusterIP\nPort:       ${s.port}/TCP\nEndpoints:  ${this.endpoints(s).join(",") || "<none>"}`) : notFound("services", name);
        }
        if (kind === "deployment") {
          const d = deployment(name);
          const up = d && this.health(d) === "ok" ? d.replicas : 0;
          return d ? ok(`Name:       ${d.name}\nNamespace:  ${d.ns}\nLabels:     app=${d.name}\nReplicas:   ${d.replicas} desired | ${up} available | ${d.replicas - up} unavailable\nPod Template:\n  Labels:   app=${d.name}\n  Image:    ${d.image}\n  Limits:   memory: ${d.memory}Mi`) : notFound("deployments.apps", name);
        }
        if (kind === "node") return ok(`Name:           ${name}\nUnschedulable:  ${this.cordoned.has(name)}\nAllocatable:    cpu: 2, memory: 3890Mi\nPods:           ${this.pods().filter((p) => p.node === name).length}`);
        return cannot("describe knows pods, services, deployments and nodes");
      }
      case "logs": {
        const target = slashName ? podNamed(name) : podNamed(rawKind!);
        if (!target) return notFound("pods", slashName ?? rawKind!);
        const previous = flags.has("previous") || flags.has("p");
        const health = this.health(target.dep);
        if (health === "image") return fail(`Error from server (BadRequest): container "${target.app}" in pod "${target.name}" is waiting to start: trying and failing to pull image`);
        if (health === "memory") return ok(previous ? "starting shop-api 2.1.0\nconnected to postgres\nloading the product catalogue into memory..." : "starting shop-api 2.1.0");
        if (previous) return fail(`Error from server (BadRequest): previous terminated container "${target.app}" in pod "${target.name}" not found`);
        return ok(target.app === "api" ? "starting shop-api 2.1.0\nconnected to postgres\nlistening on 3000" : `${target.app} ready`);
      }
      case "set": {
        const [sub, ref = "", ...values] = what;
        const target = (ref.split("/")[1] ?? values[0] ?? "").trim();
        if (sub === "image") {
          const d = deployment(target);
          const image = values.find((v) => v.includes("="))?.split("=")[1];
          if (!d) return notFound("deployments.apps", target);
          if (!image) return fail("error: at least one image update is required, as <container>=<image>");
          d.history.push((d.image = image));
          return ok(`deployment.apps/${d.name} image updated`);
        }
        if (sub === "resources") {
          const d = deployment(target);
          const amount = `${flags.get("limits") ?? ""}`.match(/memory=(\d+)(Mi|Gi)/);
          if (!d) return notFound("deployments.apps", target);
          if (!amount) return fail("error: you must specify an update to requests or limits, such as --limits=memory=256Mi");
          d.memory = Number(amount[1]) * (amount[2] === "Gi" ? 1024 : 1);
          d.history.push(d.image);
          return ok(`deployment.apps/${d.name} resource requirements updated`);
        }
        if (sub === "selector") {
          const s = this.services.find((s) => s.ns === ns && s.name === target);
          const selector = values.find((v) => v.includes("="));
          if (!s) return notFound("services", target);
          if (!selector) return fail("error: one selector is required, such as app=api");
          s.selector = selector;
          return ok(`service/${s.name} selector updated`);
        }
        return cannot("set image, set resources and set selector work here");
      }
      case "scale": {
        const d = deployment(name);
        if (!d) return notFound("deployments.apps", name);
        const n = Number(flags.get("replicas"));
        if (!Number.isInteger(n) || n < 0 || n > 20) return fail("error: --replicas is required (0 to 20 here)");
        d.replicas = n;
        return ok(`deployment.apps/${d.name} scaled`);
      }
      case "rollout": {
        const [sub, ref = "", extra = ""] = what;
        const d = deployment(ref.split("/")[1] ?? extra);
        if (!d) return notFound("deployments.apps", ref.split("/")[1] ?? extra);
        if (sub === "status")
          return this.health(d) === "ok" ? ok(`deployment "${d.name}" successfully rolled out`) : fail(`Waiting for deployment "${d.name}" rollout to finish: 0 of ${d.replicas} updated replicas are available...\nerror: timed out waiting for the condition`);
        if (sub === "history") return ok(table([["REVISION", "IMAGE"], ...d.history.map((h, i) => [i + 1, h])]));
        if (sub === "restart") return d.history.push(d.image), ok(`deployment.apps/${d.name} restarted`);
        if (sub === "undo") {
          const back = d.history[Number(flags.get("to-revision") ?? d.history.length - 1) - 1];
          if (!back) return fail(`error: no rollout history found for deployment "${d.name}"`);
          d.history.push((d.image = back));
          return ok(`deployment.apps/${d.name} rolled back`);
        }
        return cannot("rollout status, history, restart and undo work here");
      }
      case "delete": {
        if (kind === "pod") {
          const p = podNamed(name);
          if (!p) return notFound("pods", name);
          p.dep.seed += 1;
          return ok(`pod "${p.name}" deleted from ${ns} namespace`);
        }
        if (kind === "deployment" && deployment(name)) {
          this.deployments = this.deployments.filter((d) => d !== deployment(name));
          return ok(`deployment.apps "${name}" deleted from ${ns} namespace`);
        }
        return notFound(kind, name);
      }
      case "apply":
      case "diff": {
        const path = pick(flags, "f", "filename");
        if (!path) return fail("error: must specify one of -f and -k");
        const text = path === "-" ? input : await files.read(path);
        if (text === undefined) return fail(`error: the path "${path}" does not exist`);
        const value = (key: string) => text.match(new RegExp(`^\\s*(?:- )?${key}:\\s*["']?([^"'\\s#]+)`, "m"))?.[1];
        if (value("kind") !== "Deployment") return cannot("apply understands one Deployment per file");
        const to = { ns: value("namespace") ?? ns, name: value("name") ?? "app", replicas: Number(value("replicas") ?? 1), image: value("image") };
        const now = this.deployments.find((d) => d.ns === to.ns && d.name === to.name);
        if (!now && !to.image) return fail(`The Deployment "${to.name}" is invalid: spec.template.spec.containers[0].image: Required value`);
        if (verb === "diff") return { ...ok(now ? `-  replicas: ${now.replicas}\n+  replicas: ${to.replicas}\n-  image: ${now.image}\n+  image: ${to.image ?? now.image}` : `+ deployment/${to.name}`), exitCode: 1 };
        if (!now) this.deployments.push({ ns: to.ns, name: to.name, image: to.image!, replicas: to.replicas, memory: 128, needs: 40, history: [to.image!], seed: 41 + this.deployments.length });
        else {
          now.replicas = to.replicas;
          if (to.image && to.image !== now.image) now.history.push((now.image = to.image));
        }
        return ok(`deployment.apps/${to.name} ${now ? "configured" : "created"}`);
      }
      case "cordon":
      case "uncordon":
      case "drain": {
        const node = rawKind === "node" ? name : rawKind!;
        if (!["control-plane", "worker-1", "worker-2"].includes(node)) return notFound("nodes", node);
        if (verb === "uncordon") return this.cordoned.delete(node), this.drained.delete(node), ok(`node/${node} uncordoned`);
        this.cordoned.add(node);
        if (verb === "cordon") return ok(`node/${node} cordoned`);
        if (!flags.has("ignore-daemonsets")) return fail(`node/${node} cordoned\nerror: unable to drain node "${node}" due to error: cannot delete DaemonSet-managed Pods (use --ignore-daemonsets to ignore): kube-system/kindnet-${code(5)}, kube-system/kube-proxy-${code(6)}`);
        const moved = this.pods().filter((p) => p.node === node);
        this.drained.add(node);
        return ok([`node/${node} cordoned`, ...moved.map((p) => `evicting pod ${p.ns}/${p.name}`), `node/${node} drained`].join("\n"));
      }
      case "top":
        return kind === "node"
          ? ok(table([["NAME", "CPU(cores)", "CPU%", "MEMORY(bytes)", "MEMORY%"], ["control-plane", "182m", "9%", "1104Mi", "28%"], ["worker-1", "96m", "4%", "702Mi", "18%"], ["worker-2", "88m", "4%", "655Mi", "16%"]]))
          : ok(table([["NAME", "CPU(cores)", "MEMORY(bytes)"], ...this.pods().filter((p) => (everywhere || p.ns === ns) && p.ready).map((p) => [p.name, "3m", `${p.dep.needs}Mi`])]));
      case "auth": {
        const as = flags.get("as") ?? "";
        const no = as.includes(":ci") && /delete|\*/.test(what[1] ?? "");
        return first === "can-i" ? { ...ok(no ? "no" : "yes"), exitCode: no ? 1 : 0 } : cannot("auth can-i works here");
      }
      case "config": {
        if (first === "current-context") return ok("practice");
        if (first === "set-context" && pick(flags, "namespace")) return (this.namespace = pick(flags, "namespace")!), ok('Context "practice" modified.');
        const wanted = args.find((a) => a.startsWith("--namespace"));
        if (first === "set-context" && wanted) return ok('Context "practice" modified.');
        return ok(table([["CURRENT", "NAME", "CLUSTER", "NAMESPACE"], ["*", "practice", "practice", this.namespace]]));
      }
      case "exec": {
        const p = podNamed(slashName ? name : rawKind!);
        if (!p) return notFound("pods", first);
        if (!p.ready) return fail(`error: unable to upgrade connection: container not found ("${p.app}")`);
        const command = rest.join(" ");
        const host = command.match(/https?:\/\/([a-z-]+)/)?.[1];
        if (host) {
          const s = this.services.find((s) => s.ns === p.ns && s.name === host);
          if (!s) return fail(`curl: (6) Could not resolve host: ${host}\ncommand terminated with exit code 6`, 6);
          return this.endpoints(s).length ? ok(host === "api" ? '{"status":"ok"}' : "<h1>The shop</h1>") : fail(`curl: (7) Failed to connect to ${host} port ${s.port}: Connection refused\ncommand terminated with exit code 7`, 7);
        }
        if (/^(env|printenv)/.test(command)) return ok(`HOSTNAME=${p.name}\nKUBERNETES_SERVICE_HOST=10.96.0.1`);
        return cannot("inside a pod you can run env, or curl http://<service>, after a --");
      }
      case "port-forward":
        return cannot("this would hold the terminal until Ctrl+C, and there is no browser on the other end. On a real cluster it is right.");
      case "version":
        return ok("Client Version: v1.37.0 (practice)\nServer Version: v1.37.0 (practice)");
      case undefined:
        return cannot("try: kubectl get pods -A, describe, logs, set image, rollout, scale, apply, drain");
      default:
        return cannot(`kubectl ${verb} isn't part of this imitation. It knows get, describe, logs, set, scale, rollout, apply, diff, delete, exec, drain, cordon, top, auth and config.`);
    }
  }

  private get(kind: string, name: string, ns: string, all: boolean, flags: Map<string, string>): Reply {
    const output = pick(flags, "o", "output") ?? "";
    const label = pick(flags, "l", "selector");
    const mine = <T extends { ns: string }>(list: T[]) => list.filter((x) => all || x.ns === ns);
    const lead = (x: { ns: string }) => (all ? [x.ns] : []);
    const show = (heads: string[], rows: (string | number)[][], names: string[], items: unknown[], prefix: string): Reply => {
      if (!rows.length) return name ? fail(`Error from server (NotFound): ${kind}s "${name}" not found`) : { stdout: "", stderr: all ? "No resources found\n" : `No resources found in ${ns} namespace.\n`, exitCode: 0 };
      if (output === "name") return ok(names.map((n) => `${prefix}/${n}`).join("\n"));
      if (output === "json") return json(name ? items[0] : { apiVersion: "v1", kind: "List", items });
      if (output && output !== "wide") return cannot("use -o wide, name or json here. jq works on the json.");
      return ok(table([[...(all ? ["NAMESPACE"] : []), ...heads], ...rows]));
    };
    const wide = output === "wide";
    switch (kind) {
      case "pod": {
        const list = mine(this.pods()).filter((p) => (!name || p.name === name) && (!label || label === `app=${p.app}`));
        return show(
          ["NAME", "READY", "STATUS", "RESTARTS", "AGE", ...(wide ? ["IP", "NODE"] : []), ...(flags.has("show-labels") ? ["LABELS"] : [])],
          list.map((p) => [...lead(p), p.name, p.ready ? "1/1" : "0/1", p.status, p.restarts, "41m", ...(wide ? [p.ip, p.node] : []), ...(flags.has("show-labels") ? [`app=${p.app}`] : [])]),
          list.map((p) => p.name),
          list.map((p) => ({ kind: "Pod", metadata: { name: p.name, namespace: p.ns, labels: { app: p.app } }, spec: { nodeName: p.node, containers: [{ name: p.app, image: p.dep.image }] }, status: { phase: p.status === "Running" || p.status === "CrashLoopBackOff" ? "Running" : "Pending", podIP: p.ip, containerStatuses: [{ ready: p.ready, restartCount: p.restarts }] } })),
          "pod",
        );
      }
      case "deployment": {
        const list = mine(this.deployments).filter((d) => !name || d.name === name);
        const up = (d: Deployment) => (this.health(d) === "ok" ? d.replicas : 0);
        return show(
          ["NAME", "READY", "UP-TO-DATE", "AVAILABLE", "AGE", ...(wide ? ["IMAGES"] : [])],
          list.map((d) => [...lead(d), d.name, `${up(d)}/${d.replicas}`, d.replicas, up(d), "12d", ...(wide ? [d.image] : [])]),
          list.map((d) => d.name),
          list.map((d) => ({ kind: "Deployment", metadata: { name: d.name, namespace: d.ns }, spec: { replicas: d.replicas, template: { spec: { containers: [{ name: d.name, image: d.image, resources: { limits: { memory: `${d.memory}Mi` } } }] } } }, status: { readyReplicas: up(d) } })),
          "deployment.apps",
        );
      }
      case "service":
      case "endpoints": {
        const list = mine(this.services).filter((s) => !name || s.name === name);
        if (kind === "endpoints") return show(["NAME", "ENDPOINTS"], list.map((s) => [...lead(s), s.name, this.endpoints(s).join(",") || "<none>"]), list.map((s) => s.name), list, "endpoints");
        return show(
          ["NAME", "TYPE", "CLUSTER-IP", "PORT(S)", "AGE", ...(wide ? ["SELECTOR"] : [])],
          list.map((s, i) => [...lead(s), s.name, "ClusterIP", `10.96.0.${i + 10}`, `${s.port}/TCP`, "12d", ...(wide ? [s.selector] : [])]),
          list.map((s) => s.name),
          list.map((s) => ({ kind: "Service", metadata: { name: s.name, namespace: s.ns }, spec: { selector: { [s.selector.split("=")[0]!]: s.selector.split("=")[1] }, ports: [{ port: s.port }] } })),
          "service",
        );
      }
      case "node": {
        const names = ["control-plane", "worker-1", "worker-2"].filter((n) => !name || n === name);
        all = false;
        return show(["NAME", "STATUS", "ROLES", "AGE", "VERSION"], names.map((n) => [n, `Ready${this.cordoned.has(n) ? ",SchedulingDisabled" : ""}`, n === "control-plane" ? n : "<none>", "12d", "v1.37.0"]), names, names.map((n) => ({ kind: "Node", metadata: { name: n }, spec: { unschedulable: this.cordoned.has(n) } })), "node");
      }
      case "namespace":
        all = false;
        return show(["NAME", "STATUS", "AGE"], ["default", "kube-system", "shop"].map((n) => [n, "Active", "12d"]), ["default", "kube-system", "shop"], [], "namespace");
      case "event": {
        const bad = mine(this.pods()).filter((p) => !p.ready);
        return show(["LAST SEEN", "TYPE", "REASON", "OBJECT", "MESSAGE"], bad.map((p) => [...lead(p), "2m", "Warning", p.status === "ImagePullBackOff" ? "Failed" : "BackOff", `pod/${p.name}`, p.status === "ImagePullBackOff" ? `Failed to pull image "${p.dep.image}": not found` : `Back-off restarting failed container ${p.app}`]), bad.map((p) => p.name), [], "event");
      }
      case "all": {
        const parts = ["pod", "service", "deployment"].map((k) => this.get(k, "", ns, all, new Map()).stdout);
        return ok(parts.filter(Boolean).join("\n"));
      }
      case "":
        return fail("You must specify the type of resource to get, such as pods, deploy, svc, nodes or events.");
      default:
        return fail(`error: the server doesn't have a resource type "${kind}"`);
    }
  }

  private describePod(p: Pod): string {
    const health = this.health(p.dep);
    const state = {
      ok: "    State:          Running\n    Ready:          True",
      image: "    State:          Waiting\n      Reason:       ImagePullBackOff\n    Ready:          False",
      memory: "    State:          Waiting\n      Reason:       CrashLoopBackOff\n    Last State:     Terminated\n      Reason:       OOMKilled\n      Exit Code:    137\n    Ready:          False",
    }[health];
    const events = {
      ok: "  Normal   Started    41m    kubelet  Started container",
      image: `  Normal   Pulling    2m     kubelet  Pulling image "${p.dep.image}"\n  Warning  Failed     2m     kubelet  Failed to pull image "${p.dep.image}": rpc error: code = NotFound desc = ${p.dep.image}: not found\n  Warning  Failed     1m     kubelet  Error: ImagePullBackOff`,
      memory: `  Warning  BackOff    1m     kubelet  Back-off restarting failed container ${p.app} in pod ${p.name}`,
    }[health];
    return `Name:             ${p.name}\nNamespace:        ${p.ns}\nNode:             ${p.node}\nLabels:           app=${p.app}\nIP:               ${p.ip}\nContainers:\n  ${p.app}:\n    Image:          ${p.dep.image}\n${state}\n    Restart Count:  ${p.restarts}\n    Limits:\n      memory:       ${p.dep.memory}Mi\nEvents:\n  Type     Reason     Age    From     Message\n${events}`;
  }
}
