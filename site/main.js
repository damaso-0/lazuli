import { analyzeImage } from "../dist/browser/index.js";
import {
  checkContrast,
  generateHarmony,
  generateTonalScale,
  pickReadableColor,
  rgbToHex,
} from "../dist/core/index.js";
import { $, el, percent } from "./dom.js";
import { HEIGHT, paintings, WIDTH } from "./paintings.js";
import { setUpVitral } from "./vitral.js";

const canvas = $("canvas");
const context = canvas.getContext("2d", { willReadFrequently: true });
const tones = { dark: "escura", mid: "média", light: "clara" };
const intensities = { neutral: "neutra", muted: "dessaturada", vibrant: "vibrante" };
const temperatures = { warm: "Quente", cool: "Fria", neutral: "Neutra" };
const COLORS = 7;
let run = 0;
let hung = false;

let statusTimer;
async function copy(text, done, failed) {
  try {
    await navigator.clipboard.writeText(text);
    $("status").textContent = done;
  } catch {
    $("status").textContent = failed;
  }
  $("status").classList.add("visible");
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => $("status").classList.remove("visible"), 1600);
}

/** O botão copia a cor que estiver em data-hex na hora do clique. */
function copyable(node, hex) {
  node.dataset.hex = hex ?? "";
  node.addEventListener("click", () => {
    const { hex } = node.dataset;
    copy(hex, `${hex} copiado`, `Não foi possível copiar. A cor é ${hex}`);
  });
  return node;
}

// Arcos, retábulos e friso são criados uma vez: assim as cores mudam com transição.
const arches = Array.from({ length: 11 }, (_, i) => {
  const button = copyable(el("button", { type: "button" }, el("span")));
  // Do centro para as pontas, com intervalos cada vez menores.
  button.style.setProperty("--delay", `${Math.round(120 * Math.sqrt(Math.abs(i - 5)))}ms`);
  return button;
});
const bands = Array.from({ length: COLORS }, () => el("span"));
$("frieze").append(...bands);

function setTone(button, hex, label) {
  button.dataset.hex = hex;
  button.ariaLabel = label;
  button.style.setProperty("--tone", hex);
}

function render(result, elapsed, title) {
  const { dominant, accent, palette, characteristics } = result;
  // A cor vibrante que mais ocupa o quadro (a paleta vem ordenada por participação).
  const base = palette.find((c) => c.intensity === "vibrant") ?? accent ?? dominant;
  const scale = generateTonalScale(base.rgb);

  // A sala inteira é pintada com a escala tonal dessa cor.
  for (const { step, hex } of scale) document.documentElement.style.setProperty(`--t${step}`, hex);

  $("title").textContent = title;
  $("base").textContent = base.hex;
  const swatch = (name, color) => {
    const button = copyable(el("button", { type: "button", disabled: !color }), color?.hex);
    if (color) setTone(button, color.hex, `Copiar ${name.toLowerCase()}, ${color.hex}`);
    else button.ariaLabel = `${name}: nenhuma`;
    return el("div", { className: "swatch" }, button,
      el("dt", { textContent: name }),
      el("dd", { textContent: color?.hex ?? "Nenhuma" }));
  };
  const fact = (name, value) =>
    el("div", {}, el("dt", { textContent: name }), el("dd", { textContent: value }));
  $("reading").replaceChildren(
    swatch("Cor dominante", dominant),
    swatch("Cor de destaque", accent),
    fact("Temperatura", temperatures[characteristics.temperature]),
    fact("Tempo de análise", `${elapsed.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} ms`),
  );

  scale.forEach(({ step, hex, rgb }, i) => {
    setTone(arches[i], hex, `Copiar tom ${step}, ${hex}`);
    arches[i].style.setProperty("--on", rgbToHex(pickReadableColor(rgb)));
    arches[i].firstChild.textContent = step;
  });
  if (!arches[0].isConnected) $("arcade").append(...arches);

  bands.forEach((band, i) => {
    const color = palette[i];
    if (color) band.style.backgroundColor = color.hex;
    band.style.flexGrow = color ? Math.max(color.share, 0.01) : 0;
  });
  $("colors").replaceChildren(
    ...palette.map(({ hex, share, tone, intensity }) =>
      el("li", {},
        copyable(
          el("button", { type: "button", ariaLabel: `Copiar ${hex}` },
            el("i", { style: `background:${hex}` }),
            el("strong", { textContent: hex }),
            el("span", { textContent: percent(share) }),
            el("small", { textContent: `${tones[tone]}, ${intensities[intensity]}` }),
          ),
          hex,
        ),
      ),
    ),
  );

  for (const panel of document.querySelectorAll("[data-harmony]")) {
    generateHarmony(base.rgb, panel.dataset.harmony).forEach(({ hex }, i) => {
      if (!panel.children[i]) panel.append(copyable(el("button", { type: "button" })));
      setTone(panel.children[i], hex, `Copiar ${hex}`);
    });
  }

  $("plaques").replaceChildren(
    ...palette.slice(0, 4).map(({ hex, rgb }) => {
      const text = pickReadableColor(rgb);
      const { ratio, aaa } = checkContrast(text, rgb);
      return el("div", { style: `background:${hex};color:${rgbToHex(text)}` },
        el("b", { textContent: "Aa" }),
        el("span", {}, "Contraste",
          el("strong", { textContent: ratio.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) }),
          `Nível ${aaa ? "AAA" : "AA"}`,
        ),
      );
    }),
  );
}

