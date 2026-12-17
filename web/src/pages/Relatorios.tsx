import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download } from "lucide-react";
import { useGraficos, useRestaurantes, useResumo } from "../lib/queries";
import { usePeriodo } from "../lib/store";
import { dataCurta, dec, moeda, moedaCurta, num } from "../lib/format";
import { cor, tick } from "../lib/tema";
import { PageHeader } from "../components/layout/Topbar";
import { MetricCard, MetricStrip } from "../components/ui/MetricCard";
import { BarraProporcao, ChartCard, ChartTooltip, Legenda } from "../components/ui/ChartCard";
import { PeriodSelect } from "../components/ui/PeriodSelect";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/Feedback";

export default function Relatorios() {
  const [dias] = usePeriodo();
  const { data: r, isLoading } = useResumo(dias);
  const { data: g } = useGraficos(dias);
  const { data: rest } = useRestaurantes(dias);
  const k = r?.kpis;
  const taxaCanc = k && k.pedidos.valor ? (k.cancelados.valor / k.pedidos.valor) * 100 : 0;
  const taxaAnt = k && k.pedidos.anterior ? (k.cancelados.anterior / k.pedidos.anterior) * 100 : 0;
  const baixar = (tipo: string) => { window.location.href = `/api/relatorios/${tipo}.csv?dias=${dias}`; };
  const ranking = [...(rest?.itens ?? [])].sort((a, b) => b.receita - a.receita);
  const totalRec = ranking.reduce((a, x) => a + x.receita, 0);
  const maxProd = Math.max(1, ...(g?.top_produtos ?? []).map((p) => p.qtd));

  return (
    <div className="space-y-6">
      <PageHeader titulo="Relatórios" descricao={`Resultado consolidado dos últimos ${dias} dias, comparado com o período anterior.`}
        acoes={<><PeriodSelect />
          <Button variante="outline" icone={<Download />} onClick={() => baixar("pedidos")}>Pedidos (CSV)</Button>
          <Button variante="outline" icone={<Download />} onClick={() => baixar("pagamentos")}>Pagamentos (CSV)</Button></>} />

      <MetricStrip colunas={5}>
        <MetricCard carregando={isLoading} rotulo="Receita" valor={moeda(k?.receita.valor)} atual={k?.receita.valor} anterior={k?.receita.anterior} comparacao={k && `anterior: ${moeda(k.receita.anterior)}`} />
        <MetricCard carregando={isLoading} rotulo="Pedidos" valor={num(k?.pedidos.valor)} atual={k?.pedidos.valor} anterior={k?.pedidos.anterior} comparacao={k && `anterior: ${num(k.pedidos.anterior)}`} />
        <MetricCard carregando={isLoading} rotulo="Ticket médio" valor={moeda(k?.ticket.valor)} atual={k?.ticket.valor} anterior={k?.ticket.anterior} comparacao={k && `anterior: ${moeda(k.ticket.anterior)}`} />
        <MetricCard carregando={!g} rotulo="Tempo médio de entrega" valor={g?.tempo_medio_min ? `${dec(g.tempo_medio_min)} min` : "—"} comparacao="do pedido à entrega" />
        <MetricCard carregando={isLoading} rotulo="Taxa de cancelamento" valor={`${dec(taxaCanc)}%`} atual={taxaCanc} anterior={taxaAnt} inverso comparacao={`anterior: ${dec(taxaAnt)}%`} />
      </MetricStrip>

      <ChartCard titulo="Receita e pedidos por dia" subtitulo="Linha: receita aprovada (eixo esquerdo) · barras: quantidade de pedidos (eixo direito)"
        acoes={<Legenda itens={[{ rotulo: "Receita", cor: cor.principal }, { rotulo: "Pedidos", cor: cor.neutro }]} />}>
        <div className="h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={g?.diaria} margin={{ top: 6, right: 0, bottom: 0, left: 0 }}>
              <CartesianGrid stroke={cor.grade} vertical={false} />
              <XAxis dataKey="dia" tickFormatter={dataCurta} tickLine={false} axisLine={{ stroke: cor.grade }} tick={tick()} minTickGap={20} dy={4} />
              <YAxis yAxisId="r" tickFormatter={moedaCurta} tickLine={false} axisLine={false} tick={tick()} width={62} />
              <YAxis yAxisId="p" orientation="right" tickLine={false} axisLine={false} tick={tick()} width={32} allowDecimals={false} />
              <Tooltip cursor={{ fill: "rgba(20,28,24,0.04)" }} content={<ChartTooltip titulo={(l) => dataCurta(String(l))} formatar={(v, c) => (c === "receita" ? moeda(v) : num(v))} />} />
              <Bar yAxisId="p" dataKey="pedidos" name="Pedidos" fill={cor.neutro} fillOpacity={0.55} barSize={dias > 40 ? 4 : 10} isAnimationActive={false} />
              <Line yAxisId="r" type="linear" dataKey="receita" name="Receita" stroke={cor.principal} strokeWidth={2} dot={false} isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <ChartCard titulo="Ranking de restaurantes" subtitulo="Receita de pedidos entregues" corpo="p-0">
          {!ranking.length ? <EmptyState titulo="Sem restaurantes" /> : (
            <table className="w-full text-[13px]">
              <thead><tr className="border-b border-line bg-sidebar text-left text-[12px] text-muted">
                <th className="w-10 py-2 pl-5 font-medium">#</th><th className="py-2 font-medium">Restaurante</th>
                <th className="py-2 text-right font-medium">Pedidos</th><th className="py-2 pr-5 text-right font-medium">Receita</th>
              </tr></thead>
              <tbody className="divide-y divide-line">
                {ranking.map((x, i) => (
                  <tr key={x.id}>
                    <td className="py-2.5 pl-5 text-faint num">{i + 1}</td>
                    <td className="py-2.5 pr-4">
                      <p className="font-medium">{x.nome}</p>
                      <BarraProporcao valor={x.receita} maximo={Math.max(1, ranking[0].receita)} className="mt-1.5 max-w-[220px]" />
                    </td>
                    <td className="py-2.5 text-right num">{num(x.pedidos)}<p className="text-[12px] text-faint">{num(x.cancelados)} canc.</p></td>
                    <td className="py-2.5 pr-5 text-right num"><span className="font-medium">{moeda(x.receita)}</span><p className="text-[12px] text-faint">{totalRec ? `${dec((x.receita / totalRec) * 100)}%` : "—"}</p></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </ChartCard>
        <ChartCard titulo="Produtos mais vendidos" subtitulo="Unidades no período, sem cancelados" corpo="p-0">
          {!g?.top_produtos.length ? <EmptyState titulo="Sem vendas no período" /> : (
            <table className="w-full text-[13px]">
              <thead><tr className="border-b border-line bg-sidebar text-left text-[12px] text-muted">
                <th className="py-2 pl-5 font-medium">Produto</th><th className="w-[38%] py-2 font-medium" />
                <th className="py-2 text-right font-medium">Unidades</th><th className="py-2 pr-5 text-right font-medium">Valor</th>
              </tr></thead>
              <tbody className="divide-y divide-line">
                {g.top_produtos.map((p) => (
                  <tr key={p.nome}>
                    <td className="py-2.5 pl-5 pr-3 font-medium">{p.nome}</td>
                    <td className="py-2.5"><BarraProporcao valor={p.qtd} maximo={maxProd} /></td>
                    <td className="py-2.5 text-right num">{num(p.qtd)}</td>
                    <td className="py-2.5 pr-5 text-right text-muted num">{moeda(p.valor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </ChartCard>
      </div>
    </div>
  );
}
