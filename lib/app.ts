import { readFileSync } from "node:fs";
import { carregarBase } from "./base";
import { carregarParametros, carregarPremissas, montarFilas } from "./prioridade";

let cache: ReturnType<typeof montar> | undefined;

function montar() {
  const base = carregarBase();
  const parametros = carregarParametros();
  const premissas = carregarPremissas();
  const filas = montarFilas(base.pedidos, base.clientes, parametros, premissas);
  return { ...base, parametros, premissas, ...filas };
}

/** Dados e cálculos do servidor, montados uma vez por processo. */
export const dados = () => (cache ??= montar());

export const carregarCausas = () =>
  JSON.parse(readFileSync(/*turbopackIgnore: true*/ "data/causas.json", "utf8")) as { id: string; titulo: string; dono: string; correcao: string }[];
