// The terminal's sections: what you're connected to, one-liners people really use, and jobs to
// work through. tests/practice.test.ts types every example and every step's answer.
import type { World } from "./world.ts";

/** What just happened: the command, how it ended, and the pretend server afterwards. */
export type Ran = { command: string; exitCode: number; stdout: string; world: World; read: (path: string) => Promise<string | undefined> };
export type Step = { goal: string; answer: string; done: (ran: Ran) => boolean | Promise<boolean> };
export type Job = { id: string; level: 1 | 2 | 3; title: string; story: string; steps: Step[]; lesson: string; setup?: (world: World) => void };
export type Section = { id: string; name: string; slug: string; cwd: string; real: boolean; welcome: string; examples: { why: string; command: string }[]; jobs: Job[] };

/** Done when a command like this was run. `any` also accepts one that ended in an error. */
const ran = (pattern: RegExp, any = false) => (r: Ran) => pattern.test(r.command) && (any || r.exitCode === 0);
const shop = (r: Ran, name: string) => r.world.kube.deployments.find((d) => d.ns === "shop" && d.name === name);
const box = (r: Ran, name: string) => r.world.docker.containers.find((c) => c.name === name);

const NGINX = `server {
    listen 80;
    server_name shop.example
    root /var/www/shop;
}
`;
const MAIN_TF = `resource "aws_s3_bucket" "logs" {
  bucket = "shop-logs"
}

resource "aws_instance" "web" {
  ami           = "ami-0abc1234"
  instance_type = "t3.small"
}

output "web_id" {
  value = aws_instance.web.id
}
`;

/** Files that only the free terminal has; the drills keep to the small set in fixtures.ts. */
export const EXTRA_FILES: Record<string, string> = {
  "/etc/nginx/nginx.conf": NGINX,
  "/home/user/infra/main.tf": MAIN_TF,
  "/home/user/notes-app/Dockerfile": "FROM python:3.14-slim\nWORKDIR /srv\nCOPY requirements.txt .\nRUN pip install -r requirements.txt\nCOPY . .\nCMD [\"python\", \"app.py\"]\n",
  "/home/user/notes-app/app.py": 'print("listening on 8000")\n',
  "/home/user/notes-app/requirements.txt": "flask==3.1.2\n",
  "/home/user/k8s/notes.yaml": "apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: notes\n  namespace: shop\nspec:\n  replicas: 2\n  selector:\n    matchLabels:\n      app: notes\n  template:\n    metadata:\n      labels:\n        app: notes\n    spec:\n      containers:\n        - name: notes\n          image: nginx:1.29\n",
  "/home/user/site/index.html": "<h1>Christmas opening hours</h1>\n",
  "/home/user/site/css/site.css": "body { font-family: sans-serif }\n",
};

const applied = async (r: Ran, address: string) => r.world.terraform.state.has(address);

