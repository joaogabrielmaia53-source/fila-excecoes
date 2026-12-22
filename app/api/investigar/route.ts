import { ErroAgente, investigar, type Resultado } from "@/lib/agente";
import { analisesSalvas, salvarAnalise } from "@/lib/analises";
import { dados } from "@/lib/app";
import { criarLimite } from "@/lib/limite";

export const maxDuration = 60;

const limite = criarLimite();
const cache = new Map<string, Resultado>(); // repetir o mesmo caso não gasta cota
const aviso = (erro: string, status: number) => Response.json({ erro }, { status });

export async function POST(req: Request) {
  const { order_id } = await req.json().catch(() => ({}));
  const d = dados();
  const caso = d.todos.find((x) => x.pedido.order_id === order_id);
  if (!caso) return aviso("Pedido não encontrado.", 404);
  const pronto = cache.get(caso.pedido.order_id) ?? analisesSalvas()[caso.pedido.order_id];
  if (pronto) return Response.json(pronto);
  const ok = limite(req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local");
  if (!ok.ok) return aviso(ok.motivo, 429);
  try {
    const r = await investigar(caso, d);
    cache.set(caso.pedido.order_id, r);
    salvarAnalise(caso.pedido.order_id, r);
    return Response.json(r);
  } catch (e) {
    if (e instanceof ErroAgente) return aviso(e.message, e.tipo === "limite" ? 429 : 502);
    console.error("Falha na investigação", e instanceof Error ? e.message : e);
    return aviso("Falha inesperada ao investigar. Nenhuma ação foi registrada.", 500);
  }
}
