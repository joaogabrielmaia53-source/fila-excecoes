// Limite em memória: vale por instância do servidor (na Vercel pode haver mais de uma).
export const LIMITES = { porPessoaPorMinuto: 2, totalPorDia: 20 };

export function criarLimite(agora: () => number = Date.now, limites = LIMITES) {
  const pessoas = new Map<string, number[]>();
  let dia = 0, total = 0;
  return (quem: string): { ok: true } | { ok: false; motivo: string } => {
    const t = agora();
    const hoje = Math.floor(t / 86_400_000);
    if (hoje !== dia) { dia = hoje; total = 0; pessoas.clear(); }
    const recentes = (pessoas.get(quem) ?? []).filter((x) => t - x < 60_000);
    if (total >= limites.totalPorDia) return { ok: false, motivo: "Limite diário de investigações atingido." };
    if (recentes.length >= limites.porPessoaPorMinuto) return { ok: false, motivo: "Muitas investigações em um minuto. Aguarde um pouco." };
    pessoas.set(quem, [...recentes, t]);
    total++;
    return { ok: true };
  };
}
