// All the practice tools together, sharing one pretend server.
import { type CustomCommand, defineCommand } from "just-bash";
import { Aws } from "./aws.ts";
import { Docker } from "./docker.ts";
import type { Files } from "./kit.ts";
import { Kube } from "./kube.ts";
import { Linux } from "./linux.ts";
import { Terraform } from "./terraform.ts";

export class World {
  linux = new Linux();
  docker = new Docker();
  kube = new Kube();
  terraform = new Terraform();
  aws = new Aws();

  constructor() {
    this.linux.published = () => this.docker.published();
  }

  commands(): CustomCommand[] {
    const tools = [this.linux, this.docker, this.kube, this.terraform, this.aws].flatMap((part) => Object.entries(part.tools()));
    return tools.map(([name, tool]) =>
      defineCommand(name, async (args, ctx) => {
        const at = (path: string) => ctx.fs.resolvePath(ctx.cwd, path);
        const files: Files = {
          read: async (path) => {
            const full = at(path);
            return (await ctx.fs.exists(full)) && !(await ctx.fs.stat(full)).isDirectory ? ctx.fs.readFile(full) : undefined;
          },
          write: (path, text) => ctx.fs.writeFile(at(path), text),
          list: (folder) => {
            const root = `${at(folder).replace(/\/$/, "")}/`;
            const paths = ctx.fs.getAllPaths().filter((p) => p.startsWith(root)).map((p) => p.slice(root.length));
            return paths.filter((p) => p && !paths.some((other) => other.startsWith(`${p}/`)));
          },
        };
        return tool(args, files, String(ctx.stdin ?? ""));
      }),
    );
  }
}
