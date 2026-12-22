import { readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "csv-parse/sync";

export const TIPOS = [
  "atraso_entrega", "extravio", "rastreio_parado", "devolvido_transportadora",
  "avaria_transporte", "vazamento_produto", "item_faltante", "falha_personalizacao",
  "pagamento_pendente", "ruptura_pos_venda", "endereco_divergente",
] as const;
export type Tipo = (typeof TIPOS)[number];

// Ordem de avanço da tratativa (usada na deduplicação).
export const AVANCO_STATUS = {
  aberta: 0, em_analise: 1, aguardando_cliente: 2, aguardando_transportadora: 2,
} as const;
export type Status = keyof typeof AVANCO_STATUS;

export interface Pedido {
  order_id: string; customer_id: string; marca: string; data_pedido: string; valor: number;
  sku: string; descricao_produto: string; qtd_itens: number; brinde_no_pedido: boolean;
  tipo_excecao: Tipo; status: Status; transportadora: string; uf: string; cidade: string;
  data_prometida: string; data_entrega: string | null; maquina: string | null;
  turno: string; cd: string; lote_produto: string; data_abertura_excecao: string;
}
export interface Cliente {
  customer_id: string; n_pedidos: number; receita_acumulada: number;
  data_primeiro_pedido: string; n_contatos_atendimento: number;
}
export interface Transportadora {
  transportadora: string; uf_atendida: string;
  sla_contratado_dias_uteis: number; custo_medio_frete: number;
}

type Linha = Record<string, string>;

function lerCsv(nome: string, dir: string): Linha[] {
  return parse(readFileSync(/*turbopackIgnore: true*/ path.join(dir, nome), "utf8"), {
    columns: true, skip_empty_lines: true, bom: true,
  }) as Linha[];
}

// Valor inesperado interrompe a carga: melhor falhar do que calcular errado.
function num(l: Linha, c: string): number {
  const v = Number(l[c]);
  if (!l[c] || !Number.isFinite(v)) throw new Error(`Número inválido em ${c}: "${l[c]}"`);
  return v;
}
function txt(l: Linha, c: string): string {
  if (!l[c]) throw new Error(`Campo obrigatório vazio: ${c}`);
  return l[c];
}
function data(l: Linha, c: string): string {
  const v = txt(l, c);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Error(`Data inválida em ${c}: "${v}"`);
  return v;
}
function um<T extends string>(l: Linha, c: string, aceitos: readonly T[]): T {
  const v = l[c] as T;
  if (!aceitos.includes(v)) throw new Error(`Valor desconhecido em ${c}: "${v}"`);
  return v;
}

export function carregar(dir = path.join(process.cwd(), "data")) {
  const pedidos: Pedido[] = lerCsv("pedidos_excecao.csv", dir).map((l) => ({
    order_id: txt(l, "order_id"),
    customer_id: txt(l, "customer_id"),
    marca: txt(l, "marca"),
    data_pedido: data(l, "data_pedido"),
    valor: num(l, "valor"),
    sku: txt(l, "sku"),
    descricao_produto: txt(l, "descricao_produto"),
    qtd_itens: num(l, "qtd_itens"),
    brinde_no_pedido: um(l, "brinde_no_pedido", ["True", "False"]) === "True",
    tipo_excecao: um(l, "tipo_excecao", TIPOS),
    status: um(l, "status", Object.keys(AVANCO_STATUS) as Status[]),
    transportadora: txt(l, "transportadora"),
    uf: txt(l, "uf"),
    cidade: txt(l, "cidade"),
    data_prometida: data(l, "data_prometida"),
    data_entrega: l.data_entrega ? data(l, "data_entrega") : null,
    maquina: l.maquina || null,
    turno: txt(l, "turno"),
    cd: txt(l, "cd"),
    lote_produto: txt(l, "lote_produto"),
    data_abertura_excecao: data(l, "data_abertura_excecao"),
  }));
  const clientes: Cliente[] = lerCsv("clientes.csv", dir).map((l) => ({
    customer_id: txt(l, "customer_id"),
    n_pedidos: num(l, "n_pedidos"),
    receita_acumulada: num(l, "receita_acumulada"),
    data_primeiro_pedido: data(l, "data_primeiro_pedido"),
    n_contatos_atendimento: num(l, "n_contatos_atendimento"),
  }));
  const transportadoras: Transportadora[] = lerCsv("transportadoras.csv", dir).map((l) => ({
    transportadora: txt(l, "transportadora"),
    uf_atendida: txt(l, "uf_atendida"),
    sla_contratado_dias_uteis: num(l, "sla_contratado_dias_uteis"),
    custo_medio_frete: num(l, "custo_medio_frete"),
  }));
  return { pedidos, clientes, transportadoras };
}
