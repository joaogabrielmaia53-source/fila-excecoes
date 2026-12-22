# Fila de exceções de pedidos

## Rodar

`npm install`, `npm run dev`. O agente precisa de `GROQ_API_KEY` no servidor (`.env.local`, fora do git). `GROQ_MODEL` troca o modelo.

## Limites

- A composição da fila depende das premissas em `config/premissas.json`. Elas são estimativas e precisam ser validadas com histórico.
- Os valores em R$ de prioridade e proteção são estimados.
- A ação, o diagnóstico e o motivo vêm de um modelo (padrão `openai/gpt-oss-20b`) e podem errar. Frases que citem prazo ou política são removidas. Fatos, custos, chamado, próximo passo e mensagem ao cliente são escritos em código. Uma pessoa revisa antes de aprovar, e o envio é simulado.
- O limite de investigações é em memória, por instância do servidor.
- O plano da Groq usado limita chamadas por dia; cada investigação usa cerca de cinco.
