import type { ReactNode } from "react";
import { motion } from "framer-motion";
import clsx from "clsx";

/** Moldura padrão para gráficos e blocos de conteúdo. */
export function ChartCard({ titulo, subtitulo, acoes, children, className, corpo = "p-5 pt-0", indice = 0 }: {
  titulo: ReactNode; subtitulo?: ReactNode; acoes?: ReactNode; children: ReactNode; className?: string; corpo?: string; indice?: number;
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.1 + indice * 0.06, ease: [0.2, 0.8, 0.2, 1] }}
      className={clsx("card flex min-w-0 flex-col", className)}
    >
      <header className="flex flex-wrap items-start justify-between gap-3 p-5">
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold tracking-tight text-ink">{titulo}</h2>
          {subtitulo && <p className="mt-0.5 text-[12.5px] text-muted">{subtitulo}</p>}
        </div>
        {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
      </header>
      <div className={clsx("min-w-0 flex-1", corpo)}>{children}</div>
    </motion.section>
  );
}

/** Tooltip moderno compartilhado pelos gráficos Recharts. */
export function ChartTooltip({ active, payload, label, formatar, titulo }: {
  active?: boolean; payload?: { name?: string; value?: number; color?: string; dataKey?: string | number }[]; label?: string | number;
  formatar?: (v: number, chave?: string) => string; titulo?: (label: string | number | undefined) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-[150px] rounded-lg border border-line bg-card/95 px-3 py-2.5 shadow-md backdrop-blur">
      <p className="mb-1.5 text-[11.5px] font-semibold text-muted">{titulo ? titulo(label) : label}</p>
      {payload.map((p) => (
        <div key={String(p.dataKey)} className="flex items-center justify-between gap-4 text-[12.5px]">
          <span className="flex items-center gap-1.5 text-muted">
            <span className="size-2 rounded-full" style={{ background: p.color }} />
            {p.name}
          </span>
          <span className="font-bold text-ink num">{formatar ? formatar(Number(p.value), String(p.dataKey)) : p.value}</span>
        </div>
      ))}
    </div>
  );
}

export function Legenda({ itens }: { itens: { rotulo: string; cor: string; valor?: ReactNode; tracejado?: boolean }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-muted">
      {itens.map((i) => (
        <span key={i.rotulo} className="inline-flex items-center gap-1.5">
          {i.tracejado ? (
            <span className="h-0 w-3.5 border-t-2 border-dashed" style={{ borderColor: i.cor }} />
          ) : (
            <span className="size-2 rounded-full" style={{ background: i.cor }} />
          )}
          {i.rotulo}
          {i.valor !== undefined && <b className="font-semibold text-ink num">{i.valor}</b>}
        </span>
      ))}
    </div>
  );
}
