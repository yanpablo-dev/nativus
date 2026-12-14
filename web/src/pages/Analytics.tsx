import { Fragment } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Repeat, UserCheck } from "lucide-react";
import { useAnalytics } from "../lib/queries";
import { usePeriodo } from "../lib/store";
import { dataCurta, dec, num } from "../lib/format";
import { METODO } from "../lib/status";
import { cor } from "../lib/tema";
import { PageHeader } from "../components/layout/Topbar";
import { MetricCard } from "../components/ui/MetricCard";
import { ChartCard, ChartTooltip, Legenda } from "../components/ui/ChartCard";
import { PeriodSelect } from "../components/ui/PeriodSelect";
import { ErrorState, LoadingSkeleton } from "../components/ui/Feedback";

const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export default function Analytics() {
  const [dias] = usePeriodo();
  const { data: a, isLoading, error, refetch } = useAnalytics(dias);
  if (error) return <div className="card"><ErrorState erro={error} tentar={refetch} /></div>;

  const max = a ? Math.max(1, ...a.heatmap.flat()) : 1;
  const horas = Array.from({ length: 15 }, (_, i) => i + 9); // 9h–23h
  const etapas = a ? [
    { nome: "Confirmação", min: a.etapas_min.confirmacao }, { nome: "Até preparar", min: a.etapas_min.preparo },
    { nome: "Preparo e despacho", min: a.etapas_min.despacho }, { nome: "Rota", min: a.etapas_min.rota },
  ] : [];
  const totalEtapas = etapas.reduce((s, e) => s + e.min, 0);
  const tons = [cor.menta, cor.info, cor.violeta, cor.principal];

  return (
    <div>
      <PageHeader titulo="Analytics" descricao="Padrões de demanda, jornada do pedido e comportamento dos clientes." acoes={<PeriodSelect />} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard indice={0} carregando={isLoading} rotulo="Clientes ativos" icone={<UserCheck />} valor={num(a?.clientes_ativos)} atual={a?.clientes_ativos} anterior={a?.clientes_ativos_anterior} comparacao="fizeram ao menos 1 pedido no período" />
        <MetricCard indice={1} carregando={isLoading} rotulo="Frequência média" icone={<Repeat />} valor={`${dec(a?.frequencia_media, 2)} pedidos`} comparacao="por cliente ativo" />
        <MetricCard indice={2} carregando={isLoading} rotulo="Jornada média" icone={<Repeat />} valor={`${dec(totalEtapas)} min`} comparacao="soma das etapas dos pedidos entregues" />
      </div>

      <ChartCard className="mt-6" titulo="Mapa de calor da demanda" subtitulo="Pedidos por dia da semana e hora (9h–23h)">
        {isLoading || !a ? <LoadingSkeleton linhas={7} altura="h-6" /> : (
          <div className="overflow-x-auto">
            <div className="grid min-w-[640px] gap-1" style={{ gridTemplateColumns: `44px repeat(${horas.length}, minmax(0,1fr))` }}>
              <span />
              {horas.map((h) => <span key={h} className="text-center text-[10.5px] text-faint num">{h}h</span>)}
              {DIAS_SEMANA.map((d, di) => (
                <Fragment key={d}>
                  <span className="self-center text-[11.5px] font-semibold text-muted">{d}</span>
                  {horas.map((h) => {
                    const v = a.heatmap[di][h];
                    const t = v / max;
                    return (
                      <span key={h} title={`${d} ${h}h: ${v} pedidos`} className="h-8 rounded-[5px] transition-transform hover:scale-110"
                        style={{ background: t ? `color-mix(in srgb, var(--nv-green) ${Math.round(12 + t * 88)}%, var(--nv-mint-soft))` : "var(--nv-subtle)" }} />
                    );
                  })}
                </Fragment>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-end gap-2 text-[11px] text-muted">
              menos <span className="h-2.5 w-24 rounded-full bg-[linear-gradient(90deg,var(--nv-mint-soft),var(--nv-green))]" /> mais
            </div>
          </div>
        )}
      </ChartCard>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <ChartCard titulo="Jornada do pedido" subtitulo="Minutos médios em cada etapa (pedidos entregues)">
          {!a ? <LoadingSkeleton linhas={4} /> : (
            <>
              <div className="flex h-4 overflow-hidden rounded-full">
                {etapas.map((e, i) => <span key={e.nome} style={{ width: `${totalEtapas ? (e.min / totalEtapas) * 100 : 25}%`, background: tons[i] }} title={`${e.nome}: ${dec(e.min)} min`} />)}
              </div>
              <ul className="mt-5 grid grid-cols-2 gap-3">
                {etapas.map((e, i) => (
                  <li key={e.nome} className="rounded-lg border border-line p-3">
                    <p className="flex items-center gap-1.5 text-[12px] text-muted"><span className="size-2 rounded-full" style={{ background: tons[i] }} />{e.nome}</p>
                    <p className="text-[18px] font-extrabold num">{dec(e.min)} min</p>
                  </li>
                ))}
              </ul>
            </>
          )}
        </ChartCard>

        <ChartCard titulo="Novos x recorrentes" subtitulo="Clientes distintos por semana"
          acoes={<Legenda itens={[{ rotulo: "Novos", cor: cor.menta }, { rotulo: "Recorrentes", cor: cor.principal }]} />}>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={a?.clientes_semana} margin={{ top: 4, right: 4, bottom: 0, left: -18 }}>
                <CartesianGrid stroke={cor.grade} vertical={false} />
                <XAxis dataKey="inicio" tickFormatter={dataCurta} tickLine={false} axisLine={false} tick={{ fill: cor.texto, fontSize: 11 }} dy={6} />
                <YAxis tickLine={false} axisLine={false} tick={{ fill: cor.texto, fontSize: 11 }} allowDecimals={false} />
                <Tooltip cursor={{ fill: "var(--nv-mint-soft)" }} content={<ChartTooltip formatar={num} titulo={(l) => `Semana de ${dataCurta(String(l))}`} />} />
                <Bar dataKey="recorrentes" name="Recorrentes" stackId="c" fill={cor.principal} animationDuration={800} />
                <Bar dataKey="novos" name="Novos" stackId="c" fill={cor.menta} radius={[4, 4, 0, 0]} animationDuration={800} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <ChartCard className="mt-6" titulo="Conversão de pagamentos" subtitulo="Resultado das transações criadas no período, por método">
        <div className="grid gap-4 md:grid-cols-3">
          {a?.conversao.map((c) => {
            const ap = c.total ? (c.aprovados / c.total) * 100 : 0;
            return (
              <div key={c.metodo} className="rounded-lg border border-line p-4">
                <div className="flex items-baseline justify-between"><p className="font-bold">{METODO[c.metodo]}</p><p className="text-[22px] font-extrabold text-green-dark num">{dec(ap)}%</p></div>
                <p className="text-[12px] text-muted">aprovados de {num(c.total)} transações</p>
                <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-subtle">
                  <span className="bg-green" style={{ width: `${ap}%` }} />
                  <span className="bg-danger-dot" style={{ width: `${c.total ? (c.recusados / c.total) * 100 : 0}%` }} />
                  <span className="bg-neutral-dot" style={{ width: `${c.total ? (c.estornados / c.total) * 100 : 0}%` }} />
                </div>
                <p className="mt-2 text-[11.5px] text-muted num">{num(c.recusados)} recusados · {num(c.estornados)} estornados</p>
              </div>
            );
          })}
        </div>
      </ChartCard>
    </div>
  );
}
