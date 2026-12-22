import { concentracao, prazoEmDiasCorridos, type Filtro } from "./achados";
import type { PedidoCalculado } from "./base";
import type { Cliente } from "./dados";
import { custoDaAcao, NOME_ACAO, type Acao, type Avaliado, type Parametros } from "./prioridade";
import { DATA_REFERENCIA, diasCorridos, diaUtil, somarDias } from "./prazo";

export interface Contexto {
  pedidos: PedidoCalculado[];
  clientes: Map<string, Cliente>;
  todos: Avaliado[];
  parametros: Parametros;
}

export const ACOES = Object.keys(NOME_ACAO) as Acao[];

/** Ações possíveis por tipo: regra de negócio aplicada em código. */
export function acoesPermitidas(p: PedidoCalculado): Acao[] {
  if (p.tipo_excecao === "ruptura_pos_venda") return ["oferecer_substituto", "reembolsar"]; // não há estoque para reenviar
  if (p.tipo_excecao === "pagamento_pendente") return ["cobrar_pagamento"];
  return ["reenviar", "reembolsar", "acionar_transportadora", "confirmar_endereco"];
}

/** Fatos do caso escritos pelo código, para o modelo não precisar recontar. */
export function fatosDoCaso(p: PedidoCalculado): string {
  const d = prazoDoPedido(p);
  const br = (x: string) => x.split("-").reverse().join("/");
  const aberta = `Exceção aberta em ${br(p.data_abertura_excecao)}, há ${d.dias_uteis_desde_abertura_da_excecao} dias úteis.`;
  if (p.tipo_excecao === "pagamento_pendente") return `Pagamento pendente. ${aberta}`;
  const atraso = p.atraso_real ? `${p.atraso_real} ${p.atraso_real === 1 ? "dia útil" : "dias úteis"} de atraso` : "sem atraso";
  const entrega = p.data_entrega ? `Entregue em ${br(p.data_entrega)}, ${atraso}.`
    : `Ainda não entregue; prazo correto ${br(p.prazo_correto)}, ${atraso} até ${br(DATA_REFERENCIA)}.`;
  const estoque = p.tipo_excecao === "ruptura_pos_venda" ? " Produto sem estoque: o item original não pode ser enviado." : "";
  return `${entrega}${estoque} ${aberta}`;
}

// Limiares para chamar um padrão de sistêmico (decisão do código, não do modelo).
const MIN_CASOS = 20;
const MIN_RAZAO = 2;

const pc = (x: number) => Math.round(x * 1000) / 10;
const reais = (x: number) => Math.round(x * 100) / 100;

/** Compara o tipo de exceção do pedido dentro e fora de cada grupo a que ele pertence. */
export function padroesRelacionados(p: PedidoCalculado, pedidos: PedidoCalculado[]) {
  const grupos: [string, string, Filtro, PedidoCalculado[]][] = [];
  if (p.maquina) grupos.push(["máquina", p.maquina, (x) => x.maquina === p.maquina, pedidos.filter((x) => x.maquina)]);
  grupos.push(["lote", `${p.sku} lote ${p.lote_produto}`, (x) => x.sku === p.sku && x.lote_produto === p.lote_produto, pedidos]);
  grupos.push(["turno", `${p.cd}, ${p.turno}${p.brinde_no_pedido ? ", com brinde" : ", sem brinde"}`,
    (x) => x.cd === p.cd && x.turno === p.turno && x.brinde_no_pedido === p.brinde_no_pedido, pedidos]);
  grupos.push(["transportadora", p.transportadora, (x) => x.transportadora === p.transportadora, pedidos]);
  grupos.push(["transportadora no estado", `${p.transportadora} em ${p.uf}`,
    (x) => x.transportadora === p.transportadora, pedidos.filter((x) => x.uf === p.uf)]);
  return grupos.map(([dimensao, valor, filtro, universo]) => {
    const c = concentracao(universo, p.tipo_excecao, filtro);
    const sistemico = c.casos >= MIN_CASOS && c.taxaDentro >= MIN_RAZAO * c.taxaFora;
    return {
      dimensao, valor, casos_deste_tipo_no_grupo: c.casos,
      percentual_das_excecoes_do_grupo: pc(c.taxaDentro),
      percentual_fora_do_grupo: Number.isFinite(c.taxaFora) ? pc(c.taxaFora) : null,
      sistemico,
    };
  });
}

