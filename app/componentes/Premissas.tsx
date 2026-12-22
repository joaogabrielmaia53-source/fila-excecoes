import { dados } from "@/lib/app";
import { brl, nome, pct } from "@/lib/formato";
import { NOME_ACAO } from "@/lib/prioridade";

export function Premissas() {
  const { premissas, parametros: p, dedup } = dados();
  return (
    <section className="cartao premissas">
      <h2>Premissas do cálculo</h2>
      <p>
        <strong>Valor estimado</strong> = probabilidade de perda × (valor do pedido + perda de recompra) − custo de resolver.
        A composição da fila depende destas premissas: mudar as probabilidades muda quem entra.
      </p>
      <p><small>{premissas.aviso}</small></p>
      <div className="rolagem">
        <table>
          <thead><tr><th>Tipo</th><th className="n">Perda se não tratado</th><th>Ação padrão</th></tr></thead>
          <tbody>
            {Object.entries(premissas.porTipo).map(([tipo, x]) => (
              <tr key={tipo}><td>{nome(tipo)}</td><td className="n">{pct(x.probabilidade)}</td><td>{NOME_ACAO[x.acao]}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul>
        {premissas.outras.map((t) => <li key={t}>{t}</li>)}
        <li>Atraso em pedido já entregue {premissas.atrasoValeParaPedidoEntregue ? "também conta" : "não conta"} para a probabilidade.</li>
        {premissas.ticketRecompraFixo !== null && <li>Ticket da recompra fixo em {brl(premissas.ticketRecompraFixo)}.</li>}
      </ul>
      <p><strong>Parâmetros do negócio:</strong> CMV {pct(p.cmv)}; contato {brl(p.custoContato)}; recompra {pct(p.recompra.acima)} acima
        de {brl(p.recompra.limiteReceita)} de receita e {pct(p.recompra.demais)} nos demais, multiplicada por {pct(p.recompra.fatorExcecaoMalResolvida)} na perda.
        Atraso (dias úteis): {p.atraso.map((f) => `a partir de ${f.de}: ${pct(f.p)}`).join("; ")}.</p>
      <p><small>Pedidos repetidos: {dedup.idsRepetidos} ({dedup.linhasRemovidas} linhas removidas). Fica o status mais avançado.</small></p>
    </section>
  );
}
