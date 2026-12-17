import clsx from "clsx";
import { STATUS_PAGAMENTO, STATUS_PEDIDO, type Tom } from "../../lib/status";
import type { StatusPagamento, StatusPedido } from "../../lib/types";

const PONTO: Record<Tom, string> = {
  success: "bg-green",
  mint: "bg-[#3FA57A]",
  warning: "bg-warning-dot",
  danger: "bg-danger-dot",
  info: "bg-info-dot",
  violet: "bg-violet-dot",
  neutral: "bg-neutral-dot",
};
const FUNDO: Record<Tom, string> = {
  success: "bg-success-bg text-green-dark border-[#D2E8DB]",
  mint: "bg-success-bg text-green-dark border-[#D2E8DB]",
  warning: "bg-warning-bg text-warning border-[#F0DDB8]",
  danger: "bg-danger-bg text-danger border-[#F2D3CF]",
  info: "bg-info-bg text-info border-[#D3E2F0]",
  violet: "bg-violet-bg text-violet border-[#DED7EC]",
  neutral: "bg-neutral-bg text-neutral border-line",
};

/**
 * Rótulo de estado. `variante="ponto"` (padrão) é texto com marcador, para tabelas;
 * `variante="etiqueta"` tem fundo e borda, para cabeçalhos e destaques.
 */
export function Badge({ tom, children, ponto = true, className, variante = "ponto" }: {
  tom: Tom; children: React.ReactNode; ponto?: boolean; className?: string; variante?: "ponto" | "etiqueta";
}) {
  if (variante === "etiqueta" || !ponto) {
    return (
      <span className={clsx("inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-[4px] border px-1.5 text-[12px] font-medium", FUNDO[tom], className)}>
        {ponto && <span className={clsx("size-1.5 rounded-full", PONTO[tom])} />}
        {children}
      </span>
    );
  }
  return (
    <span className={clsx("inline-flex items-center gap-2 whitespace-nowrap text-[13px] text-ink", className)}>
      <span className={clsx("size-[7px] shrink-0 rounded-full", PONTO[tom])} />
      {children}
    </span>
  );
}

type Props = ({ tipo: "pedido"; status: StatusPedido } | { tipo: "pagamento"; status: StatusPagamento }) & { variante?: "ponto" | "etiqueta" };

/** Estado de pedido ou de pagamento, sempre com o mesmo vocabulário. */
export function StatusBadge(p: Props) {
  const s = p.tipo === "pedido" ? STATUS_PEDIDO[p.status] : STATUS_PAGAMENTO[p.status];
  return <Badge tom={s?.tom ?? "neutral"} variante={p.variante}>{s?.rotulo ?? p.status}</Badge>;
}
