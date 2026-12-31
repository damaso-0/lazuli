import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { analyzeImage } from "lazuli/node";
import { connection } from "next/server";
import { images, REMOTE_URL } from "@/lib/images.mjs";
import { Palette } from "@/lib/palette";
import { serverLibraries } from "@/lib/server-libraries.mjs";
import { Thumbnail } from "@/lib/thumbnail";

async function timed<T>(fn: () => Promise<T>) {
  const start = performance.now();
  const value = await fn();
  return { value, ms: performance.now() - start };
}

async function compare() {
  const libraries = await Promise.all(Object.values(serverLibraries).map((load) => load()));
  const results = [];
  // Em sequência, para uma medição não disputar CPU com a outra.
  for (const image of images) {
    const bytes = await readFile(join(process.cwd(), "public/images", image.file));
    const rows = [];
    for (const { name, fromFile } of libraries) {
      const { value, ms } = await timed(() => fromFile(bytes));
      rows.push({ name, ms, ...value });
    }
    results.push({ ...image, rows });
  }
  return results;
}

async function analyzeRemote() {
  try {
    const { value, ms } = await timed(() =>
      analyzeImage(REMOTE_URL, {
        signal: AbortSignal.timeout(10_000),
      }),
    );
    return { palette: value.palette, ms };
  } catch (error) {
    return { error: String(error) };
  }
}

export default async function Page() {
  await connection(); // executa a cada visita, não no build
  const remote = await analyzeRemote();
  const results = await compare();

  return (
    <>
      <h1>Comparação no servidor</h1>
      <p>
        Do arquivo até a paleta, uma execução por visita. Os tempos oscilam; para números
        confiáveis, use <code>npm run bench</code>.
      </p>

      <h2>Lazuli a partir da URL remota</h2>
      {remote.palette ? (
        <>
          <Palette colors={remote.palette} />
          <p className="note">{remote.ms.toFixed(0)} ms, incluindo o download.</p>
        </>
      ) : (
        <p>Não foi possível analisar a URL: {remote.error}</p>
      )}

      {results.map(({ file, name, rows }) => (
        <section key={file}>
          <h2>{name}</h2>
          <div className="comparison">
            <Thumbnail file={file} />
            <div className="scroll">
              <table>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.name}>
                      <th scope="row">{row.name}</th>
                      <td>
                        <Palette colors={row.palette} />
                        {row.note && <span className="note">{row.note}</span>}
                      </td>
                      <td className="number">{row.ms.toFixed(0)} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      ))}
    </>
  );
}
