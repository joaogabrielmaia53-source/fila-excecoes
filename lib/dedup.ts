import { AVANCO_STATUS, type Pedido } from "./dados";

export const REGRA_DEDUP =
  "Fica a linha com o status mais avançado (aberta < em análise < aguardando cliente/transportadora). " +
  "Não há data de atualização e a ordem do arquivo não indica qual é a mais recente.";

/** Recusa duplicatas que difiram em algo além do status, ou que empatem em avanço. */
export function deduplicar(linhas: Pedido[]) {
  const porId = new Map<string, Pedido>();
  const repetidos = new Set<string>();
  const semStatus = ({ status, ...resto }: Pedido) => JSON.stringify(resto);
  for (const p of linhas) {
    const atual = porId.get(p.order_id);
    if (!atual) { porId.set(p.order_id, p); continue; }
    repetidos.add(p.order_id);
    if (semStatus(atual) !== semStatus(p))
      throw new Error(`${p.order_id}: duplicata difere em outros campos além do status`);
    const d = AVANCO_STATUS[p.status] - AVANCO_STATUS[atual.status];
    if (d === 0 && p.status !== atual.status)
      throw new Error(`${p.order_id}: a regra não desempata ${atual.status} e ${p.status}`);
    if (d > 0) porId.set(p.order_id, p);
  }
  return {
    pedidos: [...porId.values()],
    idsRepetidos: repetidos.size,
    linhasRemovidas: linhas.length - porId.size,
  };
}
