import { useState } from "react";
import { ArrowRight, Eye, ShoppingBag, Store, Wallet, XCircle } from "lucide-react";
import { usePedidos, useRestaurantes } from "../../lib/queries";
import { dataHora, moeda } from "../../lib/format";
import { ATIVOS, METODO, STATUS_PEDIDO } from "../../lib/status";
import type { Pedido, StatusPedido } from "../../lib/types";
import { DataTable, type Coluna, type Ordem } from "../ui/DataTable";
import { FilterDropdown, Pagination, SearchInput, Segmented } from "../ui/Controls";
import { StatusBadge } from "../ui/StatusBadge";
import { IconButton } from "../ui/Button";
import { useAcoesPedido } from "./AcoesPedido";

type FiltroStatus = "" | "andamento" | StatusPedido;

export function TabelaPedidos({ limite = 12, completo = false, buscaInicial = "" }: { limite?: number; completo?: boolean; buscaInicial?: string }) {
  const [status, setStatus] = useState<FiltroStatus>("");
  const [metodo, setMetodo] = useState("");
  const [restaurante, setRestaurante] = useState("");
  const [busca, setBusca] = useState(buscaInicial);
  const [ordem, setOrdem] = useState<Ordem>({ campo: "criado_em", dir: "desc" });
  const [pagina, setPagina] = useState(1);
  const acoes = useAcoesPedido();
  const { data: rest } = useRestaurantes(30);
  const { data, isLoading, isFetching, error, refetch } = usePedidos({
    status, metodo, restaurante_id: restaurante, busca, ordem: ordem.campo, dir: ordem.dir, pagina, limite,
  });
  const c = data?.contagem ?? {};
  const emAndamento = ATIVOS.reduce((a, s) => a + (c[s] ?? 0), 0);
  const reset = <T,>(f: (v: T) => void) => (v: T) => { f(v); setPagina(1); };

  const colunas: Coluna<Pedido>[] = [
    { chave: "id", titulo: "Pedido", ordenavel: true, principal: true, largura: "110px",
      render: (p) => (
        <div className="flex items-center justify-between gap-2 sm:block">
          <span className="font-bold text-green-dark num">#{p.id}</span>
          <span className="sm:hidden"><StatusBadge tipo="pedido" status={p.status} /></span>
        </div>
      ) },
    { chave: "cliente", titulo: "Cliente", ordenavel: true, principal: true,
      render: (p) => <div className="min-w-0"><p className="truncate font-semibold">{p.cliente}</p><p className="truncate text-[12px] text-muted">{p.bairro || "—"}</p></div> },
    { chave: "restaurante", titulo: "Restaurante", ordenavel: true, oculta: "lg", render: (p) => <span className="text-[13px]">{p.restaurante ?? "—"}</span> },
    { chave: "criado_em", titulo: "Data", ordenavel: true, oculta: "md", render: (p) => <span className="whitespace-nowrap text-[13px] text-muted num">{dataHora(p.criado_em)}</span> },
    { chave: "metodo", titulo: "Pagamento", ordenavel: true, oculta: "lg",
      render: (p) => <div className="text-[13px]"><p>{METODO[p.metodo]}</p><p className="text-[11.5px] text-muted">{p.pagamento === "aprovado" ? "aprovado" : p.pagamento}</p></div> },
    { chave: "total", titulo: "Valor", ordenavel: true, alinhar: "right", render: (p) => <span className="font-bold num">{moeda(p.total)}</span> },
    { chave: "status", titulo: "Status", ordenavel: true, somenteTabela: true, render: (p) => <StatusBadge tipo="pedido" status={p.status} /> },
    { chave: "acoes", titulo: "", alinhar: "right", largura: "120px",
      render: (p) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {STATUS_PEDIDO[p.status].acao && (
            <IconButton rotulo={STATUS_PEDIDO[p.status].acao!} onClick={() => acoes.avancar(p)} className="text-green-dark hover:bg-mint-soft"><ArrowRight /></IconButton>
          )}
          <IconButton rotulo="Ver detalhes" onClick={() => acoes.abrirPedido(p.id)}><Eye /></IconButton>
          {ATIVOS.includes(p.status) && <IconButton rotulo="Cancelar pedido" onClick={() => acoes.cancelar(p)} className="hover:bg-danger-bg hover:text-danger"><XCircle /></IconButton>}
        </div>
      ) },
  ];

  return (
    <div>
      <div className={completo ? "flex flex-col gap-3 px-5 pb-4" : "flex flex-col gap-3 px-5 pb-4 lg:flex-row lg:items-center"}>
        <div className="-mx-1 max-w-full overflow-x-auto px-1 pb-0.5">
        <Segmented id={completo ? "ped-st" : "ov-st"} valor={status} onChange={reset(setStatus)} tamanho="sm"
          opcoes={[
            { valor: "", rotulo: "Todos" },
            { valor: "andamento", rotulo: "Em andamento", contagem: completo ? emAndamento : undefined },
            ...(completo
              ? (["novo", "confirmado", "preparo", "em_rota"] as StatusPedido[]).map((s) => ({ valor: s, rotulo: STATUS_PEDIDO[s].rotulo, contagem: c[s] ?? 0 }))
              : []),
            { valor: "entregue", rotulo: "Entregues" },
            { valor: "cancelado", rotulo: "Cancelados" },
          ] as { valor: FiltroStatus; rotulo: string; contagem?: number }[]} />
        </div>
        <div className={completo ? "flex flex-wrap items-center gap-2" : "flex flex-1 flex-wrap items-center gap-2 lg:justify-end"}>
          <FilterDropdown rotulo="Pagamento" icone={<Wallet />} valor={metodo} onChange={reset(setMetodo)}
            opcoes={[{ valor: "", rotulo: "Todos" }, ...Object.entries(METODO).map(([v, r]) => ({ valor: v, rotulo: r }))]} />
          {completo && (
            <FilterDropdown rotulo="Restaurante" icone={<Store />} valor={restaurante} onChange={reset(setRestaurante)}
              opcoes={[{ valor: "", rotulo: "Todos" }, ...(rest?.itens ?? []).map((r) => ({ valor: String(r.id), rotulo: r.nome }))]} />
          )}
          <SearchInput valor={busca} onChange={reset(setBusca)} placeholder="Cliente, bairro, restaurante ou nº" className="w-full sm:w-72" />
        </div>
      </div>
      <DataTable colunas={colunas} linhas={data?.itens} chave={(p) => p.id} carregando={isLoading || isFetching} erro={error} tentar={refetch}
        ordem={ordem} onOrdenar={reset(setOrdem)} onLinha={(p) => acoes.abrirPedido(p.id)}
        vazio={{ titulo: "Nenhum pedido encontrado", texto: "Ajuste a busca ou os filtros.", icone: <ShoppingBag /> }}
        rodape={data && data.total > 0 && <Pagination total={data.total} pagina={data.pagina} limite={data.limite} onChange={setPagina} />} />
    </div>
  );
}
