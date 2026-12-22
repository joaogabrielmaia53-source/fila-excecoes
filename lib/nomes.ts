import type { Acao } from "./prioridade";

export const NOME_ACAO: Record<Acao, string> = {
  reenviar: "reenviar", reembolsar: "reembolsar", acionar_transportadora: "acionar transportadora",
  confirmar_endereco: "confirmar endereço", cobrar_pagamento: "cobrar pagamento", oferecer_substituto: "oferecer substituto",
};
