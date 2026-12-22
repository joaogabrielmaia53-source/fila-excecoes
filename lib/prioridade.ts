import { readFileSync } from "node:fs";
import type { PedidoCalculado } from "./base";
import type { Cliente, Tipo } from "./dados";
import { NOME_ACAO } from "./nomes";

export type Acao = "reenviar" | "reembolsar" | "acionar_transportadora" | "confirmar_endereco" | "cobrar_pagamento" | "oferecer_substituto";

export { NOME_ACAO };

export interface Parametros {
  capacidadeDiaria: number;
  cmv: number;
  custoContato: number;
  atraso: { de: number; p: number }[]; // em ordem crescente de dias úteis
  recompra: { limiteReceita: number; acima: number; demais: number; fatorExcecaoMalResolvida: number };
}
export interface Premissas {
  aviso: string;
  atrasoValeParaPedidoEntregue: boolean;
  ticketRecompraFixo: number | null;
  outras: string[];
  porTipo: Record<Tipo, { probabilidade: number; acao: Acao; usaAtraso?: boolean }>;
}

const lerJson = <T>(arq: string) => JSON.parse(readFileSync(/*turbopackIgnore: true*/ arq, "utf8")) as T;
export const carregarParametros = (arq = "data/parametros.json") => lerJson<Parametros>(arq);
export const carregarPremissas = (arq = "config/premissas.json") => lerJson<Premissas>(arq);

export const probabilidadePorAtraso = (dias: number, p: Parametros) =>
  p.atraso.reduce((atual, faixa) => (dias >= faixa.de ? faixa.p : atual), 0);

export function custoDaAcao(acao: Acao, p: PedidoCalculado, par: Parametros): number {
  const extra = acao === "reenviar" || acao === "oferecer_substituto" ? par.cmv * p.valor + p.frete : acao === "reembolsar" ? p.valor : 0;
  return par.custoContato + extra;
}

export interface Avaliado {
  pedido: PedidoCalculado;
  acao: Acao;
  probabilidade: number;
  origemProbabilidade: "atraso" | "tipo";
  perdaRecompra: number;
  custo: number;
  valorEmRisco: number; // evitável, já descontado o custo; pode ser negativo
}

export function avaliar(p: PedidoCalculado, cliente: Cliente, par: Parametros, pre: Premissas): Avaliado {
  const { probabilidade: doTipo, acao, usaAtraso = true } = pre.porTipo[p.tipo_excecao];
  const contaAtraso = usaAtraso && (pre.atrasoValeParaPedidoEntregue || !p.data_entrega);
  const doAtraso = contaAtraso ? probabilidadePorAtraso(p.atraso_real, par) : 0;
  const probabilidade = Math.max(doTipo, doAtraso);
  const r = par.recompra;
  const chance = cliente.receita_acumulada > r.limiteReceita ? r.acima : r.demais;
  const ticket = pre.ticketRecompraFixo ?? cliente.receita_acumulada / cliente.n_pedidos;
  const perdaRecompra = chance * r.fatorExcecaoMalResolvida * ticket;
  const custo = custoDaAcao(acao, p, par);
  return {
    pedido: p, acao, probabilidade,
    origemProbabilidade: doAtraso > doTipo ? "atraso" : "tipo",
    perdaRecompra, custo,
    valorEmRisco: probabilidade * (p.valor + perdaRecompra) - custo,
  };
}

const texto = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
export const ordemDeChegada = (a: Avaliado, b: Avaliado) =>
  texto(a.pedido.data_abertura_excecao, b.pedido.data_abertura_excecao) ||
  texto(a.pedido.data_pedido, b.pedido.data_pedido) ||
  texto(a.pedido.order_id, b.pedido.order_id);
export const ordemDePrioridade = (a: Avaliado, b: Avaliado) =>
  b.valorEmRisco - a.valorEmRisco || ordemDeChegada(a, b);

export function totais(fila: Avaliado[]) {
  const soma = (f: (a: Avaliado) => number) => fila.reduce((s, a) => s + f(a), 0);
  return {
    casos: fila.length,
    perdaEvitada: soma((a) => a.valorEmRisco + a.custo),
    custo: soma((a) => a.custo),
    protegido: soma((a) => a.valorEmRisco),
  };
}

export function montarFilas(
  pedidos: PedidoCalculado[], clientes: Map<string, Cliente>, par: Parametros, pre: Premissas,
) {
  const todos = pedidos.map((p) => avaliar(p, clientes.get(p.customer_id)!, par, pre));
  const fila = [...todos].sort(ordemDePrioridade).slice(0, par.capacidadeDiaria);
  const chegada = [...todos].sort(ordemDeChegada).slice(0, par.capacidadeDiaria);
  return { todos, fila, chegada };
}

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Motivo da posição, montado em código. */
export function motivo(a: Avaliado): string {
  const origem = a.origemProbabilidade === "atraso"
    ? `${a.pedido.atraso_real} dias úteis de atraso`
    : "premissa do tipo";
  return `${Math.round(a.probabilidade * 100)}% de perda (${origem}) × (${brl(a.pedido.valor)} do pedido + ` +
    `${brl(a.perdaRecompra)} de recompra) − ${brl(a.custo)} (${NOME_ACAO[a.acao]}) = ${brl(a.valorEmRisco)} estimado`;
}
