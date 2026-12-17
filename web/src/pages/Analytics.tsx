import { Fragment } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAnalytics } from "../lib/queries";
import { usePeriodo } from "../lib/store";
import { dataCurta, dec, num } from "../lib/format";
import { METODO } from "../lib/status";
import { cor, tick } from "../lib/tema";
import { PageHeader } from "../components/layout/Topbar";
import { MetricCard, MetricStrip } from "../components/ui/MetricCard";
import { ChartCard, ChartTooltip, Legenda } from "../components/ui/ChartCard";
import { PeriodSelect } from "../components/ui/PeriodSelect";
import { ErrorState, LoadingSkeleton } from "../components/ui/Feedback";

const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const ESCALA = ["#EEF2EE", "#D5E8DC", "#A9D2B9", "#6FB28C", "#3A9168", "#1B7A52"];

export default function Analytics() {
  const [dias] = usePeriodo();
  const { data: a, isLoading, error, refetch } = useAnalytics(dias);
  if (error) return <div className="card"><ErrorState erro={error} tentar={refetch} /></div>;

  const max = a ? Math.max(1, ...a.heatmap.flat()) : 1;
  const horas = Array.from({ length: 15 }, (_, i) => i + 9); // 9h–23h
  const etapas = a ? [
    { nome: "Confirmação", min: a.etapas_min.confirmacao }, { nome: "Até iniciar o preparo", min: a.etapas_min.preparo },
    { nome: "Preparo e despacho", min: a.etapas_min.despacho }, { nome: "Rota até o cliente", min: a.etapas_min.rota },
  ] : [];
  const totalEtapas = etapas.reduce((s, e) => s + e.min, 0);
  const tons = ["#C9E3D4", "#8FC4A6", "#4E9D74", "#1B7A52"];
  const nivel = (v: number) => (v ? Math.min(ESCALA.length - 1, 1 + Math.floor((v / max) * (ESCALA.length - 1.01))) : 0);

  return (
    <div className="space-y-6">
      <PageHeader titulo="Analytics" descricao="Padrões de demanda, jornada do pedido e comportamento dos clientes." acoes={<PeriodSelect />} />

      <MetricStrip colunas={3}>
        <MetricCard carregando={isLoading} rotulo="Clientes ativos" valor={num(a?.clientes_ativos)} atual={a?.clientes_ativos} anterior={a?.clientes_ativos_anterior} comparacao="com ao menos 1 pedido no período" />
        <MetricCard carregando={isLoading} rotulo="Frequência média" valor={<>{dec(a?.frequencia_media, 2)}<span className="text-[15px] font-normal text-faint"> pedidos</span></>} comparacao="por cliente ativo" />
        <MetricCard carregando={isLoading} rotulo="Jornada média" valor={<>{dec(totalEtapas)}<span className="text-[15px] font-normal text-faint"> min</span></>} comparacao="soma das etapas dos pedidos entregues" />
      </MetricStrip>

      <ChartCard titulo="Demanda por dia e hora" subtitulo="Pedidos por dia da semana e hora do dia, das 9h às 23h"
        acoes={<div className="flex items-center gap-1.5 text-[11.5px] text-muted">menos {ESCALA.map((c) => <span key={c} className="size-3 rounded-[2px]" style={{ background: c }} />)} mais</div>}>
        {isLoading || !a ? <LoadingSkeleton linhas={7} altura="h-6" /> : (
          <div className="overflow-x-auto">
            <div className="grid min-w-[640px] gap-[3px]" style={{ gridTemplateColumns: `40px repeat(${horas.length}, minmax(0,1fr))` }}>
              <span />
              {horas.map((h) => <span key={h} className="pb-1 text-center text-[11px] text-faint num">{h}h</span>)}
              {DIAS_SEMANA.map((d, di) => (
                <Fragment key={d}>
                  <span className="self-center text-[12px] text-muted">{d}</span>
                  {horas.map((h) => {
                    const v = a.heatmap[di][h];
                    return <span key={h} title={`${d} ${h}h: ${v} pedidos`} className="h-7 rounded-[2px]" style={{ background: ESCALA[nivel(v)] }} />;
                  })}
                </Fragment>
              ))}
            </div>
          </div>
        )}
      </ChartCard>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <ChartCard titulo="Jornada do pedido" subtitulo="Minutos médios em cada etapa, pedidos entregues" corpo="p-0">
          {!a ? <div className="p-5"><LoadingSkeleton linhas={4} /></div> : (
            <>
              <div className="px-5 pt-5">
                <div className="flex h-2.5 gap-[2px] overflow-hidden rounded-[2px]">
                  {etapas.map((e, i) => <span key={e.nome} style={{ width: `${totalEtapas ? (e.min / totalEtapas) * 100 : 25}%`, background: tons[i] }} title={`${e.nome}: ${dec(e.min)} min`} />)}
                </div>
              </div>
              <table className="mt-4 w-full text-[13px]">
                <tbody className="divide-y divide-line border-t border-line">
                  {etapas.map((e, i) => (
                    <tr key={e.nome}>
                      <td className="py-2.5 pl-5"><span className="inline-flex items-center gap-2"><span className="size-2 rounded-[2px]" style={{ background: tons[i] }} />{e.nome}</span></td>
                      <td className="py-2.5 text-right text-muted num">{totalEtapas ? `${dec((e.min / totalEtapas) * 100)}%` : "—"}</td>
                      <td className="w-24 py-2.5 pr-5 text-right font-medium num">{dec(e.min)} min</td>
                    </tr>
                  ))}
                  <tr className="bg-sidebar"><td className="py-2.5 pl-5 font-medium">Total</td><td /><td className="py-2.5 pr-5 text-right font-semibold num">{dec(totalEtapas)} min</td></tr>
                </tbody>
              </table>
            </>
          )}
        </ChartCard>

        <ChartCard titulo="Clientes novos e recorrentes" subtitulo="Clientes distintos por semana"
          acoes={<Legenda itens={[{ rotulo: "Recorrentes", cor: cor.principal }, { rotulo: "Novos", cor: cor.menta }]} />}>
          <div className="h-[228px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={a?.clientes_semana} margin={{ top: 4, right: 4, bottom: 0, left: -18 }} barCategoryGap="30%">
                <CartesianGrid stroke={cor.grade} vertical={false} />
                <XAxis dataKey="inicio" tickFormatter={dataCurta} tickLine={false} axisLine={{ stroke: cor.grade }} tick={tick()} dy={4} />
                <YAxis tickLine={false} axisLine={false} tick={tick()} allowDecimals={false} />
                <Tooltip cursor={{ fill: "rgba(20,28,24,0.04)" }} content={<ChartTooltip formatar={num} titulo={(l) => `Semana de ${dataCurta(String(l))}`} />} />
                <Bar dataKey="recorrentes" name="Recorrentes" stackId="c" fill={cor.principal} isAnimationActive={false} />
                <Bar dataKey="novos" name="Novos" stackId="c" fill={cor.menta} radius={[2, 2, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <ChartCard titulo="Conversão de pagamentos" subtitulo="Resultado das transações criadas no período, por método" corpo="p-0">
        <table className="w-full text-[13px]">
          <thead><tr className="border-b border-line bg-sidebar text-left text-[12px] text-muted">
            <th className="py-2 pl-5 font-medium">Método</th><th className="w-[34%] py-2 font-medium">Distribuição</th>
            <th className="py-2 text-right font-medium">Transações</th><th className="py-2 text-right font-medium">Recusadas</th>
            <th className="py-2 text-right font-medium">Estornadas</th><th className="py-2 pr-5 text-right font-medium">Aprovação</th>
          </tr></thead>
          <tbody className="divide-y divide-line">
            {a?.conversao.map((c) => {
              const p = (x: number) => (c.total ? (x / c.total) * 100 : 0);
              return (
                <tr key={c.metodo}>
                  <td className="py-3 pl-5 font-medium">{METODO[c.metodo]}</td>
                  <td className="py-3 pr-6">
                    <div className="flex h-1.5 overflow-hidden rounded-full bg-subtle">
                      <span className="bg-green" style={{ width: `${p(c.aprovados)}%` }} />
                      <span className="bg-danger-dot" style={{ width: `${p(c.recusados)}%` }} />
                      <span className="bg-neutral-dot" style={{ width: `${p(c.estornados)}%` }} />
                    </div>
                  </td>
                  <td className="py-3 text-right num">{num(c.total)}</td>
                  <td className="py-3 text-right text-muted num">{num(c.recusados)}</td>
                  <td className="py-3 text-right text-muted num">{num(c.estornados)}</td>
                  <td className="py-3 pr-5 text-right font-semibold num">{dec(p(c.aprovados))}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </ChartCard>
    </div>
  );
}
