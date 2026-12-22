import { concentracao, carregarSegmentos, filtroDe, porRegiao, prazoEmDiasCorridos } from "@/lib/achados";
import { carregarCausas, dados } from "@/lib/app";
import { inteiro, nome, pct } from "@/lib/formato";

export default function Causas() {
  const { pedidos } = dados();
  const segmentos = carregarSegmentos();
  const prazo = prazoEmDiasCorridos(pedidos);
  const atrasos = pedidos.filter((p) => p.tipo_excecao === "atraso_entrega");

  const evidencia = (id: string) => {
    if (id === "prazo") return {
      numero: `${inteiro(prazo.iguaisACorridos)} de ${inteiro(prazo.total)}`,
      texto: `datas prometidas seguem dias corridos; o prazo correto muda em ${inteiro(prazo.prazoMudou)}. ` +
        `Dos ${atrasos.length} casos de atraso, ${atrasos.filter((p) => p.atraso_real > 0).length} estão atrasados pelo prazo correto.`,
    };
    const s = segmentos.find((x) => x.id === id)!;
    const c = concentracao(pedidos, s.tipo, filtroDe(s));
    const r = porRegiao(pedidos, s);
    return {
      numero: `${c.casos} de ${c.totalTipo}`,
      texto: `casos de ${nome(s.tipo).toLowerCase()} (${pct(c.participacao)}) estão em ${s.nome}, que tem ${pct(c.pesoSegmento)} das exceções. ` +
        (r ? `No ${r.nome}, são ${pct(r.dentro.taxaDentro)} das exceções dela contra ${pct(r.dentro.taxaFora)} nas demais transportadoras; ` +
             `nos demais estados, ${pct(r.fora.taxaDentro)} contra ${pct(r.fora.taxaFora)}.`
           : `Dentro do segmento são ${pct(c.taxaDentro)} das exceções; fora dele, ${pct(c.taxaFora)}.`),
    };
  };

  return (
    <>
      <h1>Causas</h1>
      <p className="sub">Contagens calculadas sobre a base de exceções. Como não há o total de pedidos, os percentuais não são taxa de defeito.
        Dono e correção são propostas a confirmar.</p>
      {carregarCausas().map((causa) => {
        const e = evidencia(causa.id);
        return (
          <section className="cartao" key={causa.id}>
            <h2>{causa.titulo}</h2>
            <div className="numero">{e.numero}</div>
            <p>{e.texto}</p>
            <dl><dt>Dono (proposto)</dt><dd>{causa.dono}</dd><dt>Correção de processo</dt><dd>{causa.correcao}</dd></dl>
          </section>
        );
      })}
    </>
  );
}
