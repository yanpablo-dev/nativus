import { useLocation } from "react-router-dom";
import { Menu, Plus, Search } from "lucide-react";
import { NotificationCenter } from "./NotificationCenter";
import { Marca } from "./Logo";
import { rotaAtual } from "./navegacao";
import { Button } from "../ui/Button";

/** Barra superior da área de conteúdo: caminho, busca global, novo pedido e notificações. */
export function Topbar({ abrirBusca, abrirMenu, novoPedido }: { abrirBusca: () => void; abrirMenu: () => void; novoPedido: () => void }) {
  const atual = rotaAtual(useLocation().pathname);
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-card print:hidden">
      <div className="flex h-14 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button onClick={abrirMenu} aria-label="Abrir menu" className="-ml-1.5 grid size-8 place-items-center rounded-md text-muted hover:bg-subtle lg:hidden"><Menu className="size-[18px]" /></button>
        <span className="lg:hidden"><Marca /></span>
        {atual && (
          <p className="min-w-0 truncate text-[13px]">
            <span className="hidden text-faint sm:inline">{atual.grupo.grupo}<span className="mx-2 text-line-strong">/</span></span>
            <span className="font-medium text-ink">{atual.item.titulo}</span>
          </p>
        )}
        <div className="flex-1" />
        <button onClick={abrirBusca}
          className="hidden h-8 w-64 items-center gap-2 rounded-md border border-line bg-sidebar pl-2.5 pr-1.5 text-left text-[13px] text-faint transition-colors hover:border-line-strong md:flex">
          <Search className="size-[15px] shrink-0" />
          <span className="flex-1 truncate">Buscar pedido, cliente, produto…</span>
          <kbd className="rounded-[3px] border border-line bg-card px-1 font-sans text-[10.5px] text-muted">Ctrl K</kbd>
        </button>
        <button onClick={abrirBusca} aria-label="Buscar" className="grid size-8 place-items-center rounded-md text-muted hover:bg-subtle md:hidden"><Search className="size-[18px]" /></button>
        <NotificationCenter />
        <Button tamanho="sm" icone={<Plus />} onClick={novoPedido} title="Novo pedido (N)" className="h-8 px-3">
          <span className="hidden sm:inline">Novo pedido</span>
        </Button>
      </div>
    </header>
  );
}

/** Cabeçalho de página: título, descrição e ações. */
export function PageHeader({ titulo, descricao, acoes }: { titulo: React.ReactNode; descricao?: React.ReactNode; acoes?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-[20px] font-semibold leading-7 tracking-[-0.01em]">{titulo}</h1>
        {descricao && <div className="mt-0.5 max-w-2xl text-[13px] text-muted">{descricao}</div>}
      </div>
      {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
    </div>
  );
}
