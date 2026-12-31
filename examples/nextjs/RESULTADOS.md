# Resultados

Lazuli 0.0.0, Color Thief 3.5.0, node-vibrant 4.0.4, extract-colors 4.2.1 e
fast-average-color 9.6.0, em Windows x64. Servidor: Node 22.15. Navegador: Chromium
156, com o Next.js em produção.

Os tempos são o melhor de várias rodadas intercaladas. A máquina oscilou até 2x
durante os testes, então diferenças pequenas não significam nada. As medianas estão
em [results/](results).

## Base de 100 fotos

As médias vêm de 100 fotos JPEG de 1600 × 1067. Para não escolher a dedo, a base é uma
foto a cada dez do catálogo do Picsum (993 fotos). A lista está em
[lib/base.json](lib/base.json).

| | Lazuli | Color Thief | node-vibrant | extract-colors |
|---|---:|---:|---:|---:|
| Servidor, média (ms) | **26** | 170 | 311 | 60 |
| Servidor, 90% das fotos até (ms) | **42** | 265 | 513 | 99 |
| Navegador, média (ms) | **2,0** | 88 | 8,1 | 19 |
| Navegador, 90% das fotos até (ms) | **2,9** | 136 | 11,5 | 35 |
| Erro de cor, média (ΔE00) | **4,3** | 5,5 | 9,1 | 7,0 |
| Erro de cor, 90% das fotos até (ΔE00) | **5,7** | 7,4 | 12,9 | 9,6 |
| Cores na paleta, média | 7,1 | 8,0 | 6,0 | 4,2 |

- A Lazuli foi a mais rápida das quatro nas 100 fotos, no servidor e no navegador.
- Teve o menor erro em 92 fotos e empatou em outra. Nas 7 restantes, o menor foi do
  Color Thief.
- No navegador, a fast-average-color levou 2,1 ms em média, para uma única cor.

As tabelas seguintes mostram as 7 imagens avulsas, incluindo outros formatos e tamanhos.

## Servidor: do arquivo até a paleta (ms)

| Imagem | Lazuli | Color Thief | node-vibrant | extract-colors |
|---|---:|---:|---:|---:|
| Local, AVIF 4672 × 7008 | 1219 | 4349 | **1028** ¹ | 1066 |
| Remota, WebP 768 × 1024 | **10** | 69 | 27 ¹ | 53 |
| 4 fotos JPEG 1600 × 1067 | **20 a 33** | 136 a 265 | 224 a 402 | 56 a 97 |
| Sintética, PNG 1000 × 1000 | **12** | 58 | 49 | 15 |

¹ O node-vibrant não abre AVIF nem WebP no Node.js; usei o Sharp para decodificar.

- **No AVIF grande não há vantagem da Lazuli.** Quase todo o tempo é a decodificação,
  que varia de 1,0 a 2,7 s na mesma operação. A diferença para node-vibrant e
  extract-colors está dentro desse ruído.
- O Color Thief usa OKLCH por padrão. Com `colorSpace: "rgb"` ele cai para cerca de
  41 ms na base de 100 fotos, contra 23 ms da Lazuli na mesma rodada, e o erro de cor
  não muda.
- Parte da vantagem vem de a Lazuli pedir ao Sharp a imagem já reduzida. O usuário das
  outras poderia fazer o mesmo por conta própria.

## Só o algoritmo, com os mesmos pixels (ms)

Todas leem todos os pixels de uma imagem de 128 px, sem decodificação. Tempos nas 7
imagens:

| Lazuli | Color Thief | node-vibrant | extract-colors |
|---:|---:|---:|---:|
| **0,3 a 2,3** | 5,2 a 12,8 | 1,5 a 4,7 | 2,1 a 14,6 |

## Navegador: do elemento de imagem até a paleta (ms)

| Imagem | Lazuli | Color Thief | node-vibrant | extract-colors | fast-average-color ² |
|---|---:|---:|---:|---:|---:|
| Local, AVIF 4672 × 7008 | 10,7 | 1795 | 69 | 22 | **2,0** |
| Remota, WebP | **3,1** | 58 | 8,9 | 33 | 3,8 |
| 4 fotos JPEG | 2,0 a 3,0 | 66 a 68 | 6,7 a 7,6 | 21 a 28 | **1,7 a 1,9** |
| Sintética, PNG | **0,9** | 32 | 5,0 | 7,0 | 2,1 |

² Devolve uma única cor, não uma paleta.

