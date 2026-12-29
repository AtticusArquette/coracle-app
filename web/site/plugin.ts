// Builds the public pages. Vite makes one template, page.html, with the right links to the hashed CSS
// and JavaScript; this fills it in once per page. In `npm run dev` it does the same on each request.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { createServer, type Plugin, type ViteDevServer } from "vite";
import { SITE } from "./url.ts";

type Site = typeof import("./pages");
const load = (server: ViteDevServer) => server.ssrLoadModule("/site/pages.tsx") as Promise<Site>;

export function publicPages(): Plugin {
  let out = "";
  return {
    name: "coracle-public-pages",
    configResolved(config) {
      out = resolve(config.root, config.build.outDir);
    },
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const path = req.url?.split("?")[0] ?? "";
        if (path === "/app") req.url = "/app.html";
        else if (/^(\/zh)?\/[\w-]*$/.test(path)) req.url = "/page.html";
        next();
      });
    },
    transformIndexHtml: {
      order: "pre",
      async handler(html, { server, originalUrl }) {
        html = html.replaceAll("%SITE%", SITE);
        if (!server || !html.includes("<!--body-->")) return html;
        const pages = (await load(server)).render(html);
        const path = originalUrl?.split("?")[0];
        return (pages.find((p) => p.path === path) ?? pages.find((p) => p.path === "/404")!).html;
      },
    },
    async closeBundle() {
      const server = await createServer({
        configFile: false,
        logLevel: "error",
        plugins: [react()],
        appType: "custom",
        server: { middlewareMode: true, ws: false },
        optimizeDeps: { noDiscovery: true },
      });
      try {
        const site = await load(server);
        const template = resolve(out, "page.html");
        for (const { file, html } of site.render(readFileSync(template, "utf8"))) {
          // The Content-Security-Policy in the Caddyfile refuses these, so they would silently do nothing.
          if (/<[^>]+ style="/.test(html)) throw new Error(`${file} has an inline style: use a class`);
          mkdirSync(dirname(resolve(out, file)), { recursive: true }); // zh/
          writeFileSync(resolve(out, file), html);
        }
        rmSync(template);
        writeFileSync(resolve(out, "sitemap.xml"), site.sitemap());
        writeFileSync(resolve(out, "robots.txt"), site.robots());
      } finally {
        await server.close();
      }
    },
  };
}
