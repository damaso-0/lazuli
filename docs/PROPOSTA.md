# Decisões técnicas

Por que a Lazuli funciona como funciona. O "documento original" citado abaixo é a
especificação inicial do projeto, que não está no repositório.

## 1. Arquitetura

```text
PixelSource → redução → histograma → OKLab → agrupamento → seleção → AnalysisResult
```

Um pacote só, com três entradas: `lazuli`, `lazuli/browser` e `lazuli/node`. Há
uma versão única e nenhuma dependência do escopo `@lazuli`. A disponibilidade do
nome `lazuli` no npm ainda não foi verificada.

O Core compila sem os tipos de DOM e de Node.js, então usar uma API de plataforma
por engano quebra o build.

Diferenças em relação ao documento original:

- Median Cut e K-Means existem só em `benchmarks/`, como referência.
- HSV não foi implementado: HSL e OKLCH já cobrem matiz, saturação e luminosidade.
- `extractPalette` e `getDominantColor` não existem: seriam atalhos para
  `analyzePixels(...).palette` e `.dominant`, com o mesmo custo.
- Não há `worker.ts`: a análise leva poucos milissegundos, e `createImageBitmap` já
  decodifica de forma assíncrona. Quem quiser pode chamar `analyzeImage` dentro do
  próprio Worker.

## 2. Redução

O Core limita o maior lado lendo um pixel por célula, sem média.

Comparação com papéis de parede do Windows reduzidos a 1200 px (paisagens e arte
digital, alguns repetidos), pela distância OKLab entre a paleta da imagem inteira
e a da reduzida (mediana, menor é melhor):

| Lado | Amostragem | Média por área |
|---|---:|---:|
| 64 | 0,022 | 0,033 |
| 96 | 0,020 | 0,027 |
| 128 | 0,019 | 0,023 |
| 192 | 0,011 | 0,020 |

A amostragem foi mais fiel e lê menos pixels. O ponto fraco são padrões
repetitivos muito finos, que podem sair desproporcionais.

## 3. Histograma e agrupamento

RGB com 5 bits por canal. Cada posição guarda a média real dos seus pixels.

O agrupamento percorre essas cores da mais para a menos frequente. Cada uma entra
no grupo com a semente mais próxima, se estiver a até 0,08 em OKLab; senão, abre
um novo grupo, até o teto de 96. É uma passada, sem iterações nem sorteio.

## 4. Seleção da paleta

1. O maior grupo é a cor dominante, qualquer que seja `colors`.
2. As demais entram uma a uma, pela maior pontuação:
   `√participação × distância até a escolhida mais próxima × (1 + 4 × croma)`.
3. São descartados grupos com menos de 0,2% da imagem ou a menos de 0,08 de uma
   cor já escolhida. Por isso a paleta pode ter menos cores que o pedido.
4. O peso dos grupos não escolhidos vai para a cor mais próxima.

Por causa do passo 4, `dominant` está sempre na paleta, mas nem sempre em primeiro.

`accent` é a cor da paleta com maior `croma × distância da dominante`, com croma
mínimo de 0,06.

Comparação nas mesmas imagens, com 8 cores (medianas):

| Algoritmo | Tempo | Erro médio | Separação mínima |
|---|---:|---:|---:|
| Lazuli | 0,18 ms | 0,037 | 0,087 |
| Median Cut | 0,68 ms | 0,030 | 0,044 |
| K-Means | 0,95 ms | 0,028 | 0,051 |

*Erro médio* é a distância de cada pixel à cor mais próxima da paleta; *separação
mínima* é a distância entre as duas cores mais parecidas. A Lazuli troca um pouco
de fidelidade por cores mais distintas, que é o objetivo de uma paleta. No teste
sintético com 1% de vermelho sobre cinza, o Median Cut perde o destaque; Lazuli e
K-Means o preservam. As versões de referência são simples, não otimizadas.

## 5. Conversões

A conversão para OKLab acontece por cor do histograma, nunca por pixel. Cores
geradas que não cabem no sRGB têm só o croma reduzido (`oklchToRgb`), o que preserva
luminosidade e matiz. `oklabToRgb` é a conversão direta e corta por canal.

## 6. Transparência

- Alpha 0 é ignorado; alpha parcial pondera a contribuição do pixel.
- Com `background`, a imagem é composta sobre a cor e todos os pixels pesam igual.
- Imagem toda transparente: `dominant` e `accent` nulos, paleta vazia e médias 0.

