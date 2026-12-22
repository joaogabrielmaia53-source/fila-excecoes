import { readFileSync, writeFileSync } from "node:fs";
import type { Resultado } from "./agente";

const ARQ = "data/analises.json"; // derivado dos dados: fica fora do git

export function analisesSalvas(): Record<string, Resultado> {
  try { return JSON.parse(readFileSync(/*turbopackIgnore: true*/ ARQ, "utf8")); } catch { return {}; }
}

/** Em servidor com disco somente leitura (Vercel) a análise nova fica só em memória. */
export function salvarAnalise(orderId: string, r: Resultado) {
  try { writeFileSync(ARQ, JSON.stringify({ ...analisesSalvas(), [orderId]: r }, null, 1)); } catch { /* somente leitura */ }
}
