import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import clsx from "clsx";
import { Check, Download, X } from "lucide-react";
import { api } from "../lib/api";
import { useAcao, usePagamento, usePagamentos } from "../lib/queries";
import { usePeriodo } from "../lib/store";
import { dataHora, moeda, num, tx } from "../lib/format";
import { METODO, STATUS_PAGAMENTO } from "../lib/status";
import type { Metodo, Pagamento, StatusPagamento } from "../lib/types";
import { PageHeader } from "../components/layout/Topbar";
import { BarraProporcao, ChartCard } from "../components/ui/ChartCard";
import { DataTable, type Coluna, type Ordem } from "../components/ui/DataTable";
import { FilterDropdown, Pagination, SearchInput, Segmented } from "../components/ui/Controls";
import { StatusBadge } from "../components/ui/StatusBadge";
import { Button, IconButton } from "../components/ui/Button";
import { MetricCard, MetricStrip } from "../components/ui/MetricCard";
import { ConfirmationModal, Drawer } from "../components/ui/Modal";
import { ErrorState, LoadingSkeleton } from "../components/ui/Feedback";
import { useAcoesPedido } from "../components/pedidos/AcoesPedido";

const MOTIVOS = ["Cartão recusado pela operadora", "Saldo insuficiente", "Suspeita de fraude", "Comprovante PIX não confirmado"];
const PONTO: Record<StatusPagamento, string> = { aprovado: "bg-green", recusado: "bg-danger", estornado: "bg-neutral-dot", pendente: "bg-warning-dot" };

function DetalheTransacao({ id, fechar, recusar, aprovar }: { id: number | null; fechar: () => void; recusar: (g: Pagamento) => void; aprovar: (g: Pagamento) => void }) {
  const { data: g, isLoading, error, refetch } = usePagamento(id);
  const { abrirPedido } = useAcoesPedido();
  const pendente = g && g.status === "pendente" && g.pedido_status !== "cancelado";
  return (
    <Drawer aberto={!!id} fechar={fechar}
      titulo={<div className="flex items-center gap-3"><h2 className="text-[16px] font-semibold num">{id ? tx(id) : ""}</h2>{g && <StatusBadge tipo="pagamento" status={g.status} variante="etiqueta" />}</div>}
      subtitulo={g && `Criada em ${dataHora(g.criado_em)}`}
      rodape={pendente && <>
        <Button variante="danger" icone={<X />} onClick={() => recusar(g)}>Recusar</Button>
        <Button icone={<Check />} onClick={() => aprovar(g)}>Aprovar pagamento</Button>
      </>}>
      {error ? <ErrorState erro={error} tentar={refetch} /> : isLoading || !g ? <LoadingSkeleton linhas={8} /> : (
        <div className="space-y-7">
          <div className="border-b border-line pb-5">
            <p className="text-[12px] text-muted">Valor · {METODO[g.metodo]}</p>
            <p className="text-[28px] font-semibold leading-9 tracking-[-0.01em] num">{moeda(g.valor)}</p>
          </div>
          {g.motivo_recusa && (
            <div className="border-l-2 border-danger bg-danger-bg px-4 py-3">
              <p className="text-[12px] font-medium text-danger">Motivo da recusa</p>
              <p className="text-[13px]">{g.motivo_recusa}</p>
            </div>
          )}
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-[13px]">
            <div><dt className="text-[12px] text-muted">Cliente</dt><dd className="font-medium">{g.cliente}</dd><dd className="text-muted">{g.telefone || "—"}</dd></div>
            <div><dt className="text-[12px] text-muted">Restaurante</dt><dd className="font-medium">{g.restaurante ?? "—"}</dd></div>
            <div><dt className="text-[12px] text-muted">Pedido relacionado</dt>
              <dd><button onClick={() => { fechar(); abrirPedido(g.pedido_id); }} className="font-medium text-green-dark hover:underline num">#{g.pedido_id}</button></dd>
              <dd className="mt-0.5"><StatusBadge tipo="pedido" status={g.pedido_status} /></dd></div>
            <div><dt className="text-[12px] text-muted">Última atualização</dt><dd className="font-medium num">{dataHora(g.atualizado_em)}</dd></div>
          </dl>
          <section>
            <h3 className="mb-3 text-[13px] font-semibold">Histórico da transação</h3>
            <ol className="relative space-y-3.5 pl-6">
              <span className="absolute bottom-2 left-[5px] top-2 w-px bg-line" />
              {g.historico.map((h, i) => (
                <li key={i} className="relative">
                  <span className={clsx("absolute -left-6 top-[5px] size-[11px] rounded-full border-2 border-card", PONTO[h.status])} />
                  <div className="flex items-baseline justify-between gap-4">
                    <p className="text-[13px] font-medium">{STATUS_PAGAMENTO[h.status].rotulo}</p>
                    <p className="text-[12.5px] text-muted num">{dataHora(h.criado_em)}</p>
                  </div>
                  {h.motivo && <p className="text-[12.5px] text-muted">{h.motivo}</p>}
                </li>
              ))}
              {!g.historico.length && <li className="text-[13px] text-muted">Sem histórico registrado para esta transação.</li>}
            </ol>
          </section>
        </div>
      )}
    </Drawer>
  );
}