A imagem já estava decodificada para todas. A Lazuli a desenha direto em 128 px, sem
ler a resolução original; por isso a diferença cresce com o tamanho.

A URL remota não pode ser lida no navegador por nenhuma delas: o site não envia
cabeçalhos CORS. No servidor, a Lazuli a analisou normalmente.

## Peso

| | Lazuli | Color Thief | node-vibrant | extract-colors | fast-average-color |
|---|---:|---:|---:|---:|---:|
| Navegador, minificado (KB) | 7,1 | 16,4 | 14,5 | **5,8** | 6,6 |
| Navegador, gzip (KB) | 3,5 | 6,7 | 5,2 | **2,2** | 2,6 |
| Em disco, com dependências (KB) | 142 | 1656 | 20099 | 192 | **76** |
| Pacotes instalados | 1 | 1 | 63 | 1 | 1 |
| Carregar no Node.js (ms) | 43 | 4 | 196 | **3** | não medido |
| Pico de memória, AVIF (MB) | **530** | 841 | 546 | 535 | não medido |

O Sharp não está incluído. Lazuli e Color Thief precisam dele no servidor, e aqui o
extract-colors também o usa. O pico de memória é quase todo da decodificação.

**Ponto fraco da Lazuli:** carregar no Node.js leva 20 a 43 ms, porque o pacote tem 19
arquivos separados. Um teste juntando tudo em um arquivo baixou para 2 a 3 ms. Isso
pesa em funções serverless e deve ser corrigido antes da publicação no npm.

## Qualidade

| | Lazuli | Color Thief | node-vibrant | extract-colors |
|---|---:|---:|---:|---:|
| Erro médio nas 6 fotos avulsas (ΔE00) | **4,8 a 9,1** | 6,3 a 11,4 | 8,0 a 13,2 | 8,1 a 12,5 |
| Cores mais parecidas da paleta (ΔE00) | 7,7 a 9,5 | 6,2 a 10,4 | 5,4 a 16,2 | 14,5 a 32,7 |
| Cores encontradas na imagem sintética | **6 de 6** | **6 de 6** | 4 de 6 | 3 de 6 |

*Erro médio* é a diferença entre cada pixel e a cor mais próxima da paleta; a Lazuli
teve o menor nas 6 fotos avulsas e em 92 das 100 da base. A métrica é CIEDE2000, que nenhuma delas usa internamente.

Ressalvas:

- Erro médio favorece paletas com mais cores. O node-vibrant tem 6 amostras fixas, e o
  extract-colors decide a quantidade (de 3 a 8). Isso explica parte do erro maior e
  também a separação maior deste último.
- O node-vibrant não busca representar a imagem, e sim preencher papéis como
  "Vibrant" e "Muted". Ele pode devolver cores que não existem nela.
- Tudo foi medido em um só computador. As fotos são do Picsum, então a base tem pouca
  ilustração, captura de tela ou logotipo.

## Recursos

| | Lazuli | Color Thief | node-vibrant | extract-colors |
|---|---|---|---|---|
| Quantidade de cores | sim | 2 a 20 | não (6 papéis) | não (por distância) |
| Participação de cada cor | sim | sim | população | sim |
| Cor de destaque ou papéis | destaque, tom e intensidade | 6 papéis | 6 papéis | não |
| Escala tonal e harmonias | sim | não | não | não |
| Contraste WCAG | sim | sim | cor de texto | não |
| Vídeo, tempo real e regiões | não | sim | não | não |
| Display P3 | não | sim | não | não |
| Abre arquivos no Node.js | com Sharp automático ou outro decodificador | com Sharp automático | JPEG, PNG, GIF, BMP e TIFF, com Jimp | não, só pixels |
| Maturidade | não publicada | consolidada | consolidada | consolidada |

## Conclusão

- **Lazuli:** a mais rápida para obter uma paleta, exceto em AVIF muito grande no servidor, com a melhor
  representação das cores e recursos para montar temas. Ainda não foi publicada nem
  usada em produção.
- **Color Thief:** a mais completa para vídeo, regiões e P3, porém a mais lenta.
- **node-vibrant:** boa se você quer papéis prontos; a mais pesada no servidor.
- **extract-colors:** a menor no navegador, com paletas mais curtas.
- **fast-average-color:** a escolha certa se basta uma cor.

Em Next.js, prefira analisar no servidor, no build ou no upload: evita o problema de
CORS e não envia JavaScript ao navegador.
