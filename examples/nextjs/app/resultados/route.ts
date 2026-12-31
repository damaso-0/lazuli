import { writeFile } from "node:fs/promises";

/** Grava as medições do navegador. Só funciona com SALVAR_RESULTADOS=1, na sua máquina. */
export async function POST(request: Request) {
  if (process.env.SALVAR_RESULTADOS !== "1") return new Response(null, { status: 404 });
  const results = await request.json();
  await writeFile("results/client.json", JSON.stringify(results, null, 2) + "\n");
  return new Response(null, { status: 204 });
}
