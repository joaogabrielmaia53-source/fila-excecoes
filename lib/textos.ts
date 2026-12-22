import type { Tipo } from "./dados";
import type { Acao } from "./prioridade";

/*
 * Textos operacionais fixos. O modelo não escreve mensagem, próximo passo nem chamado.
 * Nenhum texto daqui promete prazo ou reembolso.
 */
const PEDEM_FOTO: Partial<Record<Tipo, string>> = {
  avaria_transporte: "do produto e da embalagem", vazamento_produto: "do produto e da embalagem",
  item_faltante: "de tudo o que você recebeu e da embalagem",
};
const ENDERECO = "o endereço completo (rua, número, complemento, bairro, cidade e CEP)";

interface Orientacao { pedido: string | null; espera: string; passo: string }

function orientar(acao: Acao, tipo: Tipo, aguardandoCliente: boolean): Orientacao {
  const foto = PEDEM_FOTO[tipo];
  if (foto) return {
    pedido: `envie por aqui uma foto ${foto}`,
    espera: "Com a foto em mãos, vamos analisar e avisar o próximo passo.",
    passo: `Pedir a foto, conferir o problema e só então seguir com a ação (${acao === "reenviar" ? "novo envio" : "conforme a recomendação"}).`,
  };
  if (acao === "cobrar_pagamento") return {
    pedido: "conclua o pagamento ou, se já pagou, envie o comprovante",
    espera: "O pedido segue depois que o pagamento for confirmado.",
    passo: "Conferir no financeiro se o pagamento entrou e, se não entrou, cobrar o cliente.",
  };
  if (acao === "oferecer_substituto") return {
    pedido: "responda se aceita um produto substituto",
    espera: "O item que você comprou está sem estoque. Se não quiser o substituto, avise e apresentamos as alternativas.",
    passo: "Escolher um substituto em estoque, apresentar ao cliente e só enviar com o aceite.",
  };
  if (tipo === "falha_personalizacao") return {
    pedido: "confirme o nome, a foto ou as iniciais exatamente como deseja",
    espera: "Com a confirmação, seguimos com a correção do item.",
    passo: "Comparar o pedido com o que foi produzido, confirmar a personalização com o cliente e encaminhar à produção.",
  };
  if (acao === "confirmar_endereco" || (acao === "reenviar" && (tipo === "devolvido_transportadora" || tipo === "endereco_divergente"))) return {
    pedido: `confirme ${ENDERECO}`,
    espera: "Com o endereço confirmado, seguimos com a entrega.",
    passo: "Confirmar o endereço com o cliente antes de qualquer novo envio e atualizar o cadastro.",
  };
  // ações que não dependem do cliente, salvo quando o time já espera uma resposta dele
  const pedido = aguardandoCliente ? `responda confirmando ${ENDERECO}` : null;
  if (acao === "reenviar") return {
    pedido, espera: "Vamos preparar um novo envio e avisar quando ele for postado.",
    passo: "Registrar o novo envio, conferir o rastreio e informar o código ao cliente.",
  };
  if (acao === "acionar_transportadora") return {
    pedido, espera: "Estamos verificando com a transportadora onde está o seu pedido e avisaremos quando houver informação.",
    passo: "Abrir chamado na transportadora pedindo a localização do pedido e registrar o protocolo.",
  };
  return {
    pedido, espera: "Nossa equipe vai analisar o seu caso e entrar em contato com as opções.",
    passo: "Levar o caso para aprovação financeira antes de falar em valores com o cliente.",
  };
}

export function mensagemCliente(acao: Acao, tipo: Tipo, aguardandoCliente: boolean): string {
  const o = orientar(acao, tipo, aguardandoCliente);
  const abertura = tipo === "pagamento_pendente" ? "Olá! O pagamento do seu pedido ainda não consta como concluído."
    : "Olá! Estamos cuidando de um problema com o seu pedido.";
  const fazer = o.pedido ? `Para seguirmos, ${o.pedido}.` : "Você não precisa fazer nada agora.";
  return PEDEM_FOTO[tipo] ? `${abertura} ${fazer} ${o.espera}` : `${abertura} ${o.espera} ${fazer}`;
}

export function proximoPasso(acao: Acao, tipo: Tipo, aguardandoCliente: boolean): string {
  const o = orientar(acao, tipo, aguardandoCliente);
  return aguardandoCliente && o.pedido
    ? `O time aguarda o cliente: cobrar que ${o.pedido}. Sem resposta, tentar outro canal, registrar a tentativa e não concluir o caso. Depois da resposta: ${o.passo}`
    : o.passo;
}

const PROBLEMA: Record<Tipo, string> = {
  atraso_entrega: "O pedido não chegou como esperado.", extravio: "O pacote consta como extraviado.",
  rastreio_parado: "O rastreio parou de ser atualizado.", devolvido_transportadora: "A transportadora devolveu o pedido.",
  avaria_transporte: "O produto foi registrado como avariado no transporte.", vazamento_produto: "O produto foi registrado com vazamento.",
  item_faltante: "Foi registrada falta de item no pedido.", falha_personalizacao: "A personalização do item saiu com falha.",
  pagamento_pendente: "O pagamento do pedido não consta como concluído.", ruptura_pos_venda: "O item vendido está sem estoque.",
  endereco_divergente: "O endereço do pedido está divergente.",
};
const PORQUE: Record<Acao, string> = {
  reenviar: "Um novo envio resolve o problema registrado.", reembolsar: "Indicado quando não há como atender o pedido.",
  acionar_transportadora: "A transportadora precisa informar onde o pedido está.",
  confirmar_endereco: "Sem o endereço confirmado, um envio pode falhar.",
  cobrar_pagamento: "O pedido depende da confirmação do pagamento.", oferecer_substituto: "Não há estoque do item original.",
};
export const diagnosticoPadrao = (tipo: Tipo) => PROBLEMA[tipo];
export const motivoPadrao = (acao: Acao, tipo: Tipo) => `${PROBLEMA[tipo]} ${PORQUE[acao]}`;

// Prazos, políticas, números e julgamentos que o modelo não pode afirmar.
const PROIBIDO = /pol[íi]tic|prazo|\bSLA\b|\d+\s*(dias?|horas?|semanas?|m[eê]s|meses)\b|\bem at[ée]\b|sist[êe]mic|probabilidade|%|evitável|\b(um|uma|dois|duas|três)\s+(dias?|semanas?)\b|a[cç][aã]o padr[aã]o|dias úteis|sem custos?|orienta[cç]|\btaxa\b/i;

/** Remove frases do modelo que citem prazo ou política, ou que falem em atraso onde ele não é o problema. */
export function limpar(texto: string, tipo: Tipo, semAtraso: boolean): string {
  const atraso = tipo === "pagamento_pendente" ? /atras|entreg/i
    : semAtraso || tipo === "avaria_transporte" || tipo === "falha_personalizacao" ? /atras/i : null;
  let cortou = false; // "Isso..." depois de um corte ficaria sem sentido
  return texto.split(/(?<=[.!?])\s+/)
    .filter((f) => {
      const fica = !PROIBIDO.test(f) && !atraso?.test(f) && !(cortou && /^(Isso|Assim|Por isso)\b/.test(f));
      cortou ||= !fica;
      return fica;
    })
    .join(" ").trim();
}
