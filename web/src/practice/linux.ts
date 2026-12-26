// A server's services, processes and ports. The files are the terminal's own; this adds what
// lives outside them: systemd, ps, df, ss, curl.
import { cannot, fail, ok, parse, pick, table, type Tool } from "./kit.ts";

type Process = { pid: number; user: string; cpu: number; mem: number; command: string };
const NGINX = "/etc/nginx/nginx.conf";

export class Linux {
  running = new Set(["ssh", "cron", "docker"]);
  enabled = new Set(["ssh", "docker"]);
  processes: Process[] = [
    { pid: 1, user: "root", cpu: 0, mem: 0.1, command: "/sbin/init" },
    { pid: 612, user: "root", cpu: 0, mem: 0.2, command: "sshd: /usr/sbin/sshd -D" },
    { pid: 988, user: "root", cpu: 0.3, mem: 1.9, command: "/usr/bin/dockerd" },
    { pid: 2207, user: "postgres", cpu: 1.2, mem: 6.4, command: "postgres: checkpointer" },
    { pid: 4312, user: "deploy", cpu: 98.7, mem: 41.5, command: "python3 resize_images.py --all" },
  ];
  /** Ports that something else (Docker) has published: port -> what it answers, or null if broken. */
  published: () => Map<number, string | null> = () => new Map();

