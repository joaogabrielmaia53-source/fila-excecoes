import { mkdirSync, writeFileSync } from "node:fs";
import { carregarBase } from "../lib/base";
import { carregarParametros, carregarPremissas, montarFilas, motivo, totais, type Avaliado } from "../lib/prioridade";

const { pedidos, clientes } = carregarBase();
const par = carregarParametros();
const pre = carregarPremissas();
const r = montarFilas(pedidos, clientes, par, pre);
const fmt = (t: ReturnType<typeof totais>) =>
  Object.fromEntries(Object.entries(t).map(([k, v]) => [k, Math.round(v * 100) / 100]));
const porTipo = (l: Avaliado[]) =>
  l.reduce<Record<string, number>>((m, a) => ((m[a.pedido.tipo_excecao] = (m[a.pedido.tipo_excecao] ?? 0) + 1), m), {});

console.log("Fila", fmt(totais(r.fila)), "\nChegada", fmt(totais(r.chegada)));
console.log("Em ambas:", r.fila.filter((a) => r.chegada.includes(a)).length);
console.log("Positivos:", r.todos.filter((a) => a.valorEmRisco > 0).length, "de", r.todos.length, "| corte:", r.fila.at(-1)!.valorEmRisco.toFixed(2));
console.table({ todos: porTipo(r.todos), positivos: porTipo(r.todos.filter((a) => a.valorEmRisco > 0)), fila: porTipo(r.fila), chegada: porTipo(r.chegada) });
console.log("Fila: já entregues", r.fila.filter((a) => a.pedido.data_entrega).length,
  "| probabilidade vinda do atraso", r.fila.filter((a) => a.origemProbabilidade === "atraso").length,
  "| status", r.fila.reduce<Record<string, number>>((m, a) => ((m[a.pedido.status] = (m[a.pedido.status] ?? 0) + 1), m), {}));
r.fila.slice(0, 5).forEach((a, i) => console.log(i + 1, a.pedido.order_id, a.pedido.tipo_excecao, motivo(a)));

// Sensibilidade: quanto a fila muda se as premissas mudarem
const reais = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
const composicao = (l: Avaliado[]) =>
  Object.entries(porTipo(l)).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ${n}`).join(", ");
const escalar = (f: number) => ({ ...pre, porTipo: Object.fromEntries(Object.entries(pre.porTipo)
  .map(([t, x]) => [t, { ...x, probabilidade: Math.min(1, x.probabilidade * f) }])) as typeof pre.porTipo });
const cenarios = [
  ["premissas atuais", pre],
  ["probabilidades por tipo pela metade", escalar(0.5)],
  ["probabilidades por tipo x1,5 (teto de 100%)", escalar(1.5)],
  ["atraso não conta se já entregue", { ...pre, atrasoValeParaPedidoEntregue: false }],
] as const;
const linhas = cenarios.map(([nome, alt]) => {
  const v = montarFilas(pedidos, clientes, par, alt);
  const ids = new Set(v.fila.map((a) => a.pedido.order_id));
  const mantidos = r.fila.filter((a) => ids.has(a.pedido.order_id)).length;
  return `| ${nome} | ${mantidos} | ${reais(totais(v.fila).protegido)} | ${reais(totais(v.chegada).protegido)} | ${composicao(v.fila)} |`;
});
const relatorio = `# Sensibilidade da fila (notas para o README)

A composição da fila depende das premissas de config/premissas.json. Os valores em R$ são estimados.

| Cenário | Casos da fila atual mantidos | R$ protegido (fila) | R$ protegido (chegada) | Composição da fila |
|---|---|---|---|---|
${linhas.join("\n")}
`;
mkdirSync("derivados", { recursive: true });
writeFileSync("derivados/sensibilidade.md", relatorio);
console.log(relatorio);
