import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, sep } from "node:path";
import { fileURLToPath } from "node:url";

// Servidor estático só para desenvolvimento; aceita apenas conexões locais.
const root = fileURLToPath(new URL("../", import.meta.url));
const port = Number(process.env["PORT"] ?? 4173);
const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".json": "application/json",
};

createServer(async (request, response) => {
  try {
    const { pathname } = new URL(request.url ?? "/", "http://localhost");
    if (pathname === "/") {
      response.writeHead(302, { location: "/playground/index.html" }).end();
      return;
    }
    const file = fileURLToPath(new URL(`.${pathname}`, new URL("../", import.meta.url)));
    if (!file.startsWith(root) || file.includes(`${sep}.`)) throw new Error("fora do projeto");
    const body = await readFile(file);
    response.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
    response.end(body);
  } catch {
    response.writeHead(404).end("Não encontrado");
  }
}).listen(port, "127.0.0.1", () => {
  console.log(`Playground: http://localhost:${port}/`);
  console.log(`Testes:     http://localhost:${port}/test/browser.html`);
});
