import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { carregarBase } from "../lib/base";
import { concentracao, prazoEmDiasCorridos, carregarSegmentos, filtroDe } from "../lib/achados";
import { carregarParametros, carregarPremissas, montarFilas, totais } from "../lib/prioridade";

// Os valores esperados derivam dos dados, por isso ficam em data/ (fora do git).
const ARQ = "data/esperado.json";

describe.skipIf(!existsSync(ARQ))("números sobre os dados reais", () => {
  const carregar = () => ({ base: carregarBase(), e: JSON.parse(readFileSync(ARQ, "utf8")) });
  it("deduplicação", () => {
    const { base, e } = carregar();
    expect(base.dedup).toEqual(e.dedup);
    expect(new Set(base.pedidos.map((p) => p.order_id)).size).toBe(base.pedidos.length);
  });
  it("prazo do sistema em dias corridos e correção", () => {
    const { base, e } = carregar();
    expect(prazoEmDiasCorridos(base.pedidos)).toEqual(e.prazo);
    expect(base.pedidos.every((p) => p.prazo_correto >= p.data_prometida)).toBe(true);
    const atraso = base.pedidos.filter((p) => p.tipo_excecao === "atraso_entrega");
    expect(atraso.filter((p) => p.atraso_real > 0).length).toBe(e.atrasoReal);
  });
  it("concentrações", () => {
    const { base, e } = carregar();
    for (const s of carregarSegmentos()) {
      const c = concentracao(base.pedidos, s.tipo, filtroDe(s));
      expect([c.casos, c.totalTipo], s.id).toEqual(e.concentracao[s.id]);
    }
  });
});

describe.skipIf(!existsSync(ARQ))("parâmetros e fila sobre os dados reais", () => {
  it("parametros.json confere com parametros.md", () => {
    const md = readFileSync("data/parametros.md", "utf8");
    const p = carregarParametros();
    const pc = (x: number) => `${Math.round(x * 100)}%`;
    const { trechosParametros } = JSON.parse(readFileSync(ARQ, "utf8"));
    const valores: Record<string, string> = {
      capacidade: `${p.capacidadeDiaria}`, cmv: pc(p.cmv), contato: `${p.custoContato},00`,
      a1: pc(p.atraso[0].p), a2: pc(p.atraso[1].p), a3: pc(p.atraso[2].p), a4: pc(p.atraso[3].p),
      acima: pc(p.recompra.acima), demais: pc(p.recompra.demais),
    };
    for (const t of trechosParametros as string[])
      expect(md).toContain(t.replace(/\{(\w+)\}/g, (_, k) => valores[k]));
  });
  it("totais da fila e da ordem de chegada", () => {
    const e = JSON.parse(readFileSync(ARQ, "utf8"));
    const { pedidos, clientes } = carregarBase();
    const r = montarFilas(pedidos, clientes, carregarParametros(), carregarPremissas());
    expect(totais(r.fila).protegido).toBeCloseTo(e.fila.protegido, 1);
    expect(totais(r.chegada).protegido).toBeCloseTo(e.fila.chegada, 1);
  });
});
