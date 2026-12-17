import { Line, LineChart, ResponsiveContainer } from "recharts";
import { cor } from "../../lib/tema";

/** Mini gráfico de tendência (só a linha, sem preenchimento). */
export function Sparkline({ dados, cor: c, altura = 28 }: { dados: number[]; cor?: string; altura?: number }) {
  const linha = c ?? cor.principal;
  if (!dados || dados.length < 2) return <div style={{ height: altura }} />;
  return (
    <ResponsiveContainer width="100%" height={altura}>
      <LineChart data={dados.map((v, i) => ({ i, v }))} margin={{ top: 3, right: 1, bottom: 3, left: 1 }}>
        <Line type="linear" dataKey="v" stroke={linha} strokeWidth={1.4} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
