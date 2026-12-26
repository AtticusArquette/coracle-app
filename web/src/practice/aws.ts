// An AWS account with a few things wrong in it. Answers are JSON, as from the real CLI, so jq works.
import { cannot, fail, json, ok, parse, pick, type Files, type Reply, type Tool } from "./kit.ts";

type Bucket = { objects: Map<string, number>; public: boolean; versioning: boolean };
type Instance = { id: string; name: string; type: string; state: "running" | "stopped"; ip: string | null };
type Rule = { port: number; cidr: string };
const ACCOUNT = "111122223333"; // the account number AWS uses in its own examples
const TAKES = ["region", "profile", "output", "query", "bucket", "user-name", "access-key-id", "status", "instance-ids", "filters", "group-id", "group-ids", "protocol", "port", "cidr", "log-group-name", "retention-in-days", "since", "lookup-attributes", "max-results", "time-period", "granularity", "metrics", "group-by", "public-access-block-configuration", "versioning-configuration", "acl", "name", "prefix", "log-group-name-prefix", "max-items"];

export class Aws {
  buckets = new Map<string, Bucket>([
    ["shop-assets", { objects: new Map([["index.html", 5120], ["app.js", 88211]]), public: false, versioning: true }],
    ["shop-invoices", { objects: new Map([["2026/11/inv-1001.pdf", 48211], ["2026/12/inv-1002.pdf", 51002]]), public: true, versioning: false }],
    ["shop-tfstate", { objects: new Map([["prod.tfstate", 21044]]), public: false, versioning: true }],
  ]);
  keys = [
    { UserName: "deploy", AccessKeyId: "AKIAIOSFODNN7EXAMPLE", Status: "Active", CreateDate: "2024-02-11T09:12:00Z" },
    { UserName: "deploy", AccessKeyId: "AKIAI44QH8DHBEXAMPLE", Status: "Active", CreateDate: "2026-12-01T10:00:00Z" },
  ];
  instances: Instance[] = [
    { id: "i-0a1b2c3d4e5f60001", name: "web-1", type: "t3.small", state: "running", ip: "203.0.113.10" },
    { id: "i-0a1b2c3d4e5f60002", name: "bastion", type: "t3.micro", state: "running", ip: "203.0.113.11" },
    { id: "i-0a1b2c3d4e5f60003", name: "load-test", type: "m7i.4xlarge", state: "running", ip: null },
  ];
  rules: Rule[] = [{ port: 443, cidr: "0.0.0.0/0" }, { port: 22, cidr: "0.0.0.0/0" }];
  retention = new Map<string, number | null>([["/aws/lambda/checkout", null], ["/aws/lambda/thumbnails", 14]]);

  tools(): Record<string, Tool> {
    return { aws: (args, files) => this.run(args, files) };
  }

