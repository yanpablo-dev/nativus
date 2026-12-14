import { useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { Banknote, CreditCard, QrCode } from "lucide-react";
import { useGraficos } from "../../lib/queries";
import { dec, moeda, moedaCurta, num } from "../../lib/format";
import { METODO } from "../../lib/status";
import { cor } from "../../lib/tema";
import type { Metodo } from "../../lib/types";
import { ChartCard, ChartTooltip } from "../ui/ChartCard";
import { EmptyState, ErrorState } from "../ui/Feedback";

const ICONE: Record<Metodo, React.ReactNode> = { pix: <QrCode />, cartao: <CreditCard />, dinheiro: <Banknote /> };

/** Participação de PIX, Cartão e Dinheiro na receita aprovada. */
export function GraficoMetodos({ dias, className, indice }: { dias: number; className?: string; indice?: number }) {
  const { data, isLoading, error, refetch } = useGraficos(dias);
  const [foco, setFoco] = useState<number | null>(null);
  const cores = { pix: cor.principal, cartao: cor.escuro, dinheiro: cor.menta } as Record<Metodo, string>;
  const ordem: Metodo[] = ["pix", "cartao", "dinheiro"];
  const linhas = ordem.map((m) => ({ metodo: m, nome: METODO[m], valor: data?.metodos.find((x) => x.metodo === m)?.valor ?? 0, qtd: data?.metodos.find((x) => x.metodo === m)?.qtd ?? 0 }));
  const total = linhas.reduce((a, l) => a + l.valor, 0);
  const centro = foco !== null ? linhas[foco] : null;

  return (
    <ChartCard className={className} indice={indice} titulo="Métodos de pagamento" subtitulo={`Receita aprovada · ${dias} dias`}>
      {error ? <ErrorState erro={error} tentar={refetch} /> : isLoading && !data ? <div className="skeleton h-[300px] rounded-lg" /> : !total ? (
        <EmptyState titulo="Sem pagamentos aprovados" texto="Não houve receita aprovada no período." />
      ) : (
        <>
          <div className="relative mx-auto h-[190px] max-w-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={linhas} dataKey="valor" nameKey="nome" innerRadius="68%" outerRadius="96%" paddingAngle={2} stroke="none"
                  onMouseEnter={(_, i) => setFoco(i)} onMouseLeave={() => setFoco(null)} animationDuration={900}>
                  {linhas.map((l, i) => <Cell key={l.metodo} fill={cores[l.metodo]} opacity={foco === null || foco === i ? 1 : 0.35} />)}
                </Pie>
                <Tooltip content={<ChartTooltip formatar={moeda} titulo={() => "Receita"} />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
              <p className="text-[20px] font-extrabold tracking-tight num">{moedaCurta(centro ? centro.valor : total)}</p>
              <p className="text-[11.5px] text-muted">{centro ? centro.nome : "total aprovado"}</p>
            </div>
          </div>
          <ul className="mt-4 space-y-2.5">
            {linhas.map((l, i) => (
              <li key={l.metodo} onMouseEnter={() => setFoco(i)} onMouseLeave={() => setFoco(null)}
                className="flex items-center gap-3 rounded-md px-1 py-1 transition-colors hover:bg-subtle">
                <span className="grid size-8 place-items-center rounded-md text-forest [&_svg]:size-4" style={{ background: `color-mix(in srgb, ${cores[l.metodo]} 22%, white)` }}>{ICONE[l.metodo]}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between text-[13px]"><b className="font-semibold">{l.nome}</b><span className="font-semibold num">{dec(total ? (l.valor / total) * 100 : 0)}%</span></div>
                  <div className="flex justify-between text-[11.5px] text-muted"><span className="num">{num(l.qtd)} transações</span><span className="num">{moeda(l.valor)}</span></div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </ChartCard>
  );
}
