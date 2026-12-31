"use client";

import { useState } from "react";
import base from "@/lib/base.json";
import { clientLibraries } from "@/lib/client-libraries";
import { images, REMOTE_URL } from "@/lib/images.mjs";
import { Palette } from "@/lib/palette";
import { Thumbnail } from "@/lib/thumbnail";

type Row = { name: string; colors: { hex: string }[]; best: number; median: number; error?: string };
type Result = { file: string; name: string; rows: Row[] };
type Timings = Record<string, Record<string, [best: number, median: number]>>;

const libraries = Object.entries(clientLibraries);
const pause = () => new Promise((resolve) => setTimeout(resolve));

const round = (value: number) => +value.toFixed(2);
const timings = (rows: Row[]) =>
  Object.fromEntries(rows.map((r) => [r.name, [round(r.best), round(r.median)] as [number, number]]));

function mean(all: Timings, name: string) {
  const values = Object.values(all).map((row) => row[name][0]);
  return values.reduce((a, b) => a + b, 0) / values.length;
}

async function measure(file: string, rounds: number): Promise<Row[]> {
  const image = new Image();
  image.src = `/images/${file}`;
  await image.decode();

  const rows: Row[] = [];
  const samples = libraries.map((): number[] => []);
  for (const [name, extract] of libraries) {
    try {
      rows.push({ name, colors: await extract(image), best: 0, median: 0 }); // também aquece
    } catch (error) {
      rows.push({ name, colors: [], best: 0, median: 0, error: String(error) });
    }
  }
  for (let i = 0; i < rounds; i++) {
    for (let k = 0; k < libraries.length; k++) {
      const j = (i + k) % libraries.length;
      if (rows[j].error) continue;
      await pause(); // deixa a página responder entre as medições
      const start = performance.now();
      await libraries[j][1](image);
      samples[j].push(performance.now() - start);
    }
  }
  return rows.map((row, i) => {
    const sorted = samples[i].sort((a, b) => a - b);
    return { ...row, best: sorted[0] ?? 0, median: sorted[sorted.length >> 1] ?? 0 };
  });
}

/** Tenta analisar a URL de outro domínio diretamente, sem passar pelo servidor. */
async function tryRemote() {
  try {
    await clientLibraries.Lazuli(await loadRemote());
    return "A URL remota pôde ser lida diretamente.";
  } catch {
    return "A URL remota não pôde ser lida: o site não permite CORS. Isso vale para qualquer biblioteca; a saída é analisar no servidor.";
  }
}

async function loadRemote() {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = REMOTE_URL;
  await image.decode();
  return image;
}

export function Comparison() {
  const [results, setResults] = useState<Result[]>([]);
  const [remote, setRemote] = useState("");
  const [photos, setPhotos] = useState<Timings>({});
  const [saved, setSaved] = useState(false);
  const [status, setStatus] = useState<"idle" | "running" | "done">("idle");

  async function run() {
    setStatus("running");
    setResults([]);
    setPhotos({});
    setSaved(false);
    const all: Timings = {};
    setRemote(await tryRemote());
    for (const { file, name } of images) {
      const rows = await measure(file, file === "local.avif" ? 4 : 10);
      all[file] = timings(rows);
      setResults((previous) => [...previous, { file, name, rows }]);
    }
    const measured: Timings = {};
    for (const { file } of base) {
      measured[file] = timings(await measure(file, 4));
      setPhotos({ ...measured });
    }
    const response = await fetch("/resultados", {
      method: "POST",
      body: JSON.stringify({
        navegador: navigator.userAgent.match(/Chrome\/\d+|Firefox\/\d+|Version\/\d+/)?.[0],
        unidade: "ms, melhor tempo e mediana",
        resultados: { ...all, ...measured },
      }),
    });
    setSaved(response.ok);
    setStatus("done");
  }

  const count = Object.keys(photos).length;
  return (
    <>
      <button type="button" onClick={run} disabled={status === "running"}>
        {status === "running" ? `Medindo ${results.length + count + 1} de ${images.length + base.length}…` : "Comparar"}
      </button>
      {remote && <p>{remote}</p>}
      {results.map(({ file, name, rows }) => (
        <section key={file}>
          <h2>{name}</h2>
          <div className="comparison">
            <Thumbnail file={file} />
            <div className="scroll">
              <table>
                <thead>
                  <tr><th>Biblioteca</th><th>Paleta</th><th>Melhor</th><th>Mediana</th></tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.name}>
                      <th scope="row">{row.name}</th>
                      <td>{row.error ? row.error : <Palette colors={row.colors} />}</td>
                      <td className="number">{row.best.toFixed(1)} ms</td>
                      <td className="number">{row.median.toFixed(1)} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      ))}
      {count > 0 && (
        <section>
          <h2>Média de {count} fotos</h2>
          <table>
            <tbody>
              {libraries.map(([name]) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td className="number">{mean(photos, name).toFixed(1)} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
          {saved && <p id="saved">Gravado em results/client.json.</p>}
        </section>
      )}
    </>
  );
}
