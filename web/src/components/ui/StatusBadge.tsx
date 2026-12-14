import clsx from "clsx";
import { STATUS_PAGAMENTO, STATUS_PEDIDO, type Tom } from "../../lib/status";
import type { StatusPagamento, StatusPedido } from "../../lib/types";

const TOM: Record<Tom, string> = {
  success: "bg-success-bg text-green-dark [--dot:var(--nv-success)]",
  mint: "bg-mint/55 text-green-dark [--dot:var(--nv-green-dark)]",
  warning: "bg-warning-bg text-warning [--dot:var(--nv-warning-dot)]",
  danger: "bg-danger-bg text-danger [--dot:var(--nv-danger-dot)]",
  info: "bg-info-bg text-info [--dot:var(--nv-info-dot)]",
  violet: "bg-violet-bg text-violet [--dot:var(--nv-violet-dot)]",
  neutral: "bg-neutral-bg text-neutral [--dot:var(--nv-neutral-dot)]",
};

export function Badge({ tom, children, ponto = true, className }: { tom: Tom; children: React.ReactNode; ponto?: boolean; className?: string }) {
  return (
    <span className={clsx("inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-semibold", TOM[tom], className)}>
      {ponto && <span className="size-1.5 rounded-full bg-[var(--dot)]" />}
      {children}
    </span>
  );
}

type Props = { tipo: "pedido"; status: StatusPedido } | { tipo: "pagamento"; status: StatusPagamento };

/** Badge de status de pedido ou de pagamento, sempre com o mesmo vocabulário. */
export function StatusBadge(p: Props) {
  const s = p.tipo === "pedido" ? STATUS_PEDIDO[p.status] : STATUS_PAGAMENTO[p.status];
  return <Badge tom={s?.tom ?? "neutral"}>{s?.rotulo ?? p.status}</Badge>;
}
