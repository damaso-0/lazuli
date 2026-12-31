import { Comparison } from "./comparison";

export default function Page() {
  return (
    <>
      <h1>Comparação no navegador</h1>
      <p>
        Todas recebem o mesmo elemento de imagem, já carregado. As bibliotecas se alternam em
        rodadas, e a tabela mostra o melhor tempo e a mediana.
      </p>
      <Comparison />
    </>
  );
}
