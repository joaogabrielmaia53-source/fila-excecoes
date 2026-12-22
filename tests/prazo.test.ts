import { describe, expect, it } from "vitest";
import { diasUteisAtraso, prazoCorreto } from "../lib/prazo";

describe("prazo em dias úteis", () => {
  it("sexta, sábado e domingo têm a segunda seguinte como dia 1", () => {
    for (const d of ["2026-08-07", "2026-08-08", "2026-08-09"]) expect(prazoCorreto(d, 1)).toBe("2026-08-11");
  });
  it("pula os feriados de 07/09 e 12/10", () => {
    expect(prazoCorreto("2026-09-04", 1)).toBe("2026-09-09");
    expect(prazoCorreto("2026-10-09", 1)).toBe("2026-10-14");
  });
  it("conta só dias úteis de atraso e nunca fica negativo", () => {
    expect(diasUteisAtraso("2026-09-04", "2026-09-08")).toBe(1);
    expect(diasUteisAtraso("2026-09-10", "2026-09-09")).toBe(0);
  });
  it("sem entrega, conta até a data de referência", () => {
    expect(diasUteisAtraso("2026-09-28", null)).toBe(2);
    expect(diasUteisAtraso("2026-10-05", null)).toBe(0);
  });
});