export default function Pagamentos() {
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState<"" | StatusPagamento>("");
  const [metodo, setMetodo] = useState("");
  const [busca, setBusca] = useState("");
  const [ordem, setOrdem] = useState<Ordem>({ campo: "criado_em", dir: "desc" });
  const [pagina, setPagina] = useState(1);
  const [aberto, setAberto] = useState<number | null>(null);
  const [recusando, setRecusando] = useState<Pagamento | null>(null);
  const [dias] = usePeriodo();
  const { data, isLoading, isFetching, error, refetch } = usePagamentos({ status, metodo, busca, ordem: ordem.campo, dir: ordem.dir, pagina, limite: 15 });
  const aprovar = useAcao((g: Pagamento) => api.post(`/api/pagamentos/${g.id}/aprovar`), (_, g) => `${tx(g.id)} aprovado`);
  const recusar = useAcao(({ g, motivo }: { g: Pagamento; motivo: string }) => api.post(`/api/pagamentos/${g.id}/recusar`, { motivo }),
    (_, a) => `${tx(a.g.id)} recusado · pedido #${a.g.pedido_id} cancelado`);

  useEffect(() => {
    const id = Number(params.get("id"));
    if (id) { setAberto(id); params.delete("id"); setParams(params, { replace: true }); }
  }, [params, setParams]);

  const r = data?.resumo ?? {};
  const v = (s: StatusPagamento) => r[s] ?? { qtd: 0, valor: 0 };
  const reset = <T,>(f: (v: T) => void) => (x: T) => { f(x); setPagina(1); };
  const filtrar = (s: StatusPagamento) => { setStatus(status === s ? "" : s); setPagina(1); };
  const totMetodos = Object.values(data?.metodos ?? {}).reduce((a, x) => a + (x?.valor ?? 0), 0);

  const colunas: Coluna<Pagamento>[] = [
    { chave: "id", titulo: "Transação", ordenavel: true, principal: true,
      render: (g) => <div className="flex items-center justify-between gap-2"><span className="font-medium num">{tx(g.id)}</span><span className="sm:hidden"><StatusBadge tipo="pagamento" status={g.status} /></span></div> },
    { chave: "cliente", titulo: "Cliente", ordenavel: true, render: (g) => <span className="font-medium">{g.cliente}</span> },
    { chave: "pedido", titulo: "Pedido", oculta: "md", render: (g) => <span className="text-muted num">#{g.pedido_id}</span> },
    { chave: "metodo", titulo: "Método", ordenavel: true, render: (g) => METODO[g.metodo] },
    { chave: "status", titulo: "Status", ordenavel: true, somenteTabela: true,
      render: (g) => <div><StatusBadge tipo="pagamento" status={g.status} />{g.motivo_recusa && <p className="mt-0.5 max-w-[200px] truncate pl-[15px] text-[12px] text-muted" title={g.motivo_recusa}>{g.motivo_recusa}</p>}</div> },
    { chave: "criado_em", titulo: "Data", ordenavel: true, oculta: "lg", render: (g) => <span className="text-muted num">{dataHora(g.criado_em)}</span> },
    { chave: "valor", titulo: "Valor", ordenavel: true, alinhar: "right", render: (g) => <span className="font-medium num">{moeda(g.valor)}</span> },
    { chave: "acoes", titulo: "", alinhar: "right", largura: "84px",
      render: (g) => (
        <div className="flex justify-end gap-0.5" onClick={(e) => e.stopPropagation()}>
          {g.status === "pendente" && g.pedido_status !== "cancelado" && <>
            <IconButton rotulo="Aprovar" onClick={() => aprovar.mutate(g)} className="text-green-dark hover:bg-mint-soft hover:text-green-dark"><Check /></IconButton>
            <IconButton rotulo="Recusar" onClick={() => setRecusando(g)} className="hover:bg-danger-bg hover:text-danger"><X /></IconButton>
          </>}
        </div>
      ) },
  ];

  return (
    <div className="space-y-6">
      <PageHeader titulo="Pagamentos" descricao="Transações de todos os pedidos, com histórico e motivo de recusa."
        acoes={<Button variante="outline" icone={<Download />} onClick={() => { window.location.href = `/api/relatorios/pagamentos.csv?dias=${dias}`; }}>Exportar CSV ({dias} dias)</Button>} />

      <MetricStrip>
        {([["aprovado", "Recebido"], ["pendente", "Pendente"], ["recusado", "Recusado"], ["estornado", "Estornado"]] as [StatusPagamento, string][]).map(([s, rot]) => (
          <MetricCard key={s} rotulo={rot} valor={moeda(v(s).valor)} carregando={isLoading} ativo={status === s} onClick={() => filtrar(s)}
            comparacao={<>{num(v(s).qtd)} transação(ões){status === s ? " · filtro ativo" : ""}</>} />
        ))}
      </MetricStrip>

      <ChartCard titulo="Aprovado por método" subtitulo="Clique para filtrar a lista" corpo="p-0">
        <div className="grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {(["pix", "cartao", "dinheiro"] as Metodo[]).map((m) => {
            const d = data?.metodos[m] ?? { qtd: 0, valor: 0 };
            return (
              <button key={m} onClick={() => reset(setMetodo)(metodo === m ? "" : m)}
                className={clsx("px-5 py-3.5 text-left transition-colors", metodo === m ? "bg-mint-soft" : "hover:bg-[#F8F9F7]")}>
                <span className="flex items-baseline justify-between text-[13px]"><span className="font-medium">{METODO[m]}</span><span className="text-muted num">{totMetodos ? Math.round((d.valor / totMetodos) * 100) : 0}%</span></span>
                <BarraProporcao valor={d.valor} maximo={totMetodos} className="mt-2" />
                <span className="mt-1.5 block text-[12px] text-muted num">{moeda(d.valor)} · {num(d.qtd)} transações</span>
              </button>
            );
          })}
        </div>
      </ChartCard>

      <ChartCard corpo="p-0 pt-4">
        <div className="flex flex-col gap-3 px-5 pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="-mx-1 max-w-full overflow-x-auto px-1">
            <Segmented id="pag-st" tamanho="sm" valor={status} onChange={reset(setStatus)}
              opcoes={[{ valor: "", rotulo: "Todas" }, ...(["pendente", "aprovado", "recusado", "estornado"] as StatusPagamento[]).map((s) => ({ valor: s, rotulo: STATUS_PAGAMENTO[s].rotulo + "s", contagem: r[s]?.qtd ?? 0 }))]} />
          </div>
          <div className="flex flex-wrap gap-2">
            <FilterDropdown rotulo="Método" valor={metodo} onChange={reset(setMetodo)}
              opcoes={[{ valor: "", rotulo: "Todos" }, ...Object.entries(METODO).map(([k, l]) => ({ valor: k, rotulo: l }))]} />
            <SearchInput valor={busca} onChange={reset(setBusca)} placeholder="Cliente, TX-000123 ou nº do pedido" className="w-full sm:w-72" />
          </div>
        </div>
        <div className="border-t border-line">
          <DataTable colunas={colunas} linhas={data?.itens} chave={(g) => g.id} carregando={isLoading || isFetching} erro={error} tentar={refetch}
            ordem={ordem} onOrdenar={reset(setOrdem)} onLinha={(g) => setAberto(g.id)}
            vazio={{ titulo: "Nenhuma transação encontrada", texto: "Ajuste os filtros ou a busca." }}
            rodape={data && data.total > 0 && <Pagination total={data.total} pagina={data.pagina} limite={data.limite} onChange={setPagina} />} />
        </div>
      </ChartCard>
      <p className="-mt-3 text-[12px] text-faint">Aprovar e recusar só valem para pagamentos pendentes. Recusar cancela o pedido e devolve os itens ao estoque.</p>

      <DetalheTransacao id={aberto} fechar={() => setAberto(null)} aprovar={(g) => aprovar.mutate(g)} recusar={setRecusando} />
      <ConfirmationModal aberto={!!recusando} fechar={() => setRecusando(null)} perigo rotulo="Recusar pagamento" carregando={recusar.isPending}
        titulo={`Recusar ${recusando ? tx(recusando.id) : ""}?`}
        texto={recusando && <>O pedido <b className="font-medium text-ink">#{recusando.pedido_id}</b> de {recusando.cliente} ({moeda(recusando.valor)}) será cancelado e os itens voltam ao estoque.</>}
        pedirMotivo="Motivo da recusa" motivoSugestoes={MOTIVOS}
        confirmar={(motivo) => recusando && recusar.mutate({ g: recusando, motivo }, { onSuccess: () => setRecusando(null) })} />
    </div>
  );
}
