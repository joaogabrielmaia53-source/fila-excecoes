import { describe, expect, it } from "vitest";
import { ErroAgente, investigar, montarChamado, numerosNaoConferidos } from "../lib/agente";
import { TIPOS } from "../lib/dados";
import { NOME_ACAO } from "../lib/nomes";
import type { Acao } from "../lib/prioridade";
import { limpar, mensagemCliente, motivoPadrao, proximoPasso } from "../lib/textos";
import type { PedidoCalculado } from "../lib/base";
import type { Contexto } from "../lib/ferramentas";
import { criarLimite } from "../lib/limite";
import { avaliar, carregarPremissas, type Parametros } from "../lib/prioridade";

// Tudo fictício; o modelo é simulado.
const parametros: Parametros = { capacidadeDiaria: 1, cmv: 0.5, custoContato: 1, atraso: [{ de: 1, p: 0.1 }],
  recompra: { limiteReceita: 100, acima: 0.8, demais: 0.2, fatorExcecaoMalResolvida: 0.5 } };
const pedido = { order_id: "A", customer_id: "C", tipo_excecao: "extravio", status: "aberta", valor: 100, frete: 10, sku: "S",
  lote_produto: "L", cd: "X", turno: "t", brinde_no_pedido: false, maquina: null, transportadora: "T", uf: "Z", atraso_real: 0,
  data_pedido: "2026-09-01", data_prometida: "2026-09-05", prazo_correto: "2026-09-10", data_entrega: null,
  data_abertura_excecao: "2026-09-20", sla: 3 } as PedidoCalculado;
const cliente = { customer_id: "C", n_pedidos: 2, receita_acumulada: 200, data_primeiro_pedido: "2025-01-01", n_contatos_atendimento: 0 };
const caso = avaliar(pedido, cliente, parametros, carregarPremissas());
const ctx: Contexto = { pedidos: [pedido], clientes: new Map([["C", cliente]]), todos: [caso], parametros };

const chamada = (name: string, args = {}) => ({ id: name, type: "function", function: { name, arguments: JSON.stringify(args) } });
const resposta = (...tool_calls: unknown[]) => new Response(JSON.stringify({ choices: [{ message: { role: "assistant", tool_calls } }] }));
const conclusao = chamada("registrar_resultado", { diagnostico: "Pacote sumiu. Pela política, são 3 dias.", acao: "reembolsar", motivo_acao: "Sem solução." });
const consultas = ["buscar_pedido", "historico_cliente", "prazo_correto", "padroes_relacionados"].map((n) => chamada(n));
const simular = (...respostas: Response[]) => (async () => respostas.shift()!) as unknown as typeof fetch;

describe("textos fixos e filtro", () => {
  const acoes = Object.keys(NOME_ACAO) as Acao[];
  it("mensagens não prometem prazo nem reembolso e pedem foto nos defeitos", () => {
    for (const acao of acoes) for (const tipo of TIPOS) for (const aguardando of [true, false]) {
      const m = mensagemCliente(acao, tipo, aguardando);
      expect(m).not.toMatch(/reembols|prazo|\d|dias|horas|imediat/i);
      expect(m.includes("foto ") && m.includes("envie")).toBe(["avaria_transporte", "vazamento_produto", "item_faltante"].includes(tipo));
      if (aguardando) expect(m).toContain("Para seguirmos");
      if (tipo === "pagamento_pendente") expect(m + proximoPasso(acao, tipo, aguardando) + motivoPadrao(acao, tipo)).not.toMatch(/atras/i);
    }
  });
  it("filtra prazo, política e atraso onde não é o problema", () => {
    expect(limpar("Produto quebrou. Está atrasado. Atraso de 3 dias. A política manda.", "avaria_transporte", false)).toBe("Produto quebrou.");
    expect(limpar("O pedido está atrasado. O rastreio parou.", "rastreio_parado", false)).toBe("O pedido está atrasado. O rastreio parou.");
    expect(limpar("A entrega está atrasada.", "pagamento_pendente", false)).toBe("");
  });
  it("filtra contagem por extenso, ação padrão e frase solta", () => {
    expect(limpar("O item chegou. Foi um dia útil depois. A ação padrão é esta. Isso ajuda.", "item_faltante", false)).toBe("O item chegou.");
  });
  it("chamado cita a fatia das exceções do grupo", () => {
    const c = montarChamado("vazamento_produto", [{ dimensao: "lote", valor: "Z", casos_deste_tipo_no_grupo: 30,
      percentual_das_excecoes_do_grupo: 90.5, percentual_fora_do_grupo: 2, sistemico: true }]);
    expect(c?.descricao).toContain("90,5% das exceções deste lote");
  });
});