  private async run(args: string[], files: Files): Promise<Reply> {
    const { words, flags } = parse(args, TAKES);
    const [service, verb, ...rest] = words;
    if (flags.has("version")) return ok("aws-cli/2.33.0 (practice)");
    if (flags.has("query")) return cannot("--query isn't in this imitation. Leave it out and pipe the answer to jq.");
    if (pick(flags, "output") && !["json"].includes(flags.get("output")!)) return cannot("only json here, which is what jq wants anyway.");
    const need = (name: string) => fail(`\naws: error: the following arguments are required: --${name}`, 252);
    switch (`${service} ${verb}`) {
      case "sts get-caller-identity":
        return json({ UserId: "AIDACKCEVSQ6C2EXAMPLE", Account: ACCOUNT, Arn: `arn:aws:iam::${ACCOUNT}:user/you` });
      case "iam list-users":
        return json({ Users: ["you", "deploy"].map((u) => ({ UserName: u, Arn: `arn:aws:iam::${ACCOUNT}:user/${u}` })) });
      case "iam list-access-keys":
        return json({ AccessKeyMetadata: this.keys.filter((k) => k.UserName === (flags.get("user-name") ?? "you")) });
      case "iam update-access-key":
      case "iam delete-access-key": {
        const id = flags.get("access-key-id");
        if (!id) return need("access-key-id");
        const key = this.keys.find((k) => k.AccessKeyId === id && k.UserName === (flags.get("user-name") ?? "you"));
        if (!key) return fail(`\nAn error occurred (NoSuchEntity) when calling the ${verb === "delete-access-key" ? "DeleteAccessKey" : "UpdateAccessKey"} operation: The Access Key with id ${id} cannot be found. (Is --user-name right?)`, 254);
        if (verb === "delete-access-key") this.keys = this.keys.filter((k) => k !== key);
        else if (!["Active", "Inactive"].includes(flags.get("status") ?? "")) return need("status");
        else key.Status = flags.get("status")!;
        return ok();
      }
      case "cloudtrail lookup-events": {
        const wanted = flags.get("lookup-attributes")?.match(/AttributeValue=([\w-]+)/)?.[1];
        const events = [
          ["2026-12-25T03:12:44Z", "ListBuckets", "AKIAIOSFODNN7EXAMPLE", "198.51.100.77"],
          ["2026-12-25T03:12:51Z", "GetObject", "AKIAIOSFODNN7EXAMPLE", "198.51.100.77"],
          ["2026-12-25T03:14:02Z", "RunInstances", "AKIAIOSFODNN7EXAMPLE", "198.51.100.77"],
          ["2026-12-25T08:00:10Z", "PutObject", "AKIAI44QH8DHBEXAMPLE", "203.0.113.10"],
        ].filter((e) => !wanted || e.includes(wanted));
        return json({ Events: events.map(([EventTime, EventName, AccessKeyId, SourceIPAddress]) => ({ EventTime, EventName, Username: "deploy", AccessKeyId, SourceIPAddress })) });
      }
      case "ec2 describe-instances": {
        const wanted = [...(flags.get("filters") ?? "").matchAll(/Name=([\w:-]+),Values=([\w.-]+)/g)];
        const list = this.instances.filter((i) => wanted.every(([, k, v]) => (k === "instance-state-name" ? i.state === v : k === "tag:Name" ? i.name === v : k === "instance-type" ? i.type === v : true)));
        return json({ Reservations: list.map((i) => ({ Instances: [{ InstanceId: i.id, InstanceType: i.type, State: { Name: i.state }, ...(i.ip && { PublicIpAddress: i.ip }), Tags: [{ Key: "Name", Value: i.name }] }] })) });
      }
      case "ec2 stop-instances":
      case "ec2 start-instances":
      case "ec2 terminate-instances": {
        const ids = [flags.get("instance-ids"), verb, ...rest].filter((x): x is string => Boolean(x?.startsWith("i-")));
        if (!ids.length) return need("instance-ids");
        const found = this.instances.filter((i) => ids.includes(i.id));
        if (found.length < ids.length) return fail(`\nAn error occurred (InvalidInstanceID.NotFound): The instance ID '${ids.find((id) => !found.some((i) => i.id === id))}' does not exist`, 254);
        if (verb === "terminate-instances") this.instances = this.instances.filter((i) => !found.includes(i));
        for (const i of found) i.state = verb === "start-instances" ? "running" : "stopped";
        return json({ StoppingInstances: found.map((i) => ({ InstanceId: i.id, CurrentState: { Name: verb === "start-instances" ? "pending" : "stopping" } })) });
      }
      case "ec2 describe-security-groups":
        return json({ SecurityGroups: [{ GroupId: "sg-0abc1234", GroupName: "web", IpPermissions: this.rules.map((r) => ({ IpProtocol: "tcp", FromPort: r.port, ToPort: r.port, IpRanges: [{ CidrIp: r.cidr }] })) }] });
      case "ec2 revoke-security-group-ingress":
      case "ec2 authorize-security-group-ingress": {
        if (flags.get("group-id") !== "sg-0abc1234") return fail(`\nAn error occurred (InvalidGroup.NotFound): The security group '${flags.get("group-id") ?? ""}' does not exist`, 254);
        const rule = { port: Number(flags.get("port")), cidr: flags.get("cidr") ?? "" };
        if (!rule.port || !rule.cidr) return need(rule.port ? "cidr" : "port");
        const same = (r: Rule) => r.port === rule.port && r.cidr === rule.cidr;
        if (verb!.startsWith("revoke")) {
          if (!this.rules.some(same)) return fail("\nAn error occurred (InvalidPermission.NotFound): The specified rule does not exist in this security group.", 254);
          this.rules = this.rules.filter((r) => !same(r));
        } else if (!this.rules.some(same)) this.rules.push(rule);
        return json({ Return: true });
      }
      case "s3 ls": {
        const target = rest[0];
        if (!target) return ok([...this.buckets.keys()].map((b) => `2025-03-02 10:11:12 ${b}`).join("\n"));
        const [name = "", ...path] = target.replace("s3://", "").split("/");
        const bucket = this.buckets.get(name);
        if (!bucket) return this.noBucket("ListObjectsV2");
        const prefix = path.join("/");
        const keys = [...bucket.objects].filter(([k]) => k.startsWith(prefix));
        if (flags.has("recursive")) return ok(keys.map(([k, size]) => `2026-12-24 18:02:11 ${String(size).padStart(10)} ${k}`).join("\n"));
        const seen = new Set<string>();
        for (const [k, size] of keys) {
          const [head, ...tail] = k.slice(prefix.length).split("/");
          seen.add(tail.length ? `                           PRE ${head}/` : `2026-12-24 18:02:11 ${String(size).padStart(10)} ${head}`);
        }
        return ok([...seen].join("\n"));
      }
      case "s3 mb": {
        const name = (rest[0] ?? "").replace("s3://", "");
        if (this.buckets.has(name)) return fail(`make_bucket failed: s3://${name} An error occurred (BucketAlreadyOwnedByYou)`);
        this.buckets.set(name, { objects: new Map(), public: false, versioning: false });
        return ok(`make_bucket: ${name}`);
      }
      case "s3 cp":
      case "s3 sync":
      case "s3 mv":
        return this.copy(verb!, rest, flags, files);
      case "s3 rm": {
        const [name = "", ...path] = (rest[0] ?? "").replace("s3://", "").split("/");
        const bucket = this.buckets.get(name);
        if (!bucket) return this.noBucket("DeleteObject");
        const prefix = path.join("/");
        const gone = [...bucket.objects.keys()].filter((k) => (flags.has("recursive") ? k.startsWith(prefix) : k === prefix));
        if (!flags.has("dryrun")) for (const k of gone) bucket.objects.delete(k);
        return ok(gone.map((k) => `${flags.has("dryrun") ? "(dryrun) " : ""}delete: s3://${name}/${k}`).join("\n"));
      }
      case "s3api list-buckets":
        return json({ Buckets: [...this.buckets.keys()].map((Name) => ({ Name })) });
      case "s3api get-public-access-block":
      case "s3api put-public-access-block":
      case "s3api get-bucket-policy-status":
      case "s3api get-bucket-versioning":
      case "s3api put-bucket-versioning": {
        const bucket = this.buckets.get(flags.get("bucket") ?? "");
        if (!flags.has("bucket")) return need("bucket");
        if (!bucket) return this.noBucket("HeadBucket");
        if (verb === "get-bucket-policy-status") return json({ PolicyStatus: { IsPublic: bucket.public } });
        if (verb === "get-bucket-versioning") return bucket.versioning ? json({ Status: "Enabled" }) : ok();
        if (verb === "put-bucket-versioning") {
          bucket.versioning = /Status=Enabled/.test(flags.get("versioning-configuration") ?? "");
          return ok();
        }
        if (verb === "put-public-access-block") {
          const text = flags.get("public-access-block-configuration") ?? "";
          if ((text.match(/=true/gi) ?? []).length < 4) return cannot("set all four to true: BlockPublicAcls, IgnorePublicAcls, BlockPublicPolicy and RestrictPublicBuckets.");
          bucket.public = false;
          return ok();
        }
        if (bucket.public) return fail("\nAn error occurred (NoSuchPublicAccessBlockConfiguration) when calling the GetPublicAccessBlock operation: The public access block configuration was not found", 254);
        return json({ PublicAccessBlockConfiguration: { BlockPublicAcls: true, IgnorePublicAcls: true, BlockPublicPolicy: true, RestrictPublicBuckets: true } });
      }
      case "logs describe-log-groups":
        return json({ logGroups: [...this.retention].map(([logGroupName, days]) => ({ logGroupName, ...(days && { retentionInDays: days }), storedBytes: days ? 1_204_332 : 48_120_554_112 })) });
      case "logs put-retention-policy": {
        const group = flags.get("log-group-name") ?? "";
        const days = Number(flags.get("retention-in-days"));
        if (!this.retention.has(group)) return fail("\nAn error occurred (ResourceNotFoundException): The specified log group does not exist.", 254);
        if (![1, 3, 5, 7, 14, 30, 60, 90, 180, 365].includes(days)) return need("retention-in-days");
        this.retention.set(group, days);
        return ok();
      }
      case "logs tail":
        return this.retention.has(rest[0] ?? "") ? ok("2026-12-25T10:02:51 START RequestId: 8f2c Version: $LATEST\n2026-12-25T10:02:54 ERROR Task timed out after 3.00 seconds\n2026-12-25T10:02:54 REPORT RequestId: 8f2c Duration: 3000.00 ms Memory Size: 128 MB Max Memory Used: 127 MB") : fail("\nAn error occurred (ResourceNotFoundException): The specified log group does not exist.", 254);
      case "ce get-cost-and-usage": {
        const costs: [string, string][] = [["Amazon Elastic Compute Cloud", "588.24"], ["EC2 - Other", "35.10"], ["AmazonCloudWatch", "24.06"], ["Amazon Simple Storage Service", "1.12"]];
        return json({ ResultsByTime: [{ TimePeriod: { Start: "2026-12-01", End: "2026-12-25" }, Groups: costs.map(([name, Amount]) => ({ Keys: [name], Metrics: { UnblendedCost: { Amount, Unit: "USD" } } })) }] });
      }
      default:
        if (!service) return cannot("try: aws sts get-caller-identity, s3 ls, ec2 describe-instances, iam list-access-keys, logs tail");
        return cannot(`aws ${service} ${verb ?? ""} isn't part of this imitation. It knows some of sts, iam, ec2, s3, s3api, logs, cloudtrail and ce.`);
    }
  }

