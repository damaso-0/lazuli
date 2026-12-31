# Lazuli no Next.js, comparada a outras bibliotecas

Next.js 16 com três páginas:

- `/`: cartões com o tema da própria imagem, calculado no build. Nenhum JavaScript
  da Lazuli vai para o navegador.
- `/servidor`: as bibliotecas lado a lado, executadas a cada visita, e a análise da
  URL remota.
- `/navegador`: a mesma comparação no navegador, com medição de tempo.

```sh
npm install
npm run photos  # necessário na primeira vez: baixa 100 fotos e a imagem remota (20 MB)
npm run build
npm start
npm run bench   # medições no servidor, cerca de 8 minutos
npm run size    # peso no navegador e em disco
```

A Lazuli é instalada de `vendor/lazuli-0.0.0.tgz`, como viria do npm. Depois de
alterá-la, rode `npm run update-lazuli`.

Para gravar as medições do navegador em `results/client.json`, inicie com a variável
`SALVAR_RESULTADOS=1`, abra `/navegador` e clique em Comparar. Leva uns 2 minutos.

Os números e as conclusões estão em [RESULTADOS.md](RESULTADOS.md).

## Imagens

As fotos do Picsum vêm do [Unsplash](https://unsplash.com/license), e `local.avif`, do
[Pexels](https://www.pexels.com/license/) (foto 32655299); as duas licenças permitem o uso.
`remota.webp` pertence ao inbudo.pl e não é distribuída com o projeto.
