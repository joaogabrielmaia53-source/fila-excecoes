# Fila de exceções de pedidos

Solução para o problema de Operações: decidir quais pedidos com exceção tratar primeiro, investigar cada caso e apontar causas de processo.

## Como funciona
- **Hoje:** os casos do dia, ordenados por valor evitável estimado (probabilidade de perda × (valor do pedido + perda de recompra) − custo de resolver).
- **Caso:** o agente consulta pedido, cliente, prazo e padrões, e sugere diagnóstico e ação. Uma pessoa aprova; o envio é simulado.
- **Causas:** concentrações encontradas, com dono e correção propostos.

Números, custos e mensagem ao cliente são escritos em código, não pelo modelo.

## Limites
- As premissas em `config/premissas.json` são estimativas, e a composição da fila muda com elas.
- O plano gratuito da Groq limita novas investigações. Alguns casos já têm análise salva, como o primeiro da fila.
- Os dados não fazem parte deste repositório.

## Próximos passos
Validar as premissas com histórico real, registrar o resultado de cada tratativa e integrar o envio das mensagens.

## Rodar
`npm install` e `npm run dev`. O agente precisa de `GROQ_API_KEY` em `.env.local`.