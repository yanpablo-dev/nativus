import { useGraficos } from "../../lib/queries";
import { dec, moeda, num } from "../../lib/format";
import { METODO } from "../../lib/status";
import type { Metodo } from "../../lib/types";
import { BarraProporcao, ChartCard } from "../ui/ChartCard";
import { EmptyState, ErrorState, LoadingSkeleton } from "../ui/Feedback";

/** Participação de PIX, Cartão e Dinheiro na receita aprovada, em forma de tabela. */
export function GraficoMetodos({ dias, className }: { dias: number; className?: string; indice?: number }) {
  const { data, isLoading, error, refetch } = useGraficos(dias);
  const ordem: Metodo[] = ["pix", "cartao", "dinheiro"];
  const linhas = ordem.map((m) => ({ metodo: m, nome: METODO[m], valor: data?.metodos.find((x) => x.metodo === m)?.valor ?? 0, qtd: data?.metodos.find((x) => x.metodo === m)?.qtd ?? 0 }))
    .sort((a, b) => b.valor - a.valor);
  const total = linhas.reduce((a, l) => a + l.valor, 0);
  const qtd = linhas.reduce((a, l) => a + l.qtd, 0);

  return (
    <ChartCard className={className} titulo="Formas de pagamento" subtitulo={`Receita aprovada · ${dias} dias`} corpo="p-0">
      {error ? <ErrorState erro={error} tentar={refetch} /> : isLoading && !data ? <div className="p-5"><LoadingSkeleton linhas={4} altura="h-10" /></div> : !total ? (
        <EmptyState titulo="Sem pagamentos aprovados" texto="Não houve receita aprovada no período." />
      ) : (
        <div className="flex h-full flex-col">
          <ul className="divide-y divide-line">
            {linhas.map((l) => (
              <li key={l.metodo} className="px-5 py-3.5">
                <div className="flex items-baseline justify-between text-[13px]">
                  <span className="font-medium">{l.nome}</span>
                  <span className="font-semibold num">{dec((l.valor / total) * 100)}%</span>
                </div>
                <BarraProporcao valor={l.valor} maximo={total} className="mt-2" />
                <div className="mt-1.5 flex justify-between text-[12px] text-muted">
                  <span className="num">{num(l.qtd)} transações</span>
                  <span className="num">{moeda(l.valor)}</span>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-auto flex items-baseline justify-between border-t border-line bg-sidebar px-5 py-3 text-[13px]">
            <span className="text-muted">Total · <span className="num">{num(qtd)}</span> transações</span>
            <span className="font-semibold num">{moeda(total)}</span>
          </div>
        </div>
      )}
    </ChartCard>
  );
}
