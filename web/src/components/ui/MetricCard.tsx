import type { ReactNode } from "react";
import clsx from "clsx";
import { dec, variacao } from "../../lib/format";
import { Sparkline } from "./Sparkline";
import { cor } from "../../lib/tema";

/** Variação em relação ao período anterior, em texto: "+4,2%" verde, "−3,1%" vermelho. */
export function Tendencia({ atual, anterior, inverso, sufixo }: { atual: number; anterior: number; inverso?: boolean; sufixo?: string }) {
  const v = variacao(atual, anterior);
  const dir = v === null ? (atual > 0 ? 1 : 0) : Math.abs(v) < 0.5 ? 0 : Math.sign(v);
  const bom = dir === 0 ? null : (dir > 0) !== !!inverso;
  const texto = v === null ? (atual > 0 ? "novo" : "0%") : `${v > 0 ? "+" : v < 0 ? "−" : ""}${dec(Math.abs(v), 1)}%`;
  return (
    <span title={`Período anterior: ${dec(anterior, 2)}`}
      className={clsx("whitespace-nowrap text-[12px] font-medium num", bom === null ? "text-muted" : bom ? "text-green-dark" : "text-danger")}>
      {dir > 0 ? "▲" : dir < 0 ? "▼" : "•"} {texto}{sufixo && <span className="font-normal text-faint"> {sufixo}</span>}
    </span>
  );
}

interface Props {
  rotulo: string;
  valor: ReactNode;
  /** aceito por compatibilidade; indicadores não usam ícone */
  icone?: ReactNode;
  atual?: number;
  anterior?: number;
  /** quando subir é ruim (ex.: cancelamentos) */
  inverso?: boolean;
  comparacao?: ReactNode;
  serie?: number[] | null;
  rodape?: ReactNode;
  indice?: number;
  carregando?: boolean;
  onClick?: () => void;
  ativo?: boolean;
}

/**
 * Indicador: rótulo, número, variação e linha de contexto.
 * Fica dentro de um <MetricStrip>, que desenha as divisórias entre eles.
 */
export function MetricCard(p: Props) {
  const temComparacao = p.atual !== undefined && p.anterior !== undefined;
  const Tag = p.onClick ? "button" : "div";
  return (
    <Tag type={p.onClick ? "button" : undefined} onClick={p.onClick}
      className={clsx("relative flex min-w-0 flex-col px-5 py-4 text-left",
        p.onClick && "transition-colors hover:bg-[#F8F9F7]", p.ativo && "bg-mint-soft hover:bg-mint-soft")}>
      {p.ativo && <span className="absolute inset-x-0 top-0 h-[2px] bg-green" />}
      <p className="text-[12.5px] text-muted">{p.rotulo}</p>
      {p.carregando ? (
        <div className="skeleton mt-1.5 h-7 w-28 rounded" />
      ) : (
        <div className="mt-1 flex items-baseline gap-2.5">
          <span className="text-[24px] font-semibold leading-8 tracking-[-0.01em] text-ink num">{p.valor}</span>
          {temComparacao && <Tendencia atual={p.atual!} anterior={p.anterior!} inverso={p.inverso} />}
        </div>
      )}
      {p.comparacao && !p.carregando && <p className="mt-0.5 text-[12px] text-faint">{p.comparacao}</p>}
      {p.serie ? <div className="mt-2 -mx-0.5"><Sparkline dados={p.serie} cor={p.inverso ? cor.perigo : undefined} /></div> : null}
      {p.rodape && <div className="mt-3">{p.rodape}</div>}
    </Tag>
  );
}

/** Faixa de indicadores num único painel, separados por divisórias. */
export function MetricStrip({ children, colunas = 4, className }: { children: ReactNode; colunas?: 2 | 3 | 4 | 5; className?: string }) {
  const grade = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-2 xl:grid-cols-4", 5: "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5" }[colunas];
  return (
    <div className={clsx("card overflow-hidden", className)}>
      <div className={clsx("-mb-px -mr-px grid grid-cols-1 [&>*]:border-b [&>*]:border-r [&>*]:border-line", grade)}>{children}</div>
    </div>
  );
}
