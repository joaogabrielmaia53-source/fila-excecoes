import Link from "next/link";
import { dados } from "@/lib/app";
import { brl, inteiro, nome, pct } from "@/lib/formato";
import { NOME_ACAO, totais } from "@/lib/prioridade";
import { Premissas } from "./componentes/Premissas";

export default function Hoje() {
  const { fila, chegada, todos, pedidos } = dados();
  const f = totais(fila), c = totais(chegada);
  return (
    <>
      <h1>Hoje: {fila.length} casos para tratar</h1>
      <p className="sub">Escolhidos entre {inteiro(pedidos.length)} exceções abertas, do maior para o menor valor evitável estimado.</p>
      <div className="grade">
        <div className="cartao"><div className="rotulo">R$ protegido nesta fila (estimado)</div>
          <div className="numero">{brl(f.protegido)}</div>
          <small>Perda evitada {brl(f.perdaEvitada)} − custo {brl(f.custo)} (estimados)</small></div>
        <div className="cartao"><div className="rotulo">R$ protegido por ordem de chegada (estimado)</div>
          <div className="numero">{brl(c.protegido)}</div>
          <small>Perda evitada {brl(c.perdaEvitada)} − custo {brl(c.custo)} (estimados)</small></div>
        <div className="cartao"><div className="rotulo">Diferença (estimada)</div>
          <div className="numero">{brl(f.protegido - c.protegido)}</div>
          <small>As duas filas são medidas pela mesma estimativa, então a priorizada vence por construção.</small></div>
      </div>
      <p><small>Fora da fila: {inteiro(todos.length - fila.length)} casos, que continuam precisando de tratativa.</small></p>
      <details><summary>Premissas (a composição da fila depende delas)</summary><Premissas /></details>
      <section className="cartao rolagem">
        <table>
          <thead><tr><th>#</th><th>Pedido</th><th>Tipo</th><th>Motivo da posição</th><th className="n">Valor evitável (estimado)</th></tr></thead>
          <tbody>
            {fila.map((a, i) => (
              <tr key={a.pedido.order_id}>
                <td className="n">{i + 1}</td>
                <td><Link href={`/caso/${a.pedido.order_id}`} prefetch={false}>{a.pedido.order_id}</Link><br /><small>{a.pedido.marca}</small></td>
                <td>{nome(a.pedido.tipo_excecao)}<br /><small>{nome(a.pedido.status)}</small></td>
                <td>{pct(a.probabilidade)} de perda ({a.origemProbabilidade === "atraso" ? `${a.pedido.atraso_real} dias úteis de atraso` : "premissa do tipo"})
                  <br /><small>Pedido {brl(a.pedido.valor)} + recompra {brl(a.perdaRecompra)} (estimada). Ação: {NOME_ACAO[a.acao]}, {brl(a.custo)} (estimado).</small></td>
                <td className="n">{brl(a.valorEmRisco)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
