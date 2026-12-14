import { useId } from "react";
import { Area, AreaChart, ResponsiveContainer } from "recharts";
import { cor } from "../../lib/tema";

/** Mini gráfico de tendência para cards. */
export function Sparkline({ dados, cor: c, altura = 44 }: { dados: number[]; cor?: string; altura?: number }) {
  const id = useId().replace(/:/g, "");
  const linha = c ?? cor.principal;
  if (!dados || dados.length < 2) return <div style={{ height: altura }} />;
  return (
    <ResponsiveContainer width="100%" height={altura}>
      <AreaChart data={dados.map((v, i) => ({ i, v }))} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id={`sp${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={linha} stopOpacity={0.28} />
            <stop offset="100%" stopColor={linha} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area type="monotone" dataKey="v" stroke={linha} strokeWidth={1.8} fill={`url(#sp${id})`} isAnimationActive animationDuration={900} dot={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
