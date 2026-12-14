import { Bar, BarChart, CartesianGrid, ComposedChart, Area, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Ban, DollarSign, Download, FileSpreadsheet, Receipt, ShoppingBag, Timer } from "lucide-react";
import { useGraficos, useRestaurantes, useResumo } from "../lib/queries";
import { usePeriodo } from "../lib/store";
import { dataCurta, dec, moeda, moedaCurta, num } from "../lib/format";
import { cor } from "../lib/tema";
import { PageHeader } from "../components/layout/Topbar";
import { MetricCard } from "../components/ui/MetricCard";
import { ChartCard, ChartTooltip, Legenda } from "../components/ui/ChartCard";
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

  return (
    <div>
      <PageHeader titulo="Relatórios" descricao={`Resultado consolidado dos últimos ${dias} dias, com exportação para planilha.`}
        acoes={<><PeriodSelect />
          <Button variante="outline" icone={<Download />} onClick={() => baixar("pedidos")}>Pedidos (CSV)</Button>
          <Button variante="outline" icone={<FileSpreadsheet />} onClick={() => baixar("pagamentos")}>Pagamentos (CSV)</Button></>} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard indice={0} carregando={isLoading} rotulo="Receita" icone={<DollarSign />} valor={moeda(k?.receita.valor)} atual={k?.receita.valor} anterior={k?.receita.anterior} />
        <MetricCard indice={1} carregando={isLoading} rotulo="Pedidos" icone={<ShoppingBag />} valor={num(k?.pedidos.valor)} atual={k?.pedidos.valor} anterior={k?.pedidos.anterior} />
        <MetricCard indice={2} carregando={isLoading} rotulo="Ticket médio" icone={<Receipt />} valor={moeda(k?.ticket.valor)} atual={k?.ticket.valor} anterior={k?.ticket.anterior} />
        <MetricCard indice={3} carregando={!g} rotulo="Tempo médio de entrega" icone={<Timer />} valor={g?.tempo_medio_min ? `${dec(g.tempo_medio_min)} min` : "—"} comparacao="do pedido à entrega" />
        <MetricCard indice={4} carregando={isLoading} rotulo="Taxa de cancelamento" icone={<Ban />} valor={`${dec(taxaCanc)}%`} atual={taxaCanc} anterior={taxaAnt} inverso />
      </div>

      <ChartCard className="mt-6" titulo="Receita e pedidos por dia" subtitulo="Área: receita aprovada · linha: quantidade de pedidos"
        acoes={<Legenda itens={[{ rotulo: "Receita", cor: cor.principal }, { rotulo: "Pedidos", cor: cor.escuro }]} />}>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={g?.diaria} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={cor.principal} stopOpacity={0.28} /><stop offset="100%" stopColor={cor.menta} stopOpacity={0} /></linearGradient>
              </defs>
              <CartesianGrid stroke={cor.grade} vertical={false} />
              <XAxis dataKey="dia" tickFormatter={dataCurta} tickLine={false} axisLine={false} tick={{ fill: cor.texto, fontSize: 11 }} minTickGap={18} dy={6} />
              <YAxis yAxisId="r" tickFormatter={moedaCurta} tickLine={false} axisLine={false} tick={{ fill: cor.texto, fontSize: 11 }} width={64} />
              <YAxis yAxisId="p" orientation="right" tickLine={false} axisLine={false} tick={{ fill: cor.texto, fontSize: 11 }} width={32} />
              <Tooltip content={<ChartTooltip titulo={(l) => dataCurta(String(l))} formatar={(v, c) => (c === "receita" ? moeda(v) : num(v))} />} />
              <Area yAxisId="r" type="monotone" dataKey="receita" name="Receita" stroke={cor.principal} strokeWidth={2.4} fill="url(#gr)" animationDuration={900} />
              <Line yAxisId="p" type="monotone" dataKey="pedidos" name="Pedidos" stroke={cor.escuro} strokeWidth={1.6} dot={false} animationDuration={900} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <ChartCard titulo="Ranking de restaurantes" subtitulo="Receita de pedidos entregues">
          {!rest?.itens.length ? <EmptyState titulo="Sem restaurantes" /> : (
            <ul className="space-y-3">
              {[...rest.itens].sort((a, b) => b.receita - a.receita).map((x, i, arr) => (
                <li key={x.id}>
                  <div className="mb-1 flex justify-between text-[13px]"><span><b className="mr-2 text-faint num">{i + 1}</b><b className="font-semibold">{x.nome}</b></span><span className="font-semibold num">{moeda(x.receita)}</span></div>
                  <div className="h-2 overflow-hidden rounded-full bg-subtle"><div className="h-full rounded-full bg-green" style={{ width: `${(x.receita / Math.max(1, arr[0].receita)) * 100}%` }} /></div>
                  <p className="mt-0.5 text-[11.5px] text-muted num">{num(x.pedidos)} pedidos · {num(x.cancelados)} cancelados</p>
                </li>
              ))}
            </ul>
          )}
        </ChartCard>
        <ChartCard titulo="Produtos mais vendidos" subtitulo="Unidades no período (exclui cancelados)">
          {!g?.top_produtos.length ? <EmptyState titulo="Sem vendas no período" /> : (
            <div style={{ height: g.top_produtos.length * 38 + 10 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={g.top_produtos} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 0 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="nome" width={150} tickLine={false} axisLine={false} tick={{ fill: cor.texto, fontSize: 12 }} />
                  <Tooltip cursor={{ fill: "var(--nv-mint-soft)" }} content={<ChartTooltip formatar={num} />} />
                  <Bar dataKey="qtd" name="Unidades" fill={cor.principal} radius={[0, 6, 6, 0]} barSize={16} animationDuration={800} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>
      </div>
    </div>
  );
}
