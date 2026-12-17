import { useEffect, useMemo, useState } from "react";
import type { Entregas, Pedido } from "../../lib/types";
import { minutosDesde } from "../../lib/format";
import { useAcoesPedido } from "../pedidos/AcoesPedido";

type Foco = { tipo: "rota"; p: Pedido } | { tipo: "rest"; nome: string; bairro: string } | null;

/**
 * Mapa esquemático da operação. Não há geolocalização integrada: cada bairro tem uma posição fixa e o
 * entregador é desenhado entre o restaurante e o bairro do cliente conforme o tempo desde a saída.
 */
export function MapaEntregas({ dados }: { dados: Entregas }) {
  const { abrirPedido } = useAcoesPedido();
  const [foco, setFoco] = useState<Foco>(null);
  const [, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setTick((x) => x + 1), 15_000); return () => clearInterval(t); }, []);

  const pos = useMemo(() => Object.fromEntries(dados.mapa.bairros.map((b) => [b.nome, b])), [dados.mapa.bairros]);
  const emRota = dados.ativos.filter((p) => p.status === "em_rota");
  const naCozinha = dados.ativos.filter((p) => p.status !== "em_rota");
  const destinos = new Map<string, number>();
  dados.ativos.forEach((p) => destinos.set(p.bairro, (destinos.get(p.bairro) ?? 0) + 1));
  const W = 100, H = 62;
  const xy = (n: string | null | undefined) => {
    const b = n ? pos[n] : undefined;
    return b ? { x: b.x, y: (b.y / 100) * H } : { x: 50, y: H / 2 };
  };

  return (
    <div>
      <div className="relative overflow-hidden rounded-md border border-line bg-sidebar">
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-[300px] w-full sm:h-[340px]" role="img" aria-label="Mapa esquemático das entregas">
          {/* malha viária simbólica ligando bairros vizinhos */}
          {dados.mapa.bairros.flatMap((a, i) => dados.mapa.bairros.slice(i + 1).map((b) => {
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            if (d > 32) return null;
            return <line key={`${a.nome}-${b.nome}`} x1={a.x} y1={(a.y / 100) * H} x2={b.x} y2={(b.y / 100) * H} stroke="var(--nv-border)" strokeWidth="0.45" strokeLinecap="round" />;
          }))}
          {/* bairros */}
          {dados.mapa.bairros.map((b) => {
            const n = destinos.get(b.nome) ?? 0;
            const temRestaurante = dados.mapa.restaurantes.some((r) => r.bairro === b.nome);
            return (
              <g key={b.nome} transform={`translate(${b.x} ${(b.y / 100) * H})`}>
                {n > 0 && <circle r={2.2 + n * 0.5} fill="var(--nv-green)" opacity="0.1" />}
                <circle r="0.8" fill="var(--nv-faint)" />
                <text y={temRestaurante ? 4.8 : 3.4} textAnchor="middle" fontSize="1.9" fill="var(--nv-muted)">{b.nome}</text>
              </g>
            );
          })}
          {/* rotas em andamento */}
          {emRota.map((p) => {
            const a = xy(p.restaurante_bairro), b = xy(p.bairro);
            const prog = p.saiu_em ? Math.min(0.94, minutosDesde(p.saiu_em) / 22) : 0.1;
            const x = a.x + (b.x - a.x) * prog, y = a.y + (b.y - a.y) * prog;
            const on = foco?.tipo === "rota" && foco.p.id === p.id;
            return (
              <g key={p.id} className="cursor-pointer" onMouseEnter={() => setFoco({ tipo: "rota", p })} onMouseLeave={() => setFoco(null)} onClick={() => abrirPedido(p.id)}>
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--nv-green)" strokeWidth={on ? 0.7 : 0.45} strokeDasharray="1.2 0.9" strokeLinecap="round" opacity={on ? 1 : 0.6} />
                <circle cx={b.x} cy={b.y} r="1.1" fill="var(--nv-card)" stroke="var(--nv-green)" strokeWidth="0.45" />
                <circle cx={x} cy={y} r="1.8" fill="var(--nv-green)" stroke="var(--nv-card)" strokeWidth="0.5" />
                <text x={x} y={y + 0.65} textAnchor="middle" fontSize="1.7" fontWeight="600" fill="#fff">{(p.entregador ?? "?")[0]}</text>
              </g>
            );
          })}
          {/* restaurantes */}
          {dados.mapa.restaurantes.map((r) => {
            const c = xy(r.bairro);
            const fila = naCozinha.filter((p) => p.restaurante === r.nome).length;
            return (
              <g key={r.id} transform={`translate(${c.x} ${c.y})`} className="cursor-default"
                onMouseEnter={() => setFoco({ tipo: "rest", nome: r.nome, bairro: r.bairro })} onMouseLeave={() => setFoco(null)}>
                <rect x="-2" y="-2" width="4" height="4" rx="0.6" fill="var(--nv-card)" stroke="var(--nv-text)" strokeWidth="0.4" />
                {fila > 0 && (
                  <g transform="translate(2.2 -2.2)">
                    <circle r="1.5" fill="var(--nv-warning-dot)" />
                    <text y="0.55" textAnchor="middle" fontSize="1.6" fontWeight="600" fill="white">{fila}</text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        {foco && (
          <div className="pointer-events-none absolute left-3 top-3 max-w-[260px] rounded-md border border-line bg-card px-3 py-2 text-[12.5px] shadow-md">
            {foco.tipo === "rota" ? (
              <>
                <p className="font-medium">Pedido #{foco.p.id} · {foco.p.entregador}</p>
                <p className="text-muted">{foco.p.restaurante} → {foco.p.cliente} ({foco.p.bairro})</p>
                <p className="mt-0.5 text-green-dark">Em rota há {foco.p.saiu_em ? minutosDesde(foco.p.saiu_em) : 0} min · clique para abrir</p>
              </>
            ) : (
              <>
                <p className="font-medium">{foco.nome}</p>
                <p className="text-muted">{foco.bairro} · {naCozinha.filter((p) => p.restaurante === foco.nome).length} pedido(s) na cozinha</p>
              </>
            )}
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-muted">
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-green" />Entregador em rota</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-[2px] border border-ink bg-card" />Restaurante</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-warning-dot" />Pedidos na cozinha</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-green/15 ring-1 ring-green/30" />Destino com pedido ativo</span>
        <span className="ml-auto text-faint">Mapa esquemático: posições fixas por bairro, sem GPS integrado.</span>
      </div>
    </div>
  );
}
