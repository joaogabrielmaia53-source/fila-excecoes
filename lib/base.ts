import { carregar, type Pedido, type Transportadora } from "./dados";
import { deduplicar } from "./dedup";
import { diasUteisAtraso, prazoCorreto } from "./prazo";

export interface PedidoCalculado extends Pedido {
  sla: number;
  frete: number;
  prazo_correto: string;
  atraso_sistema: number; // dias úteis, contra data_prometida
  atraso_real: number; // dias úteis, contra o prazo correto
}

export function calcular(pedidos: Pedido[], transportadoras: Transportadora[]): PedidoCalculado[] {
  const rotas = new Map(transportadoras.map((t) => [`${t.transportadora}|${t.uf_atendida}`, t]));
  return pedidos.map((p) => {
    const rota = rotas.get(`${p.transportadora}|${p.uf}`);
    if (!rota) throw new Error(`Sem SLA para ${p.transportadora} em ${p.uf}`);
    const prazo = prazoCorreto(p.data_pedido, rota.sla_contratado_dias_uteis);
    return {
      ...p,
      sla: rota.sla_contratado_dias_uteis,
      frete: rota.custo_medio_frete,
      prazo_correto: prazo,
      atraso_sistema: diasUteisAtraso(p.data_prometida, p.data_entrega),
      atraso_real: diasUteisAtraso(prazo, p.data_entrega),
    };
  });
}

export function carregarBase(dir?: string) {
  const bruto = carregar(dir);
  const d = deduplicar(bruto.pedidos);
  const clientes = new Map(bruto.clientes.map((c) => [c.customer_id, c]));
  for (const p of d.pedidos)
    if (!clientes.has(p.customer_id)) throw new Error(`Cliente ausente: ${p.customer_id}`);
  return {
    pedidos: calcular(d.pedidos, bruto.transportadoras),
    clientes,
    dedup: { linhasLidas: bruto.pedidos.length, idsRepetidos: d.idsRepetidos, linhasRemovidas: d.linhasRemovidas },
  };
}
