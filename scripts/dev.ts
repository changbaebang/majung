// Serves the playground, rebuilding on every request. No dependencies.
import { join } from "node:path";
import { bundle, drawer, examples, web } from "./build.ts";

const script = (text: string) => new Response(text, { headers: { "content-type": "text/javascript" } });

const server = Bun.serve({
  port: Number(process.env.PORT ?? 3000),
  async fetch(request) {
    const path = new URL(request.url).pathname;
    try {
      if (path === "/") return new Response(Bun.file(join(web, "index.html")));
      if (path === "/examples.json") return Response.json({ examples: await examples(), drawer: drawer() });
      if (path === "/main.js") return script(await bundle("main.ts"));
      if (path === "/worker.js") return script(await bundle("worker.ts"));
    } catch (error) {
      console.error(error);
      return new Response(String(error), { status: 500 });
    }
    return new Response("not found", { status: 404 });
  },
});

console.log(`playground: http://localhost:${server.port}`);
