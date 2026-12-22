import { carregarBase } from "../lib/base";
import { concentracao, prazoEmDiasCorridos, carregarSegmentos, filtroDe, porRegiao } from "../lib/achados";
import { REGRA_DEDUP } from "../lib/dedup";

const { pedidos, dedup } = carregarBase();
const pct = (x: number) => (100 * x).toFixed(1) + "%";
console.log("Deduplicação", dedup, "\n" + REGRA_DEDUP);
console.log("\nPrazo", prazoEmDiasCorridos(pedidos));
console.table(carregarSegmentos().map((s) => {
  const c = concentracao(pedidos, s.tipo, filtroDe(s));
  return { tipo: s.tipo, segmento: s.nome, casos: `${c.casos}/${c.totalTipo}`, doTipo: pct(c.participacao),
    pesoSegmento: pct(c.pesoSegmento), taxaDentro: pct(c.taxaDentro), taxaFora: pct(c.taxaFora) };
}));
const atraso = pedidos.filter((p) => p.tipo_excecao === "atraso_entrega");
console.log("atraso_entrega:", { total: atraso.length,
  atrasadosPelaDataDoSistema: atraso.filter((p) => p.atraso_sistema > 0).length,
  atrasadosPeloPrazoCorreto: atraso.filter((p) => p.atraso_real > 0).length });

// Comparação por região, para os segmentos que têm recorte em data/segmentos.json
for (const s of carregarSegmentos()) {
  const r = porRegiao(pedidos, s);
  if (r) for (const [nome, c] of [[r.nome, r.dentro], ["Demais estados", r.fora]] as const)
    console.log(nome, s.tipo, s.nome, pct(c.taxaDentro), "demais", pct(c.taxaFora), `(peso ${pct(c.pesoSegmento)})`);
}