## 7. Desempenho e memória

Medido em Node 22.15, Windows x64. Os tempos variam entre execuções; valem como
ordem de grandeza.

- `analyzePixels` nas imagens de 1200 px, em `balanced`: mediana de 1,5 ms,
  máximo de 4,4 ms.
- Pior caso sintético (ruído, 4000 × 3000): de 10 a 22 ms em `balanced` e de 17 a 42 ms
  em `detailed`.
- As imagens reais têm em torno de 700 cores no histograma, contra 13 mil no
  ruído. Otimizar a conversão para OKLab traria pouco ganho em uso real, então
  ela foi mantida simples.

O histograma aloca 1 MB temporário (4 arrays de 32.768 × 8 bytes).

## 8. Determinismo

O histograma soma inteiros, sem erro de arredondamento. O ECMAScript permite que
`Math.cbrt` e `**` variem nos últimos bits entre motores; por isso as coordenadas
OKLab são arredondadas para múltiplos de 2⁻²⁰ antes de qualquer comparação. Isso
torna uma divergência muito improvável, mas não impossível. `test/browser.html`
compara o navegador com resultados gerados no Node.js. Passa no Chromium, que usa o
mesmo motor (V8); **falta abri-la no Firefox e no Safari**.

## 9. Classificação

| Critério (OKLCH) | Resultado |
|---|---|
| Luminosidade < 0,4 / ≥ 0,75 | `dark` / `light`; entre elas, `mid` |
| Croma < 0,03 ou luminosidade < 0,15 | `neutral` |
| Croma ≥ 0,12; ou ≥ 0,08 e ≥ 60% do máximo do sRGB para a matiz | `vibrant` |
| Demais | `muted` |

A comparação com o máximo existe porque ele varia com a matiz: um teal puro tem
croma 0,09 e um vermelho puro, 0,26. Os limiares foram escolhidos por exemplos
conhecidos e são discutíveis nas fronteiras: um marrom como `#8b5a2b` sai
`vibrant`.

`characteristics.contrast` é o desvio padrão da luminosidade na imagem inteira.

## 10. Geração

**Escala tonal.** 11 passos com luminosidade fixa. A cor recebida ocupa, sem
alteração, o passo mais próximo; por isso o intervalo até os vizinhos pode ser
desigual. O croma cai em direção ao branco e ao preto.

**Harmonias.** Giram a matiz em OKLCH com a mesma luminosidade, então as cores têm
peso visual parecido. O resultado difere do círculo cromático tradicional (RYB):
a complementar de um vermelho é um ciano, não um verde. Cinzas não têm matiz, e
suas harmonias repetem a base, exceto a monocromática.

**Ainda não implementado.** Análise por regiões e exportação de variáveis CSS, que o
documento original põe na quarta camada.

## 11. Adaptadores

Os dois só carregam, decodificam e reduzem; a análise é sempre do Core. A redução
nativa também amostra em vez de interpolar (`imageSmoothingEnabled = false` no
canvas, `kernel: "nearest"` no Sharp). Nos testes com PNG, o resultado é idêntico ao
de reduzir pelo Core.

**Sharp.** É uma `peerDependency` opcional: a Lazuli o encontra no projeto, mas não o
instala. Como dependência comum, a instalação iria de 142 KB para cerca de 30 MB, até
para quem só usa o navegador. O `import` é feito ao abrir a primeira imagem, porque
carregá-lo leva cerca de 110 ms. Em JPEGs de
3840 × 2400, reduzir no Sharp levou de 23 a 29 ms por imagem, contra 69 a 75 ms
decodificando por inteiro. Em JPEG, ele já decodifica em escala menor, o que mistura
pixels vizinhos: as paletas ficam muito próximas, mas não idênticas.

**Orientação EXIF** é aplicada nos dois ambientes.

**Limites.** `createImageBitmap` não aceita SVG; use um HTMLImageElement com
dimensões definidas. De imagens animadas, só um quadro é analisado.

## 12. Em aberto

- Calibrar com fotografias mais variadas: pessoas, comida e capas de notícias.
  Os papéis de parede usados não estão no repositório.
- Publicar o pacote em poucos arquivos: hoje são 19, e carregar no Node.js leva de 20
  a 40 ms; em um só arquivo, de 2 a 3 ms.

A comparação com outras bibliotecas e o peso do pacote estão em
[examples/nextjs/RESULTADOS.md](../examples/nextjs/RESULTADOS.md).
