import { useState } from "react";
import { Area, AreaChart, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useVendas } from "../../lib/queries";
import { moeda, moedaCurta, num } from "../../lib/format";
import { cor } from "../../lib/tema";
import type { Escala } from "../../lib/types";
import { ChartCard, ChartTooltip, Legenda } from "../ui/ChartCard";
import { Segmented } from "../ui/Controls";
import { ErrorState } from "../ui/Feedback";
import { Tendencia } from "../ui/MetricCard";

const ESCALAS: { valor: Escala; rotulo: string; anterior: string }[] = [
  { valor: "dia", rotulo: "Dia", anterior: "ontem" },
  { valor: "semana", rotulo: "Semana", anterior: "7 dias anteriores" },
  { valor: "mes", rotulo: "Mês", anterior: "30 dias anteriores" },
  { valor: "ano", rotulo: "Ano", anterior: "12 meses anteriores" },
];

export function GraficoVendas({ className, indice }: { className?: string; indice?: number }) {
  const [escala, setEscala] = useState<Escala>("mes");
  const { data, isLoading, error, refetch } = useVendas(escala);
  const info = ESCALAS.find((e) => e.valor === escala)!;
  return (
    <ChartCard className={className} indice={indice}
      titulo="Vendas"
      subtitulo={<>Pagamentos aprovados · comparando com {info.anterior}</>}
      acoes={<Segmented id="vendas" tamanho="sm" valor={escala} onChange={setEscala} opcoes={ESCALAS} />}>
      {error ? <ErrorState erro={error} tentar={refetch} /> : (
        <>
          <div className="mb-4 flex flex-wrap items-end gap-x-6 gap-y-2">
            <div>
              <p className="text-[12px] text-muted">Total no período</p>
              <p className="text-[24px] font-extrabold tracking-tight num">{data ? moeda(data.total) : "—"}</p>
            </div>
            {data && <div className="pb-1.5"><Tendencia atual={data.total} anterior={data.total_anterior} /></div>}
            <div className="ml-auto pb-1.5">
              <Legenda itens={[{ rotulo: "Atual", cor: cor.principal }, { rotulo: "Período anterior", cor: cor.anterior, tracejado: true }]} />
            </div>
          </div>
          <div className="h-[280px]">
            {isLoading && !data ? <div className="skeleton h-full rounded-lg" /> : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data?.pontos} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="gv" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={cor.principal} stopOpacity={0.32} />
                      <stop offset="65%" stopColor={cor.menta} stopOpacity={0.12} />
                      <stop offset="100%" stopColor={cor.menta} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={cor.grade} vertical={false} />
                  <XAxis dataKey="rotulo" tickLine={false} axisLine={false} tick={{ fill: cor.texto, fontSize: 11 }} minTickGap={18} dy={6} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fill: cor.texto, fontSize: 11 }} tickFormatter={moedaCurta} width={64} />
                  <Tooltip cursor={{ stroke: cor.principal, strokeDasharray: "4 4" }}
                    content={<ChartTooltip formatar={(v) => moeda(v)}
                      titulo={(l) => { const p = data?.pontos.find((x) => x.rotulo === l); return `${l}${p ? ` · ${num(p.pedidos)} pedidos` : ""}`; }} />} />
                  <Line type="monotone" dataKey="anterior" name="Anterior" stroke={cor.anterior} strokeWidth={1.6} strokeDasharray="5 5" dot={false} animationDuration={900} />
                  <Area type="monotone" dataKey="atual" name="Atual" stroke={cor.principal} strokeWidth={2.6} fill="url(#gv)"
                    activeDot={{ r: 5, strokeWidth: 3, stroke: "var(--nv-card)", fill: cor.principal }} animationDuration={1000} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </>
      )}
    </ChartCard>
  );
}
