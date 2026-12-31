# Lazuli

Extrai as cores de uma imagem em poucos milissegundos: paleta, cor dominante, cor de
destaque, escalas tonais, harmonias e contraste. Funciona no navegador e no Node.js, com
algoritmos próprios e sem dependências obrigatórias.

[Demonstração](https://damaso-0.github.io/lazuli/) ·
[Comparação com outras bibliotecas](examples/nextjs/RESULTADOS.md) ·
[Decisões técnicas](docs/PROPOSTA.md)

> **Em desenvolvimento.** Ainda não está no npm, e a API pode mudar. Os testes de
> navegador só foram feitos no Chromium.

## Instalação

Por enquanto, direto do GitHub:

```sh
npm install github:damaso-0/lazuli
```

## Uso

### No navegador

```ts
import { analyzeImage } from "lazuli/browser";

const result = await analyzeImage(file, { colors: 6 });
```

Aceita URL, `Blob`, `File`, `HTMLImageElement`, `ImageBitmap` e `ImageData`. Imagens
de outro domínio precisam permitir CORS. Também funciona dentro de Workers.

### No Node.js

O Node.js não abre imagens sozinho. A Lazuli usa o
[Sharp](https://sharp.pixelplumbing.com) se ele estiver no seu projeto. O Next.js
costuma trazê-lo; nos demais casos, rode `npm install sharp`.

```ts
import { analyzeImage } from "lazuli/node";

const result = await analyzeImage(buffer, { colors: 6 });
```

Aceita `Buffer`, `Uint8Array`, `ArrayBuffer`, URL http(s) e URL `file:` (como objeto
`URL`; uma string nunca é lida como caminho).

O Sharp é opcional: não é instalado com a Lazuli e só é carregado ao abrir a primeira
imagem. Para usar outro, passe em `decoder` uma função
`(bytes, maxSide) => ({ data, width, height })`. Com pnpm, declare o `sharp` no seu
`package.json`, mesmo no Next.js.

> URLs são baixadas sem restrição de destino ou tamanho. Se vierem de usuários,
> valide-as antes.

### Com pixels já decodificados

```ts
import { analyzePixels } from "lazuli";

const result = analyzePixels({ data: rgba, width, height }, { colors: 6 });
```

### Resultado e opções

```ts
result.dominant;         // { hex, rgb, oklch, share, tone, intensity } ou null
result.accent;           // cor de destaque ou null
result.palette;          // da maior para a menor participação
result.characteristics;  // { lightness, chroma, contrast, temperature }

result.palette.filter((c) => c.intensity === "vibrant");
result.palette.filter((c) => c.tone === "dark");
```

`tone` é `"dark"`, `"mid"` ou `"light"`; `intensity` é `"neutral"`, `"muted"` ou
`"vibrant"`.

| Opção | Padrão | Descrição |
|---|---|---|
| `colors` | `8` | Máximo de cores; imagens simples devolvem menos |
| `quality` | `"balanced"` | `"ultra-fast"`, `"fast"`, `"balanced"` ou `"detailed"` (64, 96, 128 ou 192 px) |
| `background` | nenhum | Cor sobre a qual compor imagens com transparência |
| `decoder` | Sharp do projeto | Função que abre a imagem (só em `lazuli/node`) |
| `signal` | nenhum | `AbortSignal` para cancelar (só em `analyzeImage`) |

### Gerar cores e verificar contraste

```ts
import { checkContrast, generateHarmony, generateTonalScale, pickReadableColor } from "lazuli";

const blue = { r: 38, g: 97, b: 156 };

generateTonalScale(blue);          // 11 tons, de 50 a 950: { step, hex, rgb, oklch }
generateHarmony(blue, "triadic");  // a base e mais duas cores
pickReadableColor(blue);           // preto ou branco, o que contrastar mais
checkContrast(blue, { r: 255, g: 255, b: 255 });  // { ratio, aa, aaLarge, aaa, aaaLarge }
```

Harmonias: `"monochromatic"`, `"complementary"`, `"analogous"` e `"triadic"`.

Também são públicas as conversões entre RGB, OKLab e OKLCH, de RGB para HSL e
hex, além de `classifyColor` e `contrastRatio`.

## Estrutura

```text
src/
  core/         lógica cromática, sem APIs de navegador ou Node.js
    color/        conversões, gamut, distância e contraste
    extraction/   redução da imagem e histograma
    palette/      agrupamento, seleção, escalas e harmonias
    analysis/     analyzePixels, características e classificação
    types.ts      tipos públicos
  browser/      lazuli/browser: carregamento e canvas
  node/         lazuli/node: carregamento e decodificador Sharp
test/         testes do Node.js e browser.html
benchmarks/   medições e algoritmos de referência
playground/   página de demonstração
examples/     projeto Next.js com comparação entre bibliotecas
site/         fontes da página do projeto
docs/         página gerada (index.html, fotos/) e decisões técnicas
```

## Desenvolvimento

Requer Node.js 22.6 ou superior.

```sh
npm install
npm test                # testes, direto do TypeScript
npm run typecheck       # build e checagem de testes e benchmarks
npm run bench           # custo de cada fase da análise
npm run bench:compare   # Lazuli, Median Cut e K-Means
npm run playground      # demonstração e testes no navegador
```

O último comando mostra dois endereços: a demonstração e `test/browser.html`, que
roda os testes no navegador em que for aberto.

## Página do projeto

`npm run site` gera `docs/index.html` a partir de `site/` e dos resultados medidos em
`examples/nextjs/results`. A Lazuli vai embutida nele. As 100 fotos ficam ao lado, em
`docs/fotos/`; para gerá-las, baixe antes as fotos com `npm run photos` em
`examples/nextjs`.

Para publicar no GitHub Pages, em Settings → Pages escolha "Deploy from a branch" e a
pasta `/docs`.

## Licença

[MIT](LICENSE). As fotos da página são do Unsplash e seguem a
[licença dele](https://unsplash.com/license).
