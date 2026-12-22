import { readFileSync } from "node:fs";
import type { Tipo } from "./dados";
import type { PedidoCalculado } from "./base";
import { diasCorridos } from "./prazo";

export type Filtro = (p: PedidoCalculado) => boolean;

/**
 * A base só tem exceções (não há total de pedidos). Logo "taxa" é a fatia das
 * exceções do segmento que são daquele tipo, não uma taxa de defeito por pedido.
 */
export function concentracao(base: PedidoCalculado[], tipo: Tipo, segmento: Filtro) {
  const seg = base.filter(segmento);
  const doTipo = base.filter((p) => p.tipo_excecao === tipo);
  const k = seg.filter((p) => p.tipo_excecao === tipo).length;
  return {
    casos: k,
    totalTipo: doTipo.length,
    participacao: k / doTipo.length, // quanto do tipo está no segmento
    pesoSegmento: seg.length / base.length, // quanto de tudo está no segmento
    taxaDentro: k / seg.length,
    taxaFora: (doTipo.length - k) / (base.length - seg.length),
  };
}

export interface Segmento {
  id: string;
  tipo: Tipo;
  nome: string;
  onde: Partial<PedidoCalculado>; // todos os campos precisam bater
  recorte?: { nome: string; ufs: string[] }; // compara dentro e fora desses estados
}

export const filtroDe = (s: Segmento): Filtro => (p) =>
  Object.entries(s.onde).every(([campo, valor]) => p[campo as keyof PedidoCalculado] === valor);

/** Os segmentos revelam os achados, por isso ficam em data/ (fora do git). */
export const carregarSegmentos = (arq = "data/segmentos.json") =>
  JSON.parse(readFileSync(/*turbopackIgnore: true*/ arq, "utf8")) as Segmento[];

/** Achado 1: a data do sistema é data_pedido + (1 + SLA) dias corridos? */
export function prazoEmDiasCorridos(base: PedidoCalculado[]) {
  return {
    total: base.length,
    iguaisACorridos: base.filter((p) => diasCorridos(p.data_pedido, p.data_prometida) === 1 + p.sla).length,
    prazoMudou: base.filter((p) => p.prazo_correto !== p.data_prometida).length,
  };
}

/** Repete a comparação dentro e fora dos estados do recorte, para separar o efeito da região. */
export function porRegiao(base: PedidoCalculado[], s: Segmento) {
  if (!s.recorte) return null;
  const ufs = new Set(s.recorte.ufs);
  return {
    nome: s.recorte.nome,
    dentro: concentracao(base.filter((p) => ufs.has(p.uf)), s.tipo, filtroDe(s)),
    fora: concentracao(base.filter((p) => !ufs.has(p.uf)), s.tipo, filtroDe(s)),
  };
}
