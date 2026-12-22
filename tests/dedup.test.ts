import { describe, expect, it } from "vitest";
import type { Pedido } from "../lib/dados";
import { deduplicar } from "../lib/dedup";

const p = (extra: Partial<Pedido>) => ({ order_id: "X1", status: "aberta", valor: 10, ...extra }) as Pedido;

describe("deduplicação", () => {
  it("fica com o status mais avançado em qualquer ordem", () => {
    for (const linhas of [[p({}), p({ status: "em_analise" })], [p({ status: "em_analise" }), p({})]]) {
      const r = deduplicar(linhas);
      expect(r.pedidos.map((x) => x.status)).toEqual(["em_analise"]);
      expect(r.linhasRemovidas).toBe(1);
    }
  });
  it("recusa diferença fora do status e empate", () => {
    expect(() => deduplicar([p({}), p({ valor: 11 })])).toThrow();
    expect(() => deduplicar([p({ status: "aguardando_cliente" }), p({ status: "aguardando_transportadora" })])).toThrow();
  });
});
