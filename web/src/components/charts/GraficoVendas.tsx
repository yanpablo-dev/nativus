import { useState } from "react";
import { Area, ComposedChart, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useVendas } from "../../lib/queries";
import { moeda, moedaCurta, num } from "../../lib/format";
import { cor, tick } from "../../lib/tema";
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

export function GraficoVendas({ className }: { className?: string; indice?: number }) {
  const [escala, setEscala] = useState<Escala>("mes");
  const { data, isLoading, error, refetch } = useVendas(escala);
  const info = ESCALAS.find((e) => e.valor === escala)!;
  return (
    <ChartCard className={className} titulo="Vendas" subtitulo={`Pagamentos aprovados, comparados com ${info.anterior}`}
      acoes={<Segmented id="vendas" tamanho="sm" valor={escala} onChange={setEscala} opcoes={ESCALAS} />}>
      {error ? <ErrorState erro={error} tentar={refetch} /> : (
        <>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <div className="flex items-baseline gap-3">
              <p className="text-[22px] font-semibold leading-7 tracking-[-0.01em] num">{data ? moeda(data.total) : "—"}</p>
              {data && <Tendencia atual={data.total} anterior={data.total_anterior} sufixo={`vs. ${moeda(data.total_anterior)}`} />}
            </div>
            <Legenda itens={[{ rotulo: "Período atual", cor: cor.principal }, { rotulo: "Anterior", cor: cor.anterior, tracejado: true }]} />
          </div>
          <div className="h-[260px]">
            {isLoading && !data ? <div className="skeleton h-full rounded-md" /> : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={data?.pontos} margin={{ top: 6, right: 6, bottom: 0, left: 0 }}>
                  <CartesianGrid stroke={cor.grade} vertical={false} />
                  <XAxis dataKey="rotulo" tickLine={false} axisLine={{ stroke: cor.grade }} tick={tick()} minTickGap={20} dy={4} />
                  <YAxis tickLine={false} axisLine={false} tick={tick()} tickFormatter={moedaCurta} width={62} />
                  <Tooltip cursor={{ stroke: cor.neutro, strokeWidth: 1 }}
                    content={<ChartTooltip formatar={(v) => moeda(v)}
                      titulo={(l) => { const p = data?.pontos.find((x) => x.rotulo === l); return `${l}${p ? ` · ${num(p.pedidos)} pedidos` : ""}`; }} />} />
                  <Area type="linear" dataKey="atual" name="Atual" stroke="none" fill={cor.principal} fillOpacity={0.06} isAnimationActive={false} legendType="none" tooltipType="none" />
                  <Line type="linear" dataKey="anterior" name="Anterior" stroke={cor.anterior} strokeWidth={1.25} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
                  <Line type="linear" dataKey="atual" name="Atual" stroke={cor.principal} strokeWidth={2} dot={false}
                    activeDot={{ r: 3.5, strokeWidth: 2, stroke: "#fff", fill: cor.principal }} isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </>
      )}
    </ChartCard>
  );
}
