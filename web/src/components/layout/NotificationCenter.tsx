import { useNavigate } from "react-router-dom";
import clsx from "clsx";
import { AlertTriangle, Bell, Boxes, CheckCheck, CreditCard, PackageCheck, ShoppingBag, XCircle } from "lucide-react";
import { api } from "../../lib/api";
import { useAcao, useNotificacoes } from "../../lib/queries";
import { relativo } from "../../lib/format";
import { Popover } from "../ui/Controls";
import { EmptyState } from "../ui/Feedback";
import { useAcoesPedido } from "../pedidos/AcoesPedido";

const ICONE: Record<string, React.ReactNode> = {
  pedido: <ShoppingBag />, entrega: <PackageCheck />, cancelamento: <XCircle />, pagamento: <CreditCard />, estoque: <Boxes />,
};
const COR: Record<string, string> = {
  pedido: "bg-mint-soft text-green-dark", entrega: "bg-success-bg text-green-dark", cancelamento: "bg-danger-bg text-danger",
  pagamento: "bg-warning-bg text-warning", estoque: "bg-warning-bg text-warning",
};

/** Central de notificações: lista persistida + chegada em tempo real via SSE. */
export function NotificationCenter() {
  const { data } = useNotificacoes();
  const nav = useNavigate();
  const { abrirPedido } = useAcoesPedido();
  const lerTodas = useAcao(() => api.post("/api/notificacoes/lidas"), "Notificações marcadas como lidas");
  const ler = useAcao((id: number) => api.post("/api/notificacoes/lidas", { id }));
  const naoLidas = data?.nao_lidas ?? 0;

  const abrir = (link: string) => {
    const u = new URL(link, location.origin);
    const id = Number(u.searchParams.get("id"));
    if (u.pathname === "/pedidos" && id) abrirPedido(id);
    else nav(link);
  };

  return (
    <Popover alinhar="right" largura="w-[min(380px,calc(100vw-24px))]"
      gatilho={({ aberto, alternar }) => (
        <button onClick={alternar} aria-label={`Notificações${naoLidas ? `, ${naoLidas} não lidas` : ""}`} aria-expanded={aberto}
          className={clsx("relative grid size-10 place-items-center rounded-md text-muted transition-colors hover:bg-subtle hover:text-ink", aberto && "bg-subtle text-ink")}>
          <Bell className="size-[18px]" />
          {naoLidas > 0 && (
            <span className="absolute right-1.5 top-1.5 grid min-w-[17px] place-items-center rounded-full bg-green px-1 text-[10px] font-bold leading-[17px] text-white ring-2 ring-card num">
              {naoLidas > 99 ? "99+" : naoLidas}
            </span>
          )}
        </button>
      )}>
      {(fechar) => (
        <div>
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div>
              <p className="font-bold">Notificações</p>
              <p className="text-[12px] text-muted">{naoLidas ? `${naoLidas} não lida(s)` : "Tudo em dia"}</p>
            </div>
            <button disabled={!naoLidas} onClick={() => lerTodas.mutate(undefined)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] font-semibold text-green-dark hover:bg-mint-soft disabled:opacity-40">
              <CheckCheck className="size-3.5" />Marcar todas
            </button>
          </div>
          <ul className="max-h-[420px] divide-y divide-line overflow-y-auto">
            {!data?.itens.length && <EmptyState icone={<Bell />} titulo="Sem notificações" texto="Novos pedidos, cancelamentos, recusas e estoque baixo aparecem aqui na hora." />}
            {data?.itens.map((n) => (
              <li key={n.id}>
                <button onClick={() => { if (!n.lida) ler.mutate(n.id); fechar(); if (n.link) abrir(n.link); }}
                  className={clsx("flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-subtle", !n.lida && "bg-mint-soft/40")}>
                  <span className={clsx("grid size-8 shrink-0 place-items-center rounded-md [&_svg]:size-4", COR[n.tipo] ?? "bg-subtle text-muted")}>
                    {ICONE[n.tipo] ?? <AlertTriangle />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[13px] font-semibold">{n.titulo}</span>
                      {!n.lida && <span className="size-1.5 shrink-0 rounded-full bg-green" />}
                    </span>
                    {n.texto && <span className="block truncate text-[12px] text-muted">{n.texto}</span>}
                    <span className="block text-[11px] text-faint">{relativo(n.criado_em)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Popover>
  );
}