  private noBucket = (operation: string) => fail(`\nAn error occurred (NoSuchBucket) when calling the ${operation} operation: The specified bucket does not exist`, 254);

  private async copy(verb: string, [from = "", to = ""]: string[], flags: Map<string, string>, files: Files): Promise<Reply> {
    if (!to.startsWith("s3://") || from.startsWith("s3://")) return cannot(`s3 ${verb} copies from your files to a bucket here: aws s3 ${verb} report.txt s3://shop-assets/`);
    const [name = "", ...path] = to.replace("s3://", "").split("/");
    const bucket = this.buckets.get(name);
    if (!bucket) return this.noBucket("PutObject");
    const prefix = path.join("/");
    const single = await files.read(from);
    const inside = files.list(from).filter((f) => !f.endsWith("/"));
    if (single === undefined && !inside.length) return fail(`The user-provided path ${from} does not exist.`, 255);
    if (single === undefined && verb === "cp" && !flags.has("recursive")) return fail(`upload failed: ${from} is a folder. Add --recursive, or use sync.`);
    const dry = flags.has("dryrun") ? "(dryrun) " : "";
    const done: string[] = [];
    for (const file of single === undefined ? inside : [""]) {
      const text = single ?? (await files.read(`${from.replace(/\/$/, "")}/${file}`)) ?? "";
      const key = file ? `${prefix}${prefix && !prefix.endsWith("/") ? "/" : ""}${file}` : !prefix || prefix.endsWith("/") ? prefix + from.split("/").pop() : prefix;
      if (verb === "sync" && bucket.objects.get(key) === text.length) continue; // unchanged
      if (!dry) bucket.objects.set(key, text.length);
      done.push(`${dry}upload: ${file ? `${from.replace(/\/$/, "")}/${file}` : from} to s3://${name}/${key}`);
    }
    return ok(done.join("\n"));
  }
}
