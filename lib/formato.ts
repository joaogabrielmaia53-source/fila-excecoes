export const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const pct = (v: number) => `${(100 * v).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
export const dataBr = (d: string) => d.split("-").reverse().join("/");
export const inteiro = (v: number) => v.toLocaleString("pt-BR");

const NOMES: Record<string, string> = {
  atraso_entrega: "Atraso na entrega", extravio: "Extravio", rastreio_parado: "Rastreio parado",
  devolvido_transportadora: "Devolvido pela transportadora", avaria_transporte: "Avaria no transporte",
  vazamento_produto: "Vazamento", item_faltante: "Item faltante", falha_personalizacao: "Falha de personalização",
  pagamento_pendente: "Pagamento pendente", ruptura_pos_venda: "Ruptura pós-venda",
  endereco_divergente: "Endereço divergente", aberta: "Aberta", em_analise: "Em análise",
  aguardando_cliente: "Aguardando cliente", aguardando_transportadora: "Aguardando transportadora",
};
export const nome = (chave: string) => NOMES[chave] ?? chave;