export const SECTIONS: Section[] = [
  {
    id: "bash",
    name: "General Bash",
    slug: "bash",
    cwd: "/home/user",
    real: true,
    welcome: "Connected to web-1, a small web server. The Bash is real; the services and processes are practice ones.",
    examples: [
      { why: "Who is hitting the site hardest?", command: "awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -5" },
      { why: "Which pages give errors?", command: "awk '$9 >= 400 {print $9, $7}' access.log | sort | uniq -c | sort -rn" },
      { why: "How many errors in each hour?", command: "grep ERROR app.log | cut -c1-13 | uniq -c" },
      { why: "Everything around an error, for context", command: "grep -B1 -A1 'connection refused' app.log" },
      { why: "What is eating the CPU?", command: "ps aux --sort=-%cpu | head -4" },
      { why: "What is listening, and on which address?", command: "ss -tlnp" },
      { why: "Total memory of the production servers", command: "awk -F, '$2 == \"production\" {sum += $5} END {print sum \" GB\"}' servers.csv" },
      { why: "One setting out of a JSON file", command: "jq -r '.database.host' config.json" },
      { why: "Do something for every line of a file", command: "tail -n +2 servers.csv | while IFS=, read -r name env _; do echo \"$name is in $env\"; done" },
      { why: "Pack up a folder with today's date", command: "tar -czf \"scripts-$(date +%F).tar.gz\" scripts && ls *.tar.gz" },
    ],
    jobs: [
      {
        id: "scanner",
        level: 1,
        title: "Someone is poking at the site",
        story: "The log is full of 404s for pages you've never had. Find out who it is.",
        steps: [
          { goal: "Show only the 404 lines of access.log", answer: "grep ' 404 ' access.log", done: (r) => /404/.test(r.command) && r.stdout.includes("wp-login") && !r.stdout.includes("/api/decks") },
          { goal: "Count requests per address, busiest first", answer: "awk '{print $1}' access.log | sort | uniq -c | sort -rn", done: (r) => /^\s*4 192\.0\.2\.55/.test(r.stdout) || /^\s*4 192/m.test(r.stdout) },
          { goal: "Save every line from 192.0.2.55 to scanner.txt", answer: "grep '^192.0.2.55 ' access.log > scanner.txt", done: async (r) => ((await r.read("scanner.txt")) ?? "").trim().split("\n").filter((l) => l.startsWith("192.0.2.55")).length === 4 },
        ],
        lesson: "awk, sort, uniq -c, sort -rn is the most useful pipe in operations. It answers \"which one, and how often?\" for any log.",
      },
      {
        id: "nginx",
        level: 2,
        title: "nginx won't start",
        story: "A colleague edited the configuration and went home. The shop is down.",
        steps: [
          { goal: "See what state nginx is in", answer: "systemctl status nginx", done: ran(/systemctl\s+status\s+nginx/, true) },
          { goal: "Find the reason, from its log or by testing the configuration", answer: "nginx -t", done: ran(/nginx -t|journalctl/, true) },
          { goal: "Fix line 3 of /etc/nginx/nginx.conf: it needs a ; at the end", answer: "sed -i '3s/$/;/' /etc/nginx/nginx.conf", done: async (r) => /server_name shop\.example;/.test((await r.read("/etc/nginx/nginx.conf")) ?? "") },
          { goal: "Test it again, then start nginx", answer: "nginx -t && systemctl restart nginx", done: (r) => r.world.linux.running.has("nginx") },
          { goal: "Prove that the shop answers", answer: "curl -s localhost", done: ran(/curl/) },
        ],
        lesson: "Status, log, fix, test, restart, prove. `nginx -t` before every reload would have saved the evening.",
      },
      {
        id: "runaway",
        level: 2,
        title: "The server is crawling",
        story: "Pages take ten seconds. Nothing was deployed today.",
        steps: [
          { goal: "Look at the load", answer: "uptime", done: ran(/uptime|top|\bps\b/) },
          { goal: "List processes, the hungriest first", answer: "ps aux --sort=-%cpu | head", done: (r) => /\bps\b/.test(r.command) && /cpu|mem/.test(r.command) && r.stdout.includes("4312") },
          { goal: "Stop the image script politely, so it can clean up", answer: "kill 4312", done: (r) => !r.world.linux.processes.some((p) => p.pid === 4312) && !/-9|KILL/.test(r.command) },
          { goal: "Check that the load is back to normal", answer: "uptime", done: ran(/uptime|\bps\b/) },
        ],
        lesson: "Plain kill asks; kill -9 doesn't give the program a chance to finish writing. Next time, run a job like that with `nice`.",
      },
      {
        id: "report",
        level: 3,
        title: "Write the morning report",
        story: "You type the same three commands every morning. Make a script of them.",
        steps: [
          {
            goal: "Create report.sh with a safe start: the bash line, then set -euo pipefail",
            answer: "printf '%s\\n' '#!/usr/bin/env bash' 'set -euo pipefail' > report.sh",
            done: async (r) => /^#!.*bash\s*\n(?:.*\n)*?set -euo pipefail/.test((await r.read("report.sh")) ?? ""),
          },
          { goal: "Add a line that prints how many ERROR lines app.log has", answer: "echo 'echo \"errors: $(grep -c ERROR app.log)\"' >> report.sh", done: async (r) => /grep.*ERROR/.test((await r.read("report.sh")) ?? "") },
          { goal: "Make it executable", answer: "chmod +x report.sh", done: ran(/chmod\s+(\+x|u\+x|a\+x|7[0-7]{2})\s+\S*report\.sh/) },
          { goal: "Run it", answer: "./report.sh", done: (r) => /report\.sh/.test(r.command) && r.exitCode === 0 && /\b3\b/.test(r.stdout) },
        ],
        lesson: "grep -c exits with 1 when it counts zero, and set -e would stop the script there. Add `|| true` before you trust it on a good day.",
      },
    ],
  },
  {
    id: "docker",
    name: "Docker",
    slug: "docker",
    cwd: "/home/user",
    real: false,
    welcome: "Connected to a practice Docker engine: a shop with a website, an API and a database. The API is down.",
    examples: [
      { why: "Everything, including what has stopped", command: "docker ps -a" },
      { why: "Why did it stop?", command: "docker logs --tail 20 api" },
      { why: "What does the container think its settings are?", command: "docker inspect api | jq '.[0].Config.Env'" },
      { why: "Which containers share a network?", command: "docker network inspect shop | jq '.[0].Containers'" },
      { why: "What is using the disk?", command: "docker system df" },
      { why: "The biggest images first", command: "docker images | tail -n +2 | sort -k4 -hr | head -3" },
      { why: "Who is using memory right now?", command: "docker stats --no-stream" },
      { why: "Is the database ready?", command: "docker exec db pg_isready" },
    ],
    jobs: [
      {
        id: "first",
        level: 1,
        title: "Build it and run it",
        story: "notes-app has a Dockerfile, and nobody has ever built it.",
        steps: [
          { goal: "Build the image notes:1.0 from the folder notes-app", answer: "docker build -t notes:1.0 notes-app", done: (r) => r.world.docker.images.some((i) => i.name === "notes" && i.tag === "1.0") },
          { goal: "Run it in the background as `notes`, with your port 8000 going to its port 8000", answer: "docker run -d --name notes -p 8000:8000 notes:1.0", done: (r) => Boolean(box(r, "notes")?.up && box(r, "notes")!.ports.some(([h, p]) => h === 8000 && p === 8000)) },
          { goal: "Check that it answers", answer: "curl localhost:8000", done: ran(/curl.*8000/) },
          { goal: "Read its logs", answer: "docker logs notes", done: ran(/docker (container )?logs .*notes/) },
          { goal: "Stop it and remove it", answer: "docker rm -f notes", done: (r) => !box(r, "notes") },
        ],
        lesson: "-p is host:container. Most \"it isn't answering\" problems are those two the wrong way round, or a program that listens on 127.0.0.1 inside the container.",
      },
      {
        id: "api",
        level: 2,
        title: "The API can't find its database",
        story: "The API worked on a laptop. Here it stops as soon as it starts, while the database is running fine.",
        steps: [
          { goal: "Find the stopped API container", answer: "docker ps -a", done: ran(/docker (ps|container ls).*-\w*a/) },
          { goal: "Read why it stopped", answer: "docker logs api", done: ran(/docker (container )?logs .*api/) },
          { goal: "Look at its settings: which database host was it given?", answer: "docker inspect -f '{{.Config.Env}}' api", done: ran(/docker (container )?inspect.*api/) },
          { goal: "Remove the broken container", answer: "docker rm api", done: (r) => !box(r, "api") || Boolean(box(r, "api")?.up) },
          { goal: "Start it again as `api` on the network shop, with DB_HOST=db and port 3000 published (image shop-api:2.1.0)", answer: "docker run -d --name api --network shop -e DB_HOST=db -p 3000:3000 shop-api:2.1.0", done: (r) => Boolean(box(r, "api")?.up) },
          { goal: "Prove that it works", answer: "curl localhost:3000", done: ran(/curl.*3000/) },
        ],
        lesson: "Inside a container, localhost is the container itself. Use the other container's name, on a network you made.",
      },
      {
        id: "disk",
        level: 2,
        title: "No space left on device",
        story: "The build server is full, and it is Docker's doing.",
        steps: [
          { goal: "See what takes the space", answer: "docker system df", done: ran(/docker system df/) },
          { goal: "Remove the stopped containers", answer: "docker container prune -f", done: (r) => r.world.docker.containers.every((c) => c.up) },
          { goal: "Remove every image that no container uses", answer: "docker image prune -a -f", done: (r) => !r.world.docker.images.some((i) => i.name === "node") },
          { goal: "Clear the build cache", answer: "docker builder prune -f", done: (r) => r.world.docker.cacheMb === 0 },
          { goal: "Check that the database is still running", answer: "docker ps", done: (r) => /docker (ps|container ls)/.test(r.command) && r.stdout.includes("postgres") },
        ],
        lesson: "Pruning never touches named volumes unless you say --volumes. Read that flag twice before you use it.",
      },
    ],
  },
  {
    id: "kubernetes",
    name: "Kubernetes",
    slug: "kubernetes",
    cwd: "/home/user",
    real: false,
    welcome: "Connected to a practice cluster: three nodes, and a shop in the namespace `shop`. Two apps are unwell. `k` is short for kubectl.",
    examples: [
      { why: "What isn't healthy, anywhere?", command: "kubectl get pods -A | grep -v Running" },
      { why: "What has the cluster been complaining about?", command: "kubectl get events -n shop --sort-by=.lastTimestamp" },
      { why: "Which image does everything run?", command: "kubectl get deploy -n shop -o json | jq -r '.items[] | .metadata.name + \" \" + .spec.template.spec.containers[0].image'" },
      { why: "What did it say before it crashed?", command: "kubectl logs -n shop deploy/api --previous" },
      { why: "Does the Service have anyone behind it?", command: "kubectl get endpoints -n shop" },
      { why: "Which pods run on which node?", command: "kubectl get pods -n shop -o wide" },
      { why: "Stop typing -n shop", command: "kubectl config set-context --current --namespace=shop" },
      { why: "How many pods restart a lot?", command: "kubectl get pods -A -o json | jq '[.items[] | select(.status.containerStatuses[0].restartCount > 5)] | length'" },
    ],
    jobs: [
      {
        id: "pull",
        level: 1,
        title: "The new version never arrived",
        story: "Someone released a new `web` this morning. The pods don't start.",
        steps: [
          { goal: "List the pods in the namespace shop", answer: "kubectl get pods -n shop", done: ran(/(kubectl|k) get (pods?|po|all)/) },
          { goal: "Find out why web isn't starting", answer: "kubectl get events -n shop", done: (r) => /describe|events/.test(r.command) && r.stdout.includes("nginx:1.92") },
          { goal: "Put the last good version back", answer: "kubectl rollout undo deployment/web -n shop", done: (r) => ["nginx:1.28", "nginx:1.29"].includes(shop(r, "web")?.image ?? "") },
          { goal: "Watch the rollout finish", answer: "kubectl rollout status deployment/web -n shop", done: ran(/rollout status/) },
        ],
        lesson: "ImagePullBackOff is a wrong name, a wrong tag or a missing login. Undo first, and look for the typo (1.92) afterwards.",
      },
      {
        id: "crash",
        level: 2,
        title: "CrashLoopBackOff at the checkout",
        story: "`api` has restarted 14 times, and its log looks fine.",
        steps: [
          { goal: "Read the log of the crashed container, not the new one", answer: "kubectl logs -n shop deploy/api --previous", done: ran(/logs.*(--previous|-p\b)/) },
          { goal: "Look for the reason it was stopped", answer: "kubectl describe pod -n shop $(kubectl get pods -n shop -l app=api -o name | head -1 | cut -d/ -f2)", done: (r) => r.stdout.includes("OOMKilled") },
          { goal: "Give it 256Mi of memory", answer: "kubectl set resources deployment/api -n shop --limits=memory=256Mi", done: (r) => (shop(r, "api")?.memory ?? 0) >= 256 },
          { goal: "Check that it stays up", answer: "kubectl rollout status deployment/api -n shop", done: ran(/rollout status|get (pods?|po|deploy)/) },
        ],
        lesson: "Exit code 137 with OOMKilled is the memory limit. The app never knew, so its own log can't tell you.",
      },
      {
        id: "service",
        level: 2,
        title: "Healthy pods, dead Service",
        story: "`api` is running, and still the website gets \"connection refused\" from it.",
        setup: (world) => {
          world.kube.deployments.find((d) => d.name === "api")!.memory = 256;
          world.kube.deployments.find((d) => d.name === "web")!.image = "nginx:1.29";
        },
        steps: [
          { goal: "Try it from inside the web pod", answer: "kubectl exec -n shop deploy/web -- curl -s http://api:3000", done: ran(/exec.*curl.*api/, true) },
          { goal: "See whether the Service has any endpoints", answer: "kubectl get endpoints api -n shop", done: ran(/(endpoints|ep)\b|describe (svc|service)/) },
          { goal: "Compare the Service's selector with the pods' labels", answer: "kubectl get svc -n shop -o wide; kubectl get pods -n shop --show-labels", done: ran(/svc|service|labels/) },
          { goal: "Point the selector at app=api", answer: "kubectl set selector service/api app=api -n shop", done: (r) => r.world.kube.services.some((s) => s.name === "api" && s.selector === "app=api") },
          { goal: "Try it from the web pod again", answer: "kubectl exec -n shop deploy/web -- curl -s http://api:3000", done: ran(/exec.*curl.*api/) },
        ],
        lesson: "Empty endpoints mean that no ready pod matches the selector. Check that before DNS, the network or the app.",
      },
      {
        id: "drain",
        level: 3,
        title: "Take a node out for repair",
        story: "worker-1 needs a new disk. Nobody should notice.",
        steps: [
          { goal: "Release the notes app first: apply k8s/notes.yaml", answer: "kubectl apply -f k8s/notes.yaml", done: (r) => Boolean(shop(r, "notes")) },
          { goal: "See what runs on worker-1", answer: "kubectl get pods -A -o wide | grep worker-1", done: (r) => /wide/.test(r.command) && r.stdout.includes("worker-1") },
          { goal: "Empty worker-1. It will refuse once: read why", answer: "kubectl drain worker-1 --ignore-daemonsets", done: (r) => r.world.kube.drained.has("worker-1") },
          { goal: "Check that everything moved", answer: "kubectl get pods -n shop -o wide", done: ran(/get (pods?|po).*wide/) },
          { goal: "The disk is in. Let worker-1 take pods again", answer: "kubectl uncordon worker-1", done: (r) => !r.world.kube.cordoned.has("worker-1") },
        ],
        lesson: "Uncordon doesn't bring the old pods back; new ones land there in time. With a PodDisruptionBudget the drain would also wait for replacements.",
      },
    ],
  },
  {
    id: "terraform",
    name: "Terraform",
    slug: "terraform",
    cwd: "/home/user/infra",
    real: false,
    welcome: "Connected to a practice project in ~/infra: a bucket and a server. Edit main.tf with sed or >>, and plan as often as you like.",
    examples: [
      { why: "Start here, in every new copy of a project", command: "terraform init" },
      { why: "What the pipeline checks before anyone reads it", command: "terraform fmt -check && terraform validate" },
      { why: "What would change? Save the plan", command: "terraform plan -out tfplan" },
      { why: "Do exactly what was planned", command: "terraform apply tfplan" },
      { why: "What does Terraform look after here?", command: "terraform state list" },
      { why: "Use an output in a script", command: "terraform output -json | jq -r '.web_id.value'" },
      { why: "Has anyone changed something by hand? (2 means yes)", command: "terraform plan -detailed-exitcode > /dev/null; echo $?" },
      { why: "Rebuild one server, on purpose", command: "terraform plan -replace=aws_instance.web" },
    ],
    jobs: [
      {
        id: "first",
        level: 1,
        title: "From nothing to running",
        story: "The code is written and nothing exists yet.",
        steps: [
          { goal: "Prepare the folder", answer: "terraform init", done: (r) => r.world.terraform.ready },
          { goal: "Preview, and save the plan to tfplan", answer: "terraform plan -out tfplan", done: (r) => r.world.terraform.saved.has("tfplan") },
          { goal: "Apply that plan", answer: "terraform apply tfplan", done: (r) => applied(r, "aws_instance.web") },
          { goal: "Make the server a t3.medium in main.tf", answer: "sed -i 's/t3.small/t3.medium/' main.tf", done: async (r) => /t3\.medium/.test((await r.read("/home/user/infra/main.tf")) ?? "") },
          { goal: "Plan again: is it ~ or -/+?", answer: "terraform plan", done: ran(/terraform plan/) },
          { goal: "Apply it", answer: "terraform apply -auto-approve", done: (r) => r.world.terraform.state.get("aws_instance.web")?.instance_type === "t3.medium" },
        ],
        lesson: "~ changes it in place, -/+ destroys and recreates. The habit is to look for -/+ before reading anything else.",
      },
      {
        id: "drift",
        level: 2,
        title: "Somebody clicked in the console",
        story: "The server is bigger than the code says, and so is the bill.",
        setup: (world) => {
          world.terraform.ready = true;
          world.terraform.state.set("aws_s3_bucket.logs", { id: "s3_-0a1", bucket: "shop-logs" });
          world.terraform.state.set("aws_instance.web", { id: "ins-0b2", ami: "ami-0abc1234", instance_type: "t3.small" });
          world.terraform.drift("aws_instance.web", "instance_type", "m7i.4xlarge");
        },
        steps: [
          { goal: "See what differs from the code", answer: "terraform plan", done: (r) => r.stdout.includes("m7i.4xlarge") },
          { goal: "The code is right. Put the server back", answer: "terraform apply -auto-approve", done: (r) => !r.world.terraform.state.get("aws_instance.web")?.["real:instance_type"] },
          { goal: "Check that code and reality agree, by exit code", answer: "terraform plan -detailed-exitcode", done: (r) => /detailed-exitcode/.test(r.command) && r.exitCode === 0 },
        ],
        lesson: "Run that last command every night in CI and drift tells you about itself. If the click was right, change the code instead.",
      },
      {
        id: "rename",
        level: 3,
        title: "A rename that wants to delete everything",
        story: "`logs` is a poor name for the bucket. You'd like `access_logs`, with its contents intact.",
        setup: (world) => {
          world.terraform.ready = true;
          world.terraform.state.set("aws_s3_bucket.logs", { id: "s3_-0a1", bucket: "shop-logs" });
          world.terraform.state.set("aws_instance.web", { id: "ins-0b2", ami: "ami-0abc1234", instance_type: "t3.small" });
        },
        steps: [
          { goal: "Rename the resource in main.tf to access_logs", answer: "sed -i 's/\"aws_s3_bucket\" \"logs\"/\"aws_s3_bucket\" \"access_logs\"/' main.tf", done: async (r) => /"aws_s3_bucket" "access_logs"/.test((await r.read("/home/user/infra/main.tf")) ?? "") },
          { goal: "Plan, and read what it would do to the bucket", answer: "terraform plan", done: (r) => r.stdout.includes("aws_s3_bucket.logs will be destroyed") },
          { goal: "Add a moved block, from aws_s3_bucket.logs to aws_s3_bucket.access_logs", answer: "printf 'moved {\\n  from = aws_s3_bucket.logs\\n  to   = aws_s3_bucket.access_logs\\n}\\n' >> main.tf", done: async (r) => /moved\s*\{[^}]*from\s*=\s*aws_s3_bucket\.logs[^}]*to\s*=\s*aws_s3_bucket\.access_logs/.test((await r.read("/home/user/infra/main.tf")) ?? "") },
          { goal: "Plan again: nothing may be destroyed", answer: "terraform plan", done: (r) => r.stdout.includes("has moved to") && !r.stdout.includes("destroyed") },
          { goal: "Apply", answer: "terraform apply -auto-approve", done: (r) => applied(r, "aws_s3_bucket.access_logs") },
        ],
        lesson: "Terraform knows a resource by its address, so a new name is a new resource, unless you tell it. `moved` tells everyone who applies after you, too.",
      },
      {
        id: "import",
        level: 3,
        title: "Adopt a bucket that was made by hand",
        story: "shop-uploads-2024 was made in the console two years ago. It has to be looked after like the rest.",
        setup: (world) => void (world.terraform.ready = true),
        steps: [
          { goal: "Write the resource aws_s3_bucket.uploads for the bucket shop-uploads-2024, in uploads.tf", answer: "printf 'resource \"aws_s3_bucket\" \"uploads\" {\\n  bucket = \"shop-uploads-2024\"\\n}\\n' > uploads.tf", done: async (r) => /"aws_s3_bucket" "uploads"[^}]*shop-uploads-2024/.test((await r.read("/home/user/infra/uploads.tf")) ?? "") },
          { goal: "Import the real bucket into it", answer: "terraform import aws_s3_bucket.uploads shop-uploads-2024", done: (r) => applied(r, "aws_s3_bucket.uploads") },
          { goal: "Check that it is in the state", answer: "terraform state list", done: (r) => /state (list|show)/.test(r.command) && r.stdout.includes("uploads") },
        ],
        lesson: "Import links the two; it doesn't write the code. An `import` block does the same job inside a plan, so it can be reviewed.",
      },
    ],
  },
  {
    id: "aws",
    name: "AWS",
    slug: "aws-identity",
    cwd: "/home/user",
    real: false,
    welcome: "Connected to a practice AWS account as `you`. Something is costing money, something is open, and a key has leaked. No real account is touched.",
    examples: [
      { why: "First, always: who am I, and in which account?", command: "aws sts get-caller-identity" },
      { why: "What is running, and how big is it?", command: "aws ec2 describe-instances | jq -r '.Reservations[].Instances[] | [.Tags[0].Value, .InstanceType, .State.Name] | @tsv'" },
      { why: "Where does the money go this month?", command: "aws ce get-cost-and-usage --time-period Start=2026-12-01,End=2026-12-25 --granularity MONTHLY --metrics UnblendedCost | jq -r '.ResultsByTime[0].Groups[] | .Metrics.UnblendedCost.Amount + \"  \" + .Keys[0]' | sort -rn" },
      { why: "Which ports are open to the whole world?", command: "aws ec2 describe-security-groups | jq -r '.SecurityGroups[].IpPermissions[] | select(.IpRanges[].CidrIp == \"0.0.0.0/0\") | .FromPort'" },
      { why: "What is in this bucket?", command: "aws s3 ls s3://shop-invoices --recursive" },
      { why: "What would be uploaded? Look first", command: "aws s3 sync site s3://shop-assets --dryrun" },
      { why: "What is the function complaining about?", command: "aws logs tail /aws/lambda/checkout --since 1h | grep -E 'ERROR|REPORT'" },
      { why: "Which logs are kept, and paid for, for ever?", command: "aws logs describe-log-groups | jq -r '.logGroups[] | select(.retentionInDays == null) | .logGroupName'" },
    ],
    jobs: [
      {
        id: "site",
        level: 1,
        title: "Publish the Christmas opening hours",
        story: "The new page is in the folder `site`, and the shop's website is served from a bucket.",
        steps: [
          { goal: "Check which account you're in", answer: "aws sts get-caller-identity", done: ran(/sts get-caller-identity/) },
          { goal: "List the buckets", answer: "aws s3 ls", done: ran(/s3 ls|list-buckets/) },
          { goal: "Try the upload of `site` to shop-assets without doing it", answer: "aws s3 sync site s3://shop-assets --dryrun", done: ran(/s3 (sync|cp).*--dryrun/) },
          { goal: "Now do it", answer: "aws s3 sync site s3://shop-assets", done: (r) => Boolean(r.world.aws.buckets.get("shop-assets")?.objects.has("css/site.css")) },
          { goal: "See the files in the bucket", answer: "aws s3 ls s3://shop-assets --recursive", done: ran(/s3 ls s3:\/\/shop-assets/) },
        ],
        lesson: "sync only sends what changed. With --delete it also removes what you no longer have, which is why --dryrun comes first.",
      },
      {
        id: "leak",
        level: 2,
        title: "A key is on GitHub",
        story: "GitHub has written to say that AKIAIOSFODNN7EXAMPLE, a key of the user `deploy`, is in a public repository.",
        steps: [
          { goal: "Make the key useless, without deleting it yet", answer: "aws iam update-access-key --user-name deploy --access-key-id AKIAIOSFODNN7EXAMPLE --status Inactive", done: (r) => !r.world.aws.keys.some((k) => k.AccessKeyId.includes("IOSFODNN7") && k.Status === "Active") },
          { goal: "See what it was used for", answer: "aws cloudtrail lookup-events --lookup-attributes AttributeKey=AccessKeyId,AttributeValue=AKIAIOSFODNN7EXAMPLE | jq -r '.Events[].EventName'", done: (r) => /lookup-events/.test(r.command) && r.stdout.includes("RunInstances") },
          { goal: "It started a machine. Find the odd one out", answer: "aws ec2 describe-instances | jq -r '.Reservations[].Instances[] | .InstanceId + \" \" + .InstanceType'", done: (r) => /describe-instances/.test(r.command) && r.stdout.includes("m7i.4xlarge") },
          { goal: "Stop that instance, keeping it as evidence", answer: "aws ec2 stop-instances --instance-ids i-0a1b2c3d4e5f60003", done: (r) => r.world.aws.instances.some((i) => i.id.endsWith("3") && i.state === "stopped") },
          { goal: "Nothing still uses the old key. Delete it", answer: "aws iam delete-access-key --user-name deploy --access-key-id AKIAIOSFODNN7EXAMPLE", done: (r) => !r.world.aws.keys.some((k) => k.AccessKeyId.includes("IOSFODNN7")) },
        ],
        lesson: "Stop it, see what it did, undo that, then delete. Cleaning the git history comes last: the key was copied within minutes. Better still, have no keys to leak: use roles and OIDC.",
      },
      {
        id: "open",
        level: 2,
        title: "Two doors left open",
        story: "The audit found SSH open to the world, and a bucket of invoices that anyone can read.",
        steps: [
          { goal: "Look at the security group's rules", answer: "aws ec2 describe-security-groups", done: ran(/describe-security-groups/) },
          { goal: "Close port 22 to 0.0.0.0/0 on sg-0abc1234", answer: "aws ec2 revoke-security-group-ingress --group-id sg-0abc1234 --protocol tcp --port 22 --cidr 0.0.0.0/0", done: (r) => !r.world.aws.rules.some((x) => x.port === 22 && x.cidr === "0.0.0.0/0") },
          { goal: "Ask whether shop-invoices is public", answer: "aws s3api get-bucket-policy-status --bucket shop-invoices", done: ran(/get-bucket-policy-status|get-public-access-block/, true) },
          { goal: "Block all public access to it", answer: "aws s3api put-public-access-block --bucket shop-invoices --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true", done: (r) => r.world.aws.buckets.get("shop-invoices")?.public === false },
          { goal: "Turn on versioning, so nothing can be lost by accident", answer: "aws s3api put-bucket-versioning --bucket shop-invoices --versioning-configuration Status=Enabled", done: (r) => r.world.aws.buckets.get("shop-invoices")?.versioning === true },
        ],
        lesson: "Turn on the block for the whole account, not bucket by bucket. For SSH, use Session Manager and have no port open at all.",
      },
    ],
  },
];
