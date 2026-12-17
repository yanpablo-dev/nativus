import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useSeriePedidos } from "../../lib/queries";
import { dataCurta, dec, num } from "../../lib/format";
import { cor, tick } from "../../lib/tema";
import { ChartCard, ChartTooltip, Legenda } from "../ui/ChartCard";
import { ErrorState } from "../ui/Feedback";

/** Pedidos por dia: concluídos, cancelados e ainda em andamento. */
export function GraficoPedidos({ dias, className }: { dias: number; className?: string; indice?: number }) {
  const { data, isLoading, error, refetch } = useSeriePedidos(dias);
  const tot = (data ?? []).reduce((a, d) => ({ c: a.c + d.concluidos, x: a.x + d.cancelados, a: a.a + d.andamento }), { c: 0, x: 0, a: 0 });
  const total = tot.c + tot.x + tot.a;
  return (
    <ChartCard className={className} titulo="Pedidos por dia" subtitulo={`Pela data de criação · últimos ${dias} dias`}
      acoes={<Legenda itens={[
        { rotulo: "Concluídos", cor: cor.principal, valor: num(tot.c) },
        { rotulo: "Em andamento", cor: cor.neutro, valor: num(tot.a) },
        { rotulo: "Cancelados", cor: cor.perigo, valor: `${num(tot.x)}${total ? ` (${dec((tot.x / total) * 100)}%)` : ""}` },
      ]} />}>
      {error ? <ErrorState erro={error} tentar={refetch} /> : (
        <div className="h-[220px]">
          {isLoading && !data ? <div className="skeleton h-full rounded-md" /> : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -18 }} barCategoryGap={dias > 40 ? 1 : "28%"}>
                <CartesianGrid stroke={cor.grade} vertical={false} />
                <XAxis dataKey="dia" tickFormatter={dataCurta} tickLine={false} axisLine={{ stroke: cor.grade }} tick={tick()} minTickGap={18} dy={4} />
                <YAxis tickLine={false} axisLine={false} tick={tick()} allowDecimals={false} />
                <Tooltip cursor={{ fill: "rgba(20,28,24,0.04)" }} content={<ChartTooltip formatar={num} titulo={(l) => dataCurta(String(l))} />} />
                <Bar dataKey="concluidos" name="Concluídos" stackId="s" fill={cor.principal} isAnimationActive={false} />
                <Bar dataKey="andamento" name="Em andamento" stackId="s" fill={cor.neutro} isAnimationActive={false} />
                <Bar dataKey="cancelados" name="Cancelados" stackId="s" fill={cor.perigo} radius={[2, 2, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      )}
    </ChartCard>
  );
}
