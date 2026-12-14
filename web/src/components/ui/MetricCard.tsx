import type { ReactNode } from "react";
import { motion } from "framer-motion";
import clsx from "clsx";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { dec, variacao } from "../../lib/format";
import { Sparkline } from "./Sparkline";
import { cor } from "../../lib/tema";

interface Props {
  rotulo: string;
  valor: ReactNode;
  icone: ReactNode;
  atual?: number;
  anterior?: number;
  /** quando subir é ruim (ex.: cancelamentos) */
  inverso?: boolean;
  comparacao?: string;
  serie?: number[] | null;
  rodape?: ReactNode;
  indice?: number;
  carregando?: boolean;
  onClick?: () => void;
}

export function Tendencia({ atual, anterior, inverso }: { atual: number; anterior: number; inverso?: boolean }) {
  const v = variacao(atual, anterior);
  const dir = v === null ? (atual > 0 ? 1 : 0) : Math.abs(v) < 0.5 ? 0 : Math.sign(v);
  const bom = dir === 0 ? null : (dir > 0) !== !!inverso;
  const Icone = dir > 0 ? ArrowUpRight : dir < 0 ? ArrowDownRight : Minus;
  return (
    <span
      title={`Período anterior: ${dec(anterior, 2)}`}
      className={clsx(
        "inline-flex h-6 items-center gap-0.5 rounded-full px-2 text-[11.5px] font-bold num",
        bom === null ? "bg-neutral-bg text-neutral" : bom ? "bg-success-bg text-green-dark" : "bg-danger-bg text-danger",
      )}
    >
      <Icone className="size-3.5" strokeWidth={2.6} />
      {v === null ? (atual > 0 ? "novo" : "0%") : `${v > 0 ? "+" : ""}${dec(v, 1)}%`}
    </span>
  );
}

/** Card de indicador: ícone, número grande, comparação, tendência e minigráfico. */
export function MetricCard(p: Props) {
  const temComparacao = p.atual !== undefined && p.anterior !== undefined;
  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: (p.indice ?? 0) * 0.06, ease: [0.2, 0.8, 0.2, 1] }}
      whileHover={{ y: -3 }}
      onClick={p.onClick}
      className={clsx(
        "card group relative flex flex-col overflow-hidden p-5 transition-shadow duration-300 hover:border-mint-line hover:shadow-mint",
        p.onClick && "cursor-pointer",
      )}
    >
      <div className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-mint/0 blur-2xl transition-colors duration-500 group-hover:bg-mint/40" />
      <div className="flex items-start justify-between gap-3">
        <div className="grid size-11 place-items-center rounded-lg bg-mint-soft text-green-dark ring-1 ring-mint-line [&_svg]:size-5">{p.icone}</div>
        {temComparacao && !p.carregando && <Tendencia atual={p.atual!} anterior={p.anterior!} inverso={p.inverso} />}
      </div>
      <p className="mt-4 text-[13px] font-medium text-muted">{p.rotulo}</p>
      {p.carregando ? (
        <div className="skeleton mt-1.5 h-8 w-32 rounded-md" />
      ) : (
        <p className="mt-0.5 text-[28px] font-extrabold leading-tight tracking-tight text-ink num">{p.valor}</p>
      )}
      {p.comparacao && !p.carregando && <p className="mt-1 text-[12px] text-faint">{p.comparacao}</p>}
      {p.serie !== undefined && (
        <div className="-mx-1 mt-3">{p.serie ? <Sparkline dados={p.serie} cor={p.inverso ? cor.perigo : undefined} /> : null}</div>
      )}
      {p.rodape && <div className="mt-3 border-t border-line pt-3">{p.rodape}</div>}
    </motion.article>
  );
}
