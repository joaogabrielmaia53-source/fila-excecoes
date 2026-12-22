"use client";
import { useState } from "react";
import type { Resultado } from "@/lib/agente";
import { brl } from "@/lib/formato";
import { NOME_ACAO } from "@/lib/nomes";

export function Investigar({ orderId, salva }: { orderId: string; salva: Resultado | null }) {
  const [r, setR] = useState<Resultado | null>(salva);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [mensagem, setMensagem] = useState(salva?.mensagem_cliente ?? "");
  const [decisao, setDecisao] = useState<"" | "aprovado" | "rejeitado">("");

  async function chamar() {
    setCarregando(true); setErro("");
    try {
      const resp = await fetch("/api/investigar", { method: "POST", body: JSON.stringify({ order_id: orderId }) });
      const corpo = await resp.json();
      if (!resp.ok) return setErro(corpo.erro);
      setR(corpo); setMensagem(corpo.mensagem_cliente); setDecisao("");
    } catch {
      setErro("Não foi possível investigar agora. Nenhuma ação foi registrada.");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <>
      <button onClick={chamar} disabled={carregando || !!r}>{carregando ? "Investigando…" : "Investigar"}</button>
      {erro && <p className="alerta" role="alert">{erro}</p>}
      {r && (
        <div className="resultado">
          <p><small>Análise gerada em {new Date(r.gerada_em).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}.</small></p>
          <h2>Fatos (calculados pelo sistema)</h2><p>{r.fatos}</p>
          <h2>Diagnóstico</h2><p>{r.diagnostico}</p>
          <h2>Ação recomendada: {NOME_ACAO[r.acao]}</h2>
          {r.acao !== r.acao_padrao && <p className="alerta">Difere da ação padrão ({NOME_ACAO[r.acao_padrao]}). O valor evitável e a posição na fila usam a padrão.</p>}
          <p>{r.motivo_acao}</p>
          <p><strong>Custo estimado da ação:</strong> {brl(r.custo)}</p>
          <p><strong>Próximo passo:</strong> {r.proximo_passo}</p>
          {r.chamado_interno && <><h2>Chamado interno: {r.chamado_interno.titulo}</h2><p>{r.chamado_interno.descricao}</p>
            <small>Grupos com concentração: {r.padroes_sistemicos.join("; ")}</small></>}
          <h2>Mensagem ao cliente</h2>
          <textarea rows={6} value={mensagem} onChange={(e) => setMensagem(e.target.value)} disabled={!!decisao} aria-label="Mensagem ao cliente" />
          {r.numeros_nao_conferidos.length > 0 && <p className="alerta">Confira antes de aprovar: estes números do texto não vieram dos dados: {r.numeros_nao_conferidos.join(", ")}.</p>}
          {!decisao && <p><button onClick={() => setDecisao("aprovado")}>Aprovar e enviar (simulado)</button>{" "}
            <button className="secundario" onClick={() => setDecisao("rejeitado")}>Rejeitar</button></p>}
          {decisao === "aprovado" && <p role="status"><strong>Aprovado. Envio simulado: nada foi enviado ao cliente nem ao time.</strong></p>}
          {decisao === "rejeitado" && <p role="status"><strong>Rejeitado. Nada foi enviado.</strong></p>}
          <small>Ação, diagnóstico e motivo sugeridos por IA ({r.modelo}); mensagem, próximo passo e chamado são textos fixos do sistema. Revise antes de aprovar.</small>
        </div>
      )}
    </>
  );
}