function prazoDoPedido(p: PedidoCalculado) {
  let semana = 0; // dias úteis desde a abertura da exceção até a data de referência
  for (let d = somarDias(p.data_abertura_excecao, 1); d <= DATA_REFERENCIA; d = somarDias(d, 1)) if (diaUtil(d)) semana++;
  return {
    data_referencia: DATA_REFERENCIA, data_pedido: p.data_pedido,
    data_prometida_pelo_sistema: p.data_prometida, prazo_correto: p.prazo_correto,
    sistema_usou_dias_corridos: prazoEmDiasCorridos([p]).iguaisACorridos === 1,
    data_entrega: p.data_entrega, dias_uteis_de_atraso: p.atraso_real,
    dias_uteis_desde_abertura_da_excecao: semana,
    dias_corridos_desde_abertura_da_excecao: diasCorridos(p.data_abertura_excecao, DATA_REFERENCIA),
  };
}

export const NOMES_FERRAMENTAS = ["buscar_pedido", "historico_cliente", "prazo_correto", "padroes_relacionados"] as const;

// Em pagamento pendente não se fala em entrega: estes campos não chegam ao modelo.
const CAMPOS_DE_ENTREGA = /prazo|atraso|entrega|prometida|corridos/;
const semEntrega = <T extends object>(p: PedidoCalculado, dado: T) => p.tipo_excecao !== "pagamento_pendente" ? dado
  : Object.fromEntries(Object.entries(dado).filter(([k]) => !CAMPOS_DE_ENTREGA.test(k)));

/** Executa uma ferramenta sempre sobre o pedido do caso, nunca sobre outro. */
export function executarFerramenta(nome: string, a: Avaliado, ctx: Contexto): unknown {
  const p = a.pedido;
  switch (nome) {
    case "buscar_pedido": {
      const { customer_id: _, atraso_sistema: __, ...pedido } = p;
      return semEntrega(p, {
        ...pedido,
        fatos: fatosDoCaso(p),
        acoes_permitidas: acoesPermitidas(p),
        ...(!p.data_entrega && p.atraso_real > 10 && !["falha_personalizacao", "pagamento_pendente"].includes(p.tipo_excecao) && acoesPermitidas(p).includes("reenviar")
          ? { orientacao: "Não entregue e com mais de 10 dias úteis de atraso: dificilmente chega. Avalie reenviar (ou reembolsar) em vez de só acionar a transportadora." }
          : {}),
        acao_padrao: a.acao,
        custo_de_cada_acao_em_reais: Object.fromEntries(acoesPermitidas(p).map((x) => [x, reais(custoDaAcao(x, p, ctx.parametros))])),
        probabilidade_de_perda_percentual: pc(a.probabilidade),
        valor_evitavel_estimado_em_reais: reais(a.valorEmRisco),
      });
    }
    case "historico_cliente": {
      const { customer_id: _, ...c } = ctx.clientes.get(p.customer_id)!;
      return { ...c, outras_excecoes_abertas: ctx.pedidos.filter((x) => x.customer_id === p.customer_id && x.order_id !== p.order_id)
        .map((x) => ({ order_id: x.order_id, tipo: x.tipo_excecao, status: x.status })) };
    }
    case "prazo_correto": return semEntrega(p, { situacao: fatosDoCaso(p), ...prazoDoPedido(p) });
    case "padroes_relacionados": return padroesRelacionados(p, ctx.pedidos);
    default: return { erro: `Ferramenta desconhecida: ${nome}` };
  }
}
