import clsx from "clsx";
import { useLocation } from "react-router-dom";
import { Search } from "lucide-react";
import type { EstadoConexao } from "../../lib/tempoReal";
import { useConfig } from "../../lib/queries";
import { Badge } from "../ui/StatusBadge";
import { NotificationCenter } from "./NotificationCenter";
import { UserProfile } from "./UserProfile";
import { Logo, Marca } from "./Logo";
import { rotaAtual } from "./navegacao";

export function IndicadorConexao({ estado, compacto, escuro }: { estado: EstadoConexao; compacto?: boolean; escuro?: boolean }) {
  const ok = estado === "conectado";
  const texto = ok ? "Servidor conectado" : estado === "conectando" ? "Conectando…" : "Reconectando…";
  return (
    <span title={texto} className={clsx("inline-flex h-8 items-center gap-2 rounded-full px-3 text-[12px] font-semibold",
      escuro ? (ok ? "bg-white/10 text-mint ring-1 ring-white/15" : "bg-warning-bg text-warning")
        : ok ? "bg-success-bg text-green-dark" : "bg-warning-bg text-warning")}>
      <span className="relative flex size-2">
        {ok && <span className="absolute inline-flex size-full animate-ping rounded-full bg-green opacity-60" />}
        <span className={clsx("relative inline-flex size-2 rounded-full", ok ? (escuro ? "bg-mint" : "bg-green") : "bg-warning-dot")} />
      </span>
      {!compacto && texto}
    </span>
  );
}

/** Barra superior flutuante: marca, busca global, conexão, notificações e perfil. */
export function Topbar({ conexao, abrirBusca }: { conexao: EstadoConexao; abrirBusca: () => void }) {
  const { data: cfg } = useConfig();
  return (
    <header className="sticky top-0 z-30 px-3 pt-3 sm:px-6 lg:px-8 print:hidden">
      <div className="mx-auto flex h-16 max-w-[1480px] items-center gap-2 rounded-[22px] border border-card/70 bg-card/75 px-3 shadow-[var(--nv-shadow-float)] backdrop-blur-xl sm:gap-3 sm:px-4">
        <span className="shrink-0 lg:hidden"><Marca className="h-7 w-9" /></span>
        <span className="hidden shrink-0 lg:block"><Logo /></span>
        <span className="mx-2 hidden h-7 w-px bg-line md:block" />
        <button onClick={abrirBusca}
          className="group hidden h-10 w-full max-w-sm items-center gap-2.5 rounded-full border border-line bg-subtle/60 pl-4 pr-1.5 text-left text-[13px] text-faint transition-colors hover:border-mint-line hover:bg-card md:flex">
          <Search className="size-4 shrink-0" />
          <span className="flex-1 truncate">Buscar pedidos, clientes, produtos…</span>
          <kbd className="rounded-full border border-line bg-card px-2 py-0.5 text-[10.5px] font-semibold text-muted">Ctrl K</kbd>
        </button>
        <div className="flex-1" />
        {cfg?.dados_demo === "1" && <span className="hidden xl:block"><Badge tom="warning">Base de demonstração</Badge></span>}
        <span className="hidden sm:block"><IndicadorConexao estado={conexao} compacto /></span>
        <button onClick={abrirBusca} aria-label="Buscar" className="grid size-10 place-items-center rounded-full text-muted hover:bg-subtle md:hidden"><Search className="size-[18px]" /></button>
        <NotificationCenter />
        <span className="mx-1 hidden h-7 w-px bg-line sm:block" />
        <UserProfile />
      </div>
    </header>
  );
}

/** Cabeçalho de página: seção, título, descrição e ações. */
export function PageHeader({ titulo, descricao, acoes }: { titulo: React.ReactNode; descricao?: React.ReactNode; acoes?: React.ReactNode }) {
  const atual = rotaAtual(useLocation().pathname);
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {atual && (
          <p className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-mint-line bg-mint-soft px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-green-dark">
            <atual.item.icone className="size-3.5" />{atual.grupo.grupo}
          </p>
        )}
        <h1 className="text-[26px] font-extrabold tracking-[-0.02em] text-ink sm:text-[32px]">{titulo}</h1>
        {descricao && <div className="mt-1 max-w-2xl text-[14px] text-muted">{descricao}</div>}
      </div>
      {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
    </div>
  );
}