/** Analisa, apaga a luz, troca o quadro com `draw` e acende de novo. */
async function hang(source, title, draw) {
  const id = ++run;
  const start = performance.now();
  const result = await analyzeImage(source, { colors: COLORS });
  const elapsed = performance.now() - start;
  if (id !== run) return false; // outra imagem foi escolhida enquanto isso
  if (!result.dominant) {
    $("error").textContent = `${title} é totalmente transparente e não tem cores para mostrar.`;
    return false;
  }
  if (hung) {
    document.body.classList.add("changing");
    await new Promise((resolve) => setTimeout(resolve, 160));
    if (id !== run) return false; // quem chegou depois acende a luz
  }
  hung = true;
  draw();
  render(result, elapsed, title);
  document.body.classList.remove("changing");
  return true;
}

const thumbs = paintings.map(({ title, paint }, index) => {
  const work = el("canvas", { width: WIDTH, height: HEIGHT });
  const ctx = work.getContext("2d", { willReadFrequently: true });
  const button = el("button", { type: "button", ariaLabel: `Pendurar ${title}` }, work);
  let painted = false;
  const prepare = () => {
    if (!painted) paint(ctx);
    painted = true;
  };
  const show = async () => {
    prepare();
    await hang(ctx.getImageData(0, 0, WIDTH, HEIGHT), title, () => {
      canvas.width = WIDTH;
      canvas.height = HEIGHT;
      context.drawImage(work, 0, 0);
      canvas.setAttribute("aria-label", `Pintura: ${title}`);
      select(index);
    });
  };
  button.addEventListener("click", show);
  return { button, prepare, show };
});

function select(index) {
  thumbs.forEach(({ button }, i) => button.setAttribute("aria-pressed", String(i === index)));
  $("error").textContent = "";
}

async function openFile(file) {
  if (!file) return;
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    await hang(file, file.name, () => {
      const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      canvas.setAttribute("aria-label", `Sua imagem: ${file.name}`);
      select(-1);
    });
  } catch {
    $("error").textContent = `Não foi possível abrir ${file.name}. Tente um JPEG, PNG, WebP ou AVIF.`;
  } finally {
    bitmap?.close();
  }
}

$("thumbs").prepend(...thumbs.map(({ button }) => button));
$("file").addEventListener("change", ({ target }) => {
  openFile(target.files[0]);
  target.value = ""; // permite escolher o mesmo arquivo de novo
});
addEventListener("dragover", (event) => event.preventDefault());
addEventListener("drop", (event) => {
  event.preventDefault();
  openFile(event.dataTransfer.files[0]);
});

setUpVitral();

// Cada parede se revela uma vez, quando chega à tela.
const observer = new IntersectionObserver(
  (entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      target.classList.add("seen");
      observer.unobserve(target);
    }
  },
  { threshold: 0.3 },
);
for (const node of document.querySelectorAll(".work, .window, .swarm, .chart")) {
  node.classList.add("reveal");
  observer.observe(node);
}

for (const code of document.querySelectorAll("pre")) {
  const button = el("button", { type: "button", textContent: "Copiar" });
  button.addEventListener("click", () =>
    copy(code.textContent, "Código copiado", "Não foi possível copiar. Selecione o código."));
  const box = el("div", { className: "code" });
  code.replaceWith(box);
  box.append(code, button);
}

thumbs[0].show();
// As outras pinturas ficam para depois da primeira aparecer.
thumbs.slice(1).forEach(({ prepare }, i) => setTimeout(prepare, 300 + i * 250));
