import type { ReactNode } from "react";
import clsx from "clsx";

/**
 * Painel: bloco de conteúdo com cabeçalho separado por divisória.
 * `corpo` controla o espaçamento interno (use "p-0" para tabelas que encostam na borda).
 */
export function ChartCard({ titulo, subtitulo, acoes, children, className, corpo = "p-5", divisoria = true }: {
  titulo?: ReactNode; subtitulo?: ReactNode; acoes?: ReactNode; children: ReactNode; className?: string; corpo?: string;
  divisoria?: boolean; indice?: number;
}) {
  return (
    <section className={clsx("card flex min-w-0 flex-col", className)}>
      {(titulo || acoes) && (
        <header className={clsx("flex min-h-[52px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3", divisoria && "border-b border-line")}>
          <div className="min-w-0">
            {titulo && <h2 className="text-[14px] font-semibold leading-5 text-ink">{titulo}</h2>}
            {subtitulo && <p className="text-[12.5px] leading-5 text-muted">{subtitulo}</p>}
          </div>
          {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
        </header>
      )}
      <div className={clsx("min-w-0 flex-1", corpo)}>{children}</div>
    </section>
  );
}

export const Panel = ChartCard;

/** Tooltip dos gráficos: compacto, valores alinhados à direita. */
export function ChartTooltip({ active, payload, label, formatar, titulo }: {
  active?: boolean; payload?: { name?: string; value?: number; color?: string; dataKey?: string | number }[]; label?: string | number;
  formatar?: (v: number, chave?: string) => string; titulo?: (label: string | number | undefined) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-[160px] rounded-md border border-line bg-card px-3 py-2 text-[12px] shadow-md">
      <p className="mb-1 font-medium text-muted">{titulo ? titulo(label) : label}</p>
      {payload.map((p) => (
        <div key={String(p.dataKey)} className="flex items-center justify-between gap-5 leading-6">
          <span className="flex items-center gap-1.5 text-muted">
            <span className="h-2 w-2 rounded-[2px]" style={{ background: p.color }} />
            {p.name}
          </span>
          <span className="font-semibold text-ink num">{formatar ? formatar(Number(p.value), String(p.dataKey)) : p.value}</span>
        </div>
      ))}
    </div>
  );
}

export function Legenda({ itens }: { itens: { rotulo: string; cor: string; valor?: ReactNode; tracejado?: boolean }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted">
      {itens.map((i) => (
        <span key={i.rotulo} className="inline-flex items-center gap-1.5">
          {i.tracejado ? (
            <span className="h-0 w-3.5 border-t-[1.5px] border-dashed" style={{ borderColor: i.cor }} />
          ) : (
            <span className="h-2 w-2 rounded-[2px]" style={{ background: i.cor }} />
          )}
          {i.rotulo}
          {i.valor !== undefined && <b className="font-semibold text-ink num">{i.valor}</b>}
        </span>
      ))}
    </div>
  );
}

/** Barra horizontal fina para comparar valores dentro de uma tabela ou lista. */
export function BarraProporcao({ valor, maximo, tom = "green", className }: { valor: number; maximo: number; tom?: "green" | "neutral" | "warning" | "danger"; className?: string }) {
  const p = maximo ? Math.max(0, Math.min(100, (valor / maximo) * 100)) : 0;
  const cor = { green: "bg-green", neutral: "bg-neutral-dot", warning: "bg-warning-dot", danger: "bg-danger-dot" }[tom];
  return (
    <div className={clsx("h-1.5 overflow-hidden rounded-full bg-subtle", className)}>
      <div className={clsx("h-full rounded-full", cor)} style={{ width: `${p}%` }} />
    </div>
  );
}
