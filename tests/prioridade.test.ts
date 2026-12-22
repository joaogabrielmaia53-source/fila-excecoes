import { describe, expect, it } from "vitest";
import type { PedidoCalculado } from "../lib/base";
import type { Cliente } from "../lib/dados";
import { avaliar, carregarPremissas, montarFilas, probabilidadePorAtraso, type Parametros } from "../lib/prioridade";

// Parâmetros e pedidos fictícios: não repetem os dados do projeto.
const par: Parametros = {
  capacidadeDiaria: 1, cmv: 0.5, custoContato: 1,
  atraso: [{ de: 1, p: 0.1 }, { de: 5, p: 0.8 }],
  recompra: { limiteReceita: 100, acima: 0.8, demais: 0.2, fatorExcecaoMalResolvida: 0.5 },
};
const pre = carregarPremissas();
const ped = (x: Partial<PedidoCalculado> = {}) => ({
  order_id: "A", customer_id: "C", valor: 100, frete: 10, atraso_real: 0, data_entrega: null,
  tipo_excecao: "extravio", data_pedido: "2026-01-01", data_abertura_excecao: "2026-01-02", ...x,
}) as PedidoCalculado;
const cli: Cliente = { customer_id: "C", n_pedidos: 2, receita_acumulada: 200, data_primeiro_pedido: "2025-01-01", n_contatos_atendimento: 0 };

describe("prioridade", () => {
  it("faixas de atraso respeitam os limites", () => {
    expect([0, 1, 4, 5, 50].map((d) => probabilidadePorAtraso(d, par))).toEqual([0, 0.1, 0.1, 0.8, 0.8]);
  });
  it("calcula p × (valor + recompra) − custo", () => {
    const a = avaliar(ped(), cli, par, pre); // recompra 0,8 × 0,5 × 100 = 40; custo 1 + 50 + 10
    expect(a.custo).toBe(61);
    expect(a.valorEmRisco).toBeCloseTo(pre.porTipo.extravio.probabilidade * 140 - 61);
  });
  it("usa o maior entre atraso e tipo, respeitando a opção dos entregues", () => {
    const p = ped({ atraso_real: 9, data_entrega: "2026-01-20" });
    expect(avaliar(p, cli, par, { ...pre, atrasoValeParaPedidoEntregue: true }).probabilidade).toBe(0.8);
    expect(avaliar(p, cli, par, { ...pre, atrasoValeParaPedidoEntregue: false }).probabilidade)
      .toBe(pre.porTipo.extravio.probabilidade);
  });
  it("substituto custa como reenvio e o ticket fixo substitui o do cliente", () => {
    const a = avaliar(ped({ tipo_excecao: "ruptura_pos_venda" }), cli, par, { ...pre, ticketRecompraFixo: 50 });
    expect(a.acao).toBe("oferecer_substituto");
    expect(a.custo).toBe(61);
    expect(a.perdaRecompra).toBeCloseTo(20);
  });
  it("pagamento pendente ignora o atraso", () => {
    const a = avaliar(ped({ tipo_excecao: "pagamento_pendente", atraso_real: 30 }), cli, par, pre);
    expect(a.probabilidade).toBe(pre.porTipo.pagamento_pendente.probabilidade);
    expect(a.origemProbabilidade).toBe("tipo");
  });
  it("a fila segue o valor e a chegada segue a abertura", () => {
    const r = montarFilas(
      [ped({ order_id: "velho", valor: 10, data_abertura_excecao: "2026-01-01" }), ped({ order_id: "caro", valor: 900 })],
      new Map([["C", cli]]), par, { ...pre, porTipo: { ...pre.porTipo, extravio: { probabilidade: 0.9, acao: "reenviar" } } },
    );
    expect(r.fila[0].pedido.order_id).toBe("caro");
    expect(r.chegada[0].pedido.order_id).toBe("velho");
  });
});