  tools(): Record<string, Tool> {
    return {
      sudo: () => cannot("sudo isn't needed here. Leave it out, and remember it on a real server."),
      systemctl: async (args, files) => {
        const { words, flags } = parse(args, ["t"]);
        const [verb, name = ""] = words;
        const unit = name.replace(/\.service$/, "");
        if (verb === "daemon-reload") return ok();
        if (verb === "list-units" || !verb)
          return ok(table([["UNIT", "ACTIVE", "SUB"], ...["cron", "docker", "nginx", "ssh"].map((s) => [`${s}.service`, this.running.has(s) ? "active" : "failed", this.running.has(s) ? "running" : "failed"])]));
        if (!["ssh", "cron", "docker", "nginx"].includes(unit)) return fail(`Unit ${unit || "(none)"}.service could not be found.`, 4);
        const up = this.running.has(unit);
        if (verb === "status") {
          const text = [
            `${up ? "●" : "×"} ${unit}.service`,
            `     Loaded: loaded (/usr/lib/systemd/system/${unit}.service; ${this.enabled.has(unit) ? "enabled" : "disabled"})`,
            `     Active: ${up ? "active (running)" : "failed (Result: exit-code)"}`,
            ...(up ? [] : [`    Process: ExecStartPre=/usr/sbin/nginx -t (code=exited, status=1/FAILURE)`]),
          ].join("\n");
          return { ...ok(text), exitCode: up ? 0 : 3 };
        }
        if (verb === "is-active") return { ...ok(up ? "active" : "failed"), exitCode: up ? 0 : 3 };
        if (verb === "enable" || verb === "disable") {
          this.enabled[verb === "enable" ? "add" : "delete"](unit);
          if (!flags.has("now")) return ok();
        }
        if (["start", "restart", "reload", "enable"].includes(verb)) {
          if (unit === "nginx" && (await this.nginxError(files))) {
            this.running.delete(unit);
            return fail('Job for nginx.service failed because the control process exited with error code.\nSee "systemctl status nginx.service" and "journalctl -xeu nginx.service" for details.');
          }
          this.running.add(unit);
          return ok();
        }
        if (verb === "stop" || verb === "disable") {
          this.running.delete(unit);
          return ok();
        }
        return fail(`Unknown command verb '${verb}'.`);
      },
      nginx: async (args, files) => {
        if (!args.includes("-t")) return cannot("nginx runs as a service here: systemctl start nginx. `nginx -t` tests the configuration.");
        const error = await this.nginxError(files);
        return error
          ? fail(`nginx: [emerg] ${error}\nnginx: configuration file ${NGINX} test failed`)
          : { stdout: "", stderr: `nginx: the configuration file ${NGINX} syntax is ok\nnginx: configuration file ${NGINX} test is successful\n`, exitCode: 0 };
      },
      journalctl: async (args, files) => {
        const { flags } = parse(args, ["u", "unit", "n", "lines", "since", "p"]);
        const unit = (pick(flags, "u", "unit", "xeu", "xu", "eu") ?? args.find((a) => !a.startsWith("-")) ?? "").replace(/\.service$/, "").replace("true", "nginx");
        const error = await this.nginxError(files);
        const lines =
          unit === "nginx" || !unit
            ? [
                "Dec 25 09:40:01 web-1 systemd[1]: Starting nginx.service...",
                ...(error ? [`Dec 25 09:40:01 web-1 nginx[5120]: nginx: [emerg] ${error}`, "Dec 25 09:40:01 web-1 systemd[1]: nginx.service: Failed with result 'exit-code'."] : ["Dec 25 09:40:01 web-1 systemd[1]: Started nginx.service."]),
              ]
            : [`Dec 25 08:00:00 web-1 systemd[1]: Started ${unit}.service.`];
        return ok(lines.slice(-Number(pick(flags, "n", "lines") ?? 50)).join("\n"));
      },
      ps: (args) => {
        const sort = args.find((a) => a.startsWith("--sort"))?.split("=")[1] ?? "pid";
        const by = (p: Process) => (sort.includes("cpu") ? -p.cpu : sort.includes("mem") ? -p.mem : p.pid);
        const rows = [...this.processes].sort((a, b) => by(a) - by(b)).map((p) => [p.user, p.pid, p.cpu.toFixed(1), p.mem.toFixed(1), p.command]);
        return ok(table([["USER", "PID", "%CPU", "%MEM", "COMMAND"], ...rows]));
      },
      pgrep: (args) => {
        const wanted = args.filter((a) => !a.startsWith("-"))[0] ?? "";
        const found = this.processes.filter((p) => p.command.includes(wanted));
        return found.length ? ok(found.map((p) => (args.some((a) => /^-\w*a/.test(a)) ? `${p.pid} ${p.command}` : p.pid)).join("\n")) : { ...ok(), exitCode: 1 };
      },
      kill: (args) => {
        const pids = args.filter((a) => /^\d+$/.test(a)).map(Number);
        if (!pids.length) return fail("kill: usage: kill [-s sigspec | -n signum | -sigspec] pid | jobspec ... or kill -l [sigspec]", 2);
        for (const pid of pids) {
          if (pid === 1) return fail("kill: (1) - Operation not permitted");
          if (!this.processes.some((p) => p.pid === pid)) return fail(`kill: (${pid}) - No such process`);
          this.processes = this.processes.filter((p) => p.pid !== pid);
        }
        return ok();
      },
      uptime: () => {
        const load = this.processes.reduce((sum, p) => sum + p.cpu, 0) / 100;
        return ok(` 10:20:31 up 41 days,  2:07,  1 user,  load average: ${load.toFixed(2)}, ${(load * 1.1).toFixed(2)}, ${(load * 0.9).toFixed(2)}`);
      },
      free: () => {
        const used = Math.round(this.processes.reduce((sum, p) => sum + p.mem, 0) * 40);
        return ok(table([["", "total", "used", "free", "available"], ["Mem:", "3.9Gi", `${(used / 1000).toFixed(1)}Gi`, "0.4Gi", `${((3900 - used) / 1000).toFixed(1)}Gi`], ["Swap:", "0B", "0B", "0B", ""]]));
      },
      df: () => ok(table([["Filesystem", "Size", "Used", "Avail", "Use%", "Mounted on"], ["/dev/sda1", "40G", "33G", "7.0G", "83%", "/"], ["/dev/sdb1", "100G", "21G", "79G", "21%", "/srv"]])),
      ss: () => {
        const rows = [["LISTEN", "0.0.0.0:22", 'users:(("sshd",pid=612,fd=3))'], ["LISTEN", "127.0.0.1:5432", 'users:(("postgres",pid=2201,fd=6))']];
        if (this.running.has("nginx")) rows.push(["LISTEN", "0.0.0.0:80", 'users:(("nginx",pid=5201,fd=6))']);
        for (const port of this.published().keys()) rows.push(["LISTEN", `0.0.0.0:${port}`, 'users:(("docker-proxy",pid=990,fd=4))']);
        return ok(table([["State", "Local Address:Port", "Process"], ...rows]));
      },
      ip: (args) => (args[0]?.startsWith("r") ? ok("default via 10.0.4.1 dev eth0\n10.0.4.0/24 dev eth0 proto kernel scope link src 10.0.4.10") : ok("1: lo: <LOOPBACK,UP>\n    inet 127.0.0.1/8 scope host lo\n2: eth0: <BROADCAST,MULTICAST,UP>\n    inet 10.0.4.10/24 brd 10.0.4.255 scope global eth0")),
      curl: (args) => {
        const url = args.find((a) => /localhost|127\.0\.0\.1|^https?:/.test(a));
        const local = url?.match(/(?:localhost|127\.0\.0\.1)(?::(\d+))?/);
        if (!url || !local) return fail("curl: (6) Could not resolve host. There is no network in here, only localhost.", 6);
        const port = Number(local[1] ?? 80);
        const published = this.published();
        const body = port === 80 && this.running.has("nginx") ? "<h1>Welcome aboard</h1>" : published.get(port);
        if (body === undefined) return fail(`curl: (7) Failed to connect to localhost port ${port}: Connection refused`, 7);
        if (body === null) return fail("curl: (52) Empty reply from server", 52);
        return ok(args.some((a) => /^-\w*I/.test(a)) ? "HTTP/1.1 200 OK\nContent-Type: text/html" : body);
      },
    };
  }

  private async nginxError(files: Parameters<Tool>[1]): Promise<string | undefined> {
    const text = await files.read(NGINX);
    if (text === undefined) return `open() "${NGINX}" failed (2: No such file or directory)`;
    const lines = text.split("\n");
    const bad = lines.findIndex((l) => /^\s*(listen|root|server_name|index)\b/.test(l) && !l.trimEnd().endsWith(";"));
    if (bad >= 0) return `directive "${lines[bad]!.trim().split(/\s+/)[0]}" is not terminated by ";" in ${NGINX}:${bad + 1}`;
    if (text.split("{").length !== text.split("}").length) return `unexpected end of file, expecting "}" in ${NGINX}:${lines.length}`;
    return undefined;
  }
}
