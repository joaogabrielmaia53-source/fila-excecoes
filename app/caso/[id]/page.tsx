import { notFound } from "next/navigation";
import { analisesSalvas } from "@/lib/analises";
import { dados } from "@/lib/app";
import { brl, dataBr, nome, pct } from "@/lib/formato";
import { NOME_ACAO } from "@/lib/prioridade";
import { Investigar } from "../../componentes/Investigar";
import { Premissas } from "../../componentes/Premissas";

export default async function Caso({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { todos, fila, clientes } = dados();
  const a = todos.find((x) => x.pedido.order_id === id);
  if (!a) notFound();
  const p = a.pedido;
  const c = clientes.get(p.customer_id)!;
  const posicao = fila.findIndex((x) => x.pedido.order_id === id) + 1;
  const campos = (linhas: [string, string | number][]) => (
    <dl>{linhas.map(([k, v]) => <div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
  );
  return (
    <>
      <h1>Pedido {p.order_id}</h1>
      <p className="sub">{nome(p.tipo_excecao)} · {nome(p.status)} · {posicao ? `posição ${posicao} na fila de hoje` : "fora da fila de hoje"}</p>
      <section className="cartao">
        <h2>Por que esta posição</h2>
        <div className="numero">{brl(a.valorEmRisco)} <small>valor evitável estimado</small></div>
        <p>{pct(a.probabilidade)} de perda ({a.origemProbabilidade === "atraso" ? `${p.atraso_real} dias úteis de atraso` : "premissa do tipo"})
          × ({brl(p.valor)} do pedido + {brl(a.perdaRecompra)} de recompra estimada) − {brl(a.custo)} de custo estimado ({NOME_ACAO[a.acao]}).</p>
        <Investigar key={p.order_id} orderId={p.order_id} salva={analisesSalvas()[p.order_id] ?? null} />
      </section>
      <div className="grade">
        <section className="cartao"><h2>Pedido</h2>{campos([
          ["Marca", p.marca], ["Produto", `${p.descricao_produto} (${p.sku})`], ["Itens", p.qtd_itens],
          ["Brinde", p.brinde_no_pedido ? "sim" : "não"], ["Valor", brl(p.valor)], ["Pedido em", dataBr(p.data_pedido)],
          ...(p.tipo_excecao === "pagamento_pendente" ? [] : [
            ["Prometido pelo sistema", dataBr(p.data_prometida)], ["Prazo correto", dataBr(p.prazo_correto)],
            ["Entrega", p.data_entrega ? dataBr(p.data_entrega) : "não entregue"], ["Atraso real", `${p.atraso_real} dias úteis`],
          ] as [string, string][]),
          ["Exceção aberta em", dataBr(p.data_abertura_excecao)], ["CD e turno", `${p.cd}, ${p.turno}`],
          ["Máquina", p.maquina ?? "não se aplica"], ["Lote", p.lote_produto], ["Destino", `${p.cidade}/${p.uf}`],
        ])}</section>
        <section className="cartao"><h2>Cliente</h2>{campos([
          ["Código", c.customer_id], ["Pedidos", c.n_pedidos], ["Receita acumulada", brl(c.receita_acumulada)],
          ["Primeiro pedido", dataBr(c.data_primeiro_pedido)], ["Contatos em 12 meses", c.n_contatos_atendimento],
        ])}</section>
        <section className="cartao"><h2>Transportadora</h2>{campos([
          ["Nome", p.transportadora], ["Estado", p.uf], ["Prazo contratado", `${p.sla} dias úteis`], ["Frete médio", brl(p.frete)],
        ])}</section>
      </div>
      <details><summary>Premissas (a composição da fila depende delas)</summary><Premissas /></details>
    </>
  );
}
