import { useNavigate } from "react-router-dom";
import clsx from "clsx";
import { Bell } from "lucide-react";
import { api } from "../../lib/api";
import { useAcao, useNotificacoes } from "../../lib/queries";
import { relativo } from "../../lib/format";
import { Popover } from "../ui/Controls";
import { useAcoesPedido } from "../pedidos/AcoesPedido";

const TIPO: Record<string, { rotulo: string; cor: string }> = {
  pedido: { rotulo: "Pedido", cor: "bg-green" },
  entrega: { rotulo: "Entrega", cor: "bg-green" },
  cancelamento: { rotulo: "Cancelamento", cor: "bg-danger-dot" },
  pagamento: { rotulo: "Pagamento", cor: "bg-warning-dot" },
  estoque: { rotulo: "Estoque", cor: "bg-warning-dot" },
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
          className={clsx("relative grid size-8 place-items-center rounded-md text-muted transition-colors hover:bg-subtle hover:text-ink", aberto && "bg-subtle text-ink")}>
          <Bell className="size-[17px]" strokeWidth={1.8} />
          {naoLidas > 0 && (
            <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-card num">
              {naoLidas > 99 ? "99+" : naoLidas}
            </span>
          )}
        </button>
      )}>
      {(fechar) => (
        <div>
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <p className="text-[13.5px] font-semibold">Notificações <span className="font-normal text-muted">{naoLidas ? `· ${naoLidas} não lida(s)` : ""}</span></p>
            <button disabled={!naoLidas} onClick={() => lerTodas.mutate(undefined)}
              className="rounded px-1.5 py-0.5 text-[12.5px] font-medium text-green-dark hover:bg-mint-soft disabled:text-faint disabled:hover:bg-transparent">
              Marcar todas como lidas
            </button>
          </div>
          <ul className="max-h-[420px] divide-y divide-line overflow-y-auto">
            {!data?.itens.length && (
              <li className="px-4 py-8 text-center text-[13px] text-muted">Sem notificações. Novos pedidos, cancelamentos, recusas e estoque baixo aparecem aqui.</li>
            )}
            {data?.itens.map((n) => {
              const t = TIPO[n.tipo] ?? { rotulo: n.tipo, cor: "bg-neutral-dot" };
              return (
                <li key={n.id}>
                  <button onClick={() => { if (!n.lida) ler.mutate(n.id); fechar(); if (n.link) abrir(n.link); }}
                    className={clsx("flex w-full gap-3 px-4 py-2.5 text-left transition-colors hover:bg-subtle", !n.lida && "bg-[#F8FAF8]")}>
                    <span className={clsx("mt-[7px] size-[7px] shrink-0 rounded-full", n.lida ? "bg-line-strong" : t.cor)} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={clsx("truncate text-[13px]", n.lida ? "text-muted" : "font-medium")}>{n.titulo}</span>
                        <span className="shrink-0 text-[11.5px] text-faint">{relativo(n.criado_em)}</span>
                      </span>
                      {n.texto && <span className="block truncate text-[12.5px] text-muted">{n.texto}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Popover>
  );
}
