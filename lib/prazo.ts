export const DATA_REFERENCIA = "2026-09-30";
export const FERIADOS = new Set(["2026-09-07", "2026-10-12"]);

const DIA = 86_400_000;
const ms = (d: string) => Date.parse(d + "T00:00:00Z");
export const somarDias = (d: string, n: number) => new Date(ms(d) + n * DIA).toISOString().slice(0, 10);
export const diasCorridos = (de: string, ate: string) => Math.round((ms(ate) - ms(de)) / DIA);

export function diaUtil(d: string): boolean {
  const semana = new Date(ms(d)).getUTCDay();
  return semana !== 0 && semana !== 6 && !FERIADOS.has(d);
}

/** Avança n dias úteis a partir de d (sem contar d). */
export function somarDiasUteis(d: string, n: number): string {
  let atual = d;
  while (n > 0) {
    atual = somarDias(atual, 1);
    if (diaUtil(atual)) n--;
  }
  return atual;
}

/** 1 dia útil de separação (o primeiro útil após o pedido) + SLA em dias úteis. */
export const prazoCorreto = (dataPedido: string, sla: number) => somarDiasUteis(dataPedido, 1 + sla);

/** Dias úteis depois do prazo, até a entrega ou, se não entregue, até a data de referência. */
export function diasUteisAtraso(prazo: string, entrega: string | null): number {
  const fim = entrega ?? DATA_REFERENCIA;
  let n = 0;
  for (let d = somarDias(prazo, 1); d <= fim; d = somarDias(d, 1)) if (diaUtil(d)) n++;
  return n;
}
