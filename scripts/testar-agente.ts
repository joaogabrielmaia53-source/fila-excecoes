import { mkdirSync, writeFileSync } from "node:fs";
import { ErroAgente, investigar, type Resultado } from "../lib/agente";
import { dados } from "../lib/app";
import { TIPOS } from "../lib/dados";
import { NOME_ACAO } from "../lib/nomes";
import { brl } from "../lib/formato";

try { process.loadEnvFile(".env.local"); } catch { /* a chave pode vir do ambiente */ }
const d = dados();
const esperar = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
const ordenados = [...d.todos].sort((a, b) => b.valorEmRisco - a.valorEmRisco);
const blocos: string[] = [];
const escolhidos = process.argv.slice(2);
for (const tipo of TIPOS.filter((t) => !escolhidos.length || escolhidos.includes(t))) {
  // um caso por tipo: o de maior valor; quando houver, um deles aguardando cliente
  const doTipo = ordenados.filter((a) => a.pedido.tipo_excecao === tipo);
  const caso = (tipo === "endereco_divergente" && doTipo.find((a) => a.pedido.status === "aguardando_cliente")) || doTipo[0];
  let r: Resultado | undefined, erro = "";
  for (let t = 0; t < 4 && !r; t++) {
    try { r = await investigar(caso, d, { esperaMaxima: 600 }); }
    catch (e) {
      erro = e instanceof Error ? e.message : String(e);
      if (e instanceof ErroAgente && e.tipo === "limite") await esperar(Math.min(e.esperaSegundos ?? 60, 90));
      else break;
    }
  }
  const p = caso.pedido;
  blocos.push(`## ${tipo}: ${p.order_id} (${p.status}, ${p.atraso_real} dias úteis de atraso)\n\n` + (r
    ? [`**Fatos (código):** ${r.fatos}`, `**Diagnóstico:** ${r.diagnostico}`, `**Ação:** ${NOME_ACAO[r.acao]} (padrão: ${NOME_ACAO[r.acao_padrao]}), custo ${brl(r.custo)}`,
       `**Motivo:** ${r.motivo_acao}`, `**Próximo passo:** ${r.proximo_passo}`, `**Mensagem:** ${r.mensagem_cliente}`,
       `**Chamado:** ${r.chamado_interno ? `${r.chamado_interno.titulo}: ${r.chamado_interno.descricao}` : "nenhum"}`,
       `**Padrões sistêmicos:** ${r.padroes_sistemicos.join("; ") || "nenhum"}`,
       `**Números a conferir:** ${r.numeros_nao_conferidos.join(", ") || "nenhum"}`].join("\n\n")
    : `FALHOU: ${erro}`));
  console.log(tipo, r ? "ok" : `falhou: ${erro}`);
  mkdirSync("derivados", { recursive: true });
  writeFileSync(process.env.SAIDA || "derivados/respostas-agente.md", `# Respostas do agente\n\nModelo: ${r?.modelo ?? "-"}\n\n${blocos.join("\n\n")}\n`);
  if (!r && /configurado|erro 40[13]/.test(erro)) break;
}
