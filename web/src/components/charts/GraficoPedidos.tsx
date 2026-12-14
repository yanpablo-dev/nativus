import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useSeriePedidos } from "../../lib/queries";
import { dataCurta, num } from "../../lib/format";
import { cor } from "../../lib/tema";
import { ChartCard, ChartTooltip, Legenda } from "../ui/ChartCard";
import { ErrorState } from "../ui/Feedback";

/** Pedidos por dia: concluídos, cancelados e ainda em andamento. */
export function GraficoPedidos({ dias, className, indice }: { dias: number; className?: string; indice?: number }) {
  const { data, isLoading, error, refetch } = useSeriePedidos(dias);
  const tot = (data ?? []).reduce((a, d) => ({ c: a.c + d.concluidos, x: a.x + d.cancelados, a: a.a + d.andamento }), { c: 0, x: 0, a: 0 });
  return (
    <ChartCard className={className} indice={indice} titulo="Pedidos" subtitulo={`Por dia de criação · últimos ${dias} dias`}>
      {error ? <ErrorState erro={error} tentar={refetch} /> : (
        <>
          <Legenda itens={[
            { rotulo: "Concluídos", cor: cor.principal, valor: num(tot.c) },
            { rotulo: "Em andamento", cor: cor.info, valor: num(tot.a) },
            { rotulo: "Cancelados", cor: cor.perigo, valor: num(tot.x) },
          ]} />
          <div className="mt-4 h-[240px]">
            {isLoading && !data ? <div className="skeleton h-full rounded-lg" /> : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -18 }} barCategoryGap={dias > 40 ? 1 : "22%"}>
                  <CartesianGrid stroke={cor.grade} vertical={false} />
                  <XAxis dataKey="dia" tickFormatter={dataCurta} tickLine={false} axisLine={false} tick={{ fill: cor.texto, fontSize: 11 }} minTickGap={16} dy={6} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fill: cor.texto, fontSize: 11 }} allowDecimals={false} />
                  <Tooltip cursor={{ fill: "var(--nv-mint-soft)" }} content={<ChartTooltip formatar={num} titulo={(l) => dataCurta(String(l))} />} />
                  <Bar dataKey="concluidos" name="Concluídos" stackId="s" fill={cor.principal} animationDuration={800} />
                  <Bar dataKey="andamento" name="Em andamento" stackId="s" fill={cor.info} animationDuration={800} />
                  <Bar dataKey="cancelados" name="Cancelados" stackId="s" fill={cor.perigo} radius={[4, 4, 0, 0]} animationDuration={800} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </>
      )}
    </ChartCard>
  );
}