describe("agente", () => {
  it("usa as ferramentas, calcula o custo em código e não abre chamado sem padrão sistêmico", async () => {
    const r = await investigar(caso, ctx, { chave: "x", buscar: simular(resposta(...consultas), resposta(conclusao)) });
    expect(r.acao).toBe("reembolsar");
    expect(r.acao_padrao).toBe("reenviar");
    expect(r.custo).toBe(101);
    expect(r.diagnostico).toBe("Pacote sumiu.");
    expect(r.mensagem_cliente).not.toMatch(/reembols|prazo|\d/i);
    expect(r.chamado_interno).toBeNull();
    expect(r.ferramentas_usadas).toHaveLength(4);
  });
  it("não aceita reenviar item sem estoque", async () => {
    const semEstoque = avaliar({ ...pedido, tipo_excecao: "ruptura_pos_venda" }, cliente, parametros, carregarPremissas());
    const reenviar = chamada("registrar_resultado", { diagnostico: "d", acao: "reenviar", motivo_acao: "m" });
    let n = 0;
    const buscar = (async () => resposta(...(n++ ? [reenviar] : consultas))) as unknown as typeof fetch;
    await expect(investigar(semEstoque, ctx, { chave: "x", buscar })).rejects.toThrow("limite de chamadas");
  });
  it("recusa conclusão sem consultas e para no limite de chamadas", async () => {
    let n = 0;
    const buscar = (async () => (n++, resposta(conclusao))) as unknown as typeof fetch;
    await expect(investigar(caso, ctx, { chave: "x", buscar })).rejects.toThrow("limite de chamadas");
    expect(n).toBe(8);
  });
  it("avisa em limite, erro, rede e falta de chave", async () => {
    const falha = (buscar: typeof fetch, chave = "x") => investigar(caso, ctx, { chave, buscar }).catch((e: ErroAgente) => e.tipo);
    expect(await falha(simular(new Response("{}", { status: 429, headers: { "retry-after": "70" } })))).toBe("limite");
    expect(await falha(simular(new Response("{}", { status: 500 })))).toBe("api");
    expect(await falha((async () => { throw new Error("rede"); }) as typeof fetch)).toBe("api");
    expect(await falha(simular(), "")).toBe("configuracao");
  });
  it("espera o limite curto por minuto e continua", async () => {
    const esperas: number[] = [];
    const r = await investigar(caso, ctx, { chave: "x", pausar: async (s) => void esperas.push(s),
      buscar: simular(new Response("{}", { status: 429, headers: { "retry-after": "4" } }), resposta(...consultas), resposta(conclusao)) });
    expect(r.acao).toBe("reembolsar");
    expect(esperas).toEqual([4]);
  });
  it("aponta números que não vieram dos dados", () => {
    expect(numerosNaoConferidos("XY-01 no AB9: R$ 100,00 em 10/09/2026 e 37 dias", '{"v":100,"d":"2026-09-10"}')).toEqual(["37"]);
  });
  it("limita por pessoa e no total do dia", () => {
    const l = criarLimite(() => 1000, { porPessoaPorMinuto: 2, totalPorDia: 3 });
    expect([l("a"), l("a"), l("a"), l("b"), l("c")].map((x) => x.ok)).toEqual([true, true, false, true, false]);
  });
});
