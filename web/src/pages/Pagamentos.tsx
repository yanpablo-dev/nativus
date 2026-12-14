import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import clsx from "clsx";
import { AlertOctagon, Banknote, Check, CircleDollarSign, Clock3, CreditCard, Download, Eye, QrCode, RotateCcw, ShoppingBag, Wallet, X } from "lucide-react";
import { api } from "../lib/api";
import { useAcao, usePagamento, usePagamentos } from "../lib/queries";
import { usePeriodo } from "../lib/store";
import { dataHora, moeda, num, tx } from "../lib/format";
import { METODO, STATUS_PAGAMENTO } from "../lib/status";
import type { Metodo, Pagamento, StatusPagamento } from "../lib/types";
import { PageHeader } from "../components/layout/Topbar";
import { ChartCard } from "../components/ui/ChartCard";
import { DataTable, type Coluna, type Ordem } from "../components/ui/DataTable";
import { FilterDropdown, Pagination, SearchInput, Segmented } from "../components/ui/Controls";
import { StatusBadge } from "../components/ui/StatusBadge";
import { Button, IconButton } from "../components/ui/Button";
import { ConfirmationModal, Drawer } from "../components/ui/Modal";
import { ErrorState, LoadingSkeleton } from "../components/ui/Feedback";
import { useAcoesPedido } from "../components/pedidos/AcoesPedido";
import { motion } from "framer-motion";

const ICONE_METODO: Record<Metodo, React.ReactNode> = { pix: <QrCode />, cartao: <CreditCard />, dinheiro: <Banknote /> };
const MOTIVOS = ["Cartão recusado pela operadora", "Saldo insuficiente", "Suspeita de fraude", "Comprovante PIX não confirmado"];

function Indicador({ titulo, valor, qtd, icone, tom, ativo, onClick, indice }: {
  titulo: string; valor: number; qtd: number; icone: React.ReactNode; tom: string; ativo: boolean; onClick: () => void; indice: number;
}) {
  return (
    <motion.button initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: indice * 0.06 }} whileHover={{ y: -2 }}
      onClick={onClick} className={clsx("card flex items-start gap-4 p-5 text-left transition-shadow hover:shadow-md", ativo && "ring-2 ring-mint")}>
      <span className={clsx("grid size-11 shrink-0 place-items-center rounded-lg [&_svg]:size-5", tom)}>{icone}</span>
      <span className="min-w-0">
        <span className="block text-[13px] font-medium text-muted">{titulo}</span>
        <span className="block text-[22px] font-extrabold tracking-tight num">{moeda(valor)}</span>
        <span className="block text-[12px] text-faint num">{num(qtd)} transação(ões)</span>
      </span>
    </motion.button>
  );
}

function DetalheTransacao({ id, fechar, recusar, aprovar }: { id: number | null; fechar: () => void; recusar: (g: Pagamento) => void; aprovar: (g: Pagamento) => void }) {
  const { data: g, isLoading, error, refetch } = usePagamento(id);
  const { abrirPedido } = useAcoesPedido();
  const pendente = g && g.status === "pendente" && g.pedido_status !== "cancelado";
  return (
    <Drawer aberto={!!id} fechar={fechar}
      titulo={<div className="flex items-center gap-3"><h2 className="text-[18px] font-bold num">{id ? tx(id) : ""}</h2>{g && <StatusBadge tipo="pagamento" status={g.status} />}</div>}
      subtitulo={g && `Criada em ${dataHora(g.criado_em)}`}
      rodape={pendente && <>
        <Button variante="danger" icone={<X />} onClick={() => recusar(g)}>Recusar</Button>
        <Button icone={<Check />} onClick={() => aprovar(g)}>Aprovar pagamento</Button>
      </>}>
      {error ? <ErrorState erro={error} tentar={refetch} /> : isLoading || !g ? <LoadingSkeleton linhas={8} /> : (
        <div className="space-y-6">
          <div className="rounded-xl bg-gradient-to-br from-mint-soft to-card p-5 ring-1 ring-mint-line">
            <p className="text-[12.5px] text-muted">Valor</p>
            <p className="text-[30px] font-extrabold tracking-tight num">{moeda(g.valor)}</p>
            <p className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-green-dark [&_svg]:size-4">{ICONE_METODO[g.metodo]}{METODO[g.metodo]}</p>
          </div>
          {g.motivo_recusa && (
            <div className="flex gap-3 rounded-lg border border-danger/20 bg-danger-bg p-4">
              <AlertOctagon className="size-5 shrink-0 text-danger" />
              <div><p className="text-[13px] font-semibold text-danger">Motivo da recusa</p><p className="text-[13px] text-ink">{g.motivo_recusa}</p></div>
            </div>
          )}
          <dl className="grid grid-cols-2 gap-4 text-[13px]">
            <div><dt className="text-faint">Cliente</dt><dd className="font-semibold">{g.cliente}</dd><dd className="text-muted">{g.telefone || "—"}</dd></div>
            <div><dt className="text-faint">Restaurante</dt><dd className="font-semibold">{g.restaurante ?? "—"}</dd></div>
            <div><dt className="text-faint">Pedido relacionado</dt>
              <dd><button onClick={() => { fechar(); abrirPedido(g.pedido_id); }} className="inline-flex items-center gap-1 font-semibold text-green-dark hover:underline"><ShoppingBag className="size-3.5" />#{g.pedido_id}</button></dd>
              <dd><StatusBadge tipo="pedido" status={g.pedido_status} /></dd></div>
            <div><dt className="text-faint">Última atualização</dt><dd className="font-semibold num">{dataHora(g.atualizado_em)}</dd></div>
          </dl>
          <section>
            <h3 className="label-caps mb-3">Histórico da transação</h3>
            <ol className="relative space-y-4 pl-7">
              <span className="absolute bottom-2 left-[9px] top-2 w-px bg-line" />
              {g.historico.map((h, i) => (
                <li key={i} className="relative">
                  <span className={clsx("absolute -left-7 top-0.5 size-[19px] rounded-full ring-4 ring-card",
                    { aprovado: "bg-green", recusado: "bg-danger", estornado: "bg-neutral-dot", pendente: "bg-warning-dot" }[h.status])} />
                  <p className="text-[13.5px] font-semibold">{STATUS_PAGAMENTO[h.status].rotulo}</p>
                  {h.motivo && <p className="text-[12.5px] text-ink">{h.motivo}</p>}
                  <p className="text-[12px] text-muted num">{dataHora(h.criado_em)}</p>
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

  const colunas: Coluna<Pagamento>[] = [
    { chave: "id", titulo: "Transação", ordenavel: true, principal: true,
      render: (g) => <div className="flex items-center justify-between gap-2"><span className="font-bold text-green-dark num">{tx(g.id)}</span><span className="sm:hidden"><StatusBadge tipo="pagamento" status={g.status} /></span></div> },
    { chave: "cliente", titulo: "Cliente", ordenavel: true, render: (g) => <span className="font-semibold">{g.cliente}</span> },
    { chave: "pedido", titulo: "Pedido", oculta: "md", render: (g) => <span className="text-muted num">#{g.pedido_id}</span> },
    { chave: "metodo", titulo: "Método", ordenavel: true,
      render: (g) => <span className="inline-flex items-center gap-1.5 text-[13px] [&_svg]:size-3.5 [&_svg]:text-muted">{ICONE_METODO[g.metodo]}{METODO[g.metodo]}</span> },
    { chave: "status", titulo: "Status", ordenavel: true, somenteTabela: true,
      render: (g) => <div><StatusBadge tipo="pagamento" status={g.status} />{g.motivo_recusa && <p className="mt-1 max-w-[180px] truncate text-[11px] text-danger" title={g.motivo_recusa}>{g.motivo_recusa}</p>}</div> },
    { chave: "criado_em", titulo: "Data", ordenavel: true, oculta: "lg", render: (g) => <span className="text-[13px] text-muted num">{dataHora(g.criado_em)}</span> },
    { chave: "valor", titulo: "Valor", ordenavel: true, alinhar: "right", render: (g) => <span className="font-bold num">{moeda(g.valor)}</span> },
    { chave: "acoes", titulo: "", alinhar: "right",
      render: (g) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {g.status === "pendente" && g.pedido_status !== "cancelado" && <>
            <IconButton rotulo="Aprovar" onClick={() => aprovar.mutate(g)} className="text-green-dark hover:bg-mint-soft"><Check /></IconButton>
            <IconButton rotulo="Recusar" onClick={() => setRecusando(g)} className="hover:bg-danger-bg hover:text-danger"><X /></IconButton>
          </>}
          <IconButton rotulo="Ver transação" onClick={() => setAberto(g.id)}><Eye /></IconButton>
        </div>
      ) },
  ];

  return (
    <div>
      <PageHeader titulo="Pagamentos" descricao="Transações de todos os pedidos, com histórico e motivo de recusa."
        acoes={<Button variante="outline" icone={<Download />} onClick={() => { window.location.href = `/api/relatorios/pagamentos.csv?dias=${dias}`; }}>Exportar {dias} dias</Button>} />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador indice={0} titulo="Total recebido" valor={v("aprovado").valor} qtd={v("aprovado").qtd} icone={<CircleDollarSign />} tom="bg-mint-soft text-green-dark" ativo={status === "aprovado"} onClick={() => filtrar("aprovado")} />
        <Indicador indice={1} titulo="Pagamentos pendentes" valor={v("pendente").valor} qtd={v("pendente").qtd} icone={<Clock3 />} tom="bg-warning-bg text-warning" ativo={status === "pendente"} onClick={() => filtrar("pendente")} />
        <Indicador indice={2} titulo="Pagamentos recusados" valor={v("recusado").valor} qtd={v("recusado").qtd} icone={<AlertOctagon />} tom="bg-danger-bg text-danger" ativo={status === "recusado"} onClick={() => filtrar("recusado")} />
        <Indicador indice={3} titulo="Estornos realizados" valor={v("estornado").valor} qtd={v("estornado").qtd} icone={<RotateCcw />} tom="bg-neutral-bg text-neutral" ativo={status === "estornado"} onClick={() => filtrar("estornado")} />
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {(["pix", "cartao", "dinheiro"] as Metodo[]).map((m) => {
          const d = data?.metodos[m] ?? { qtd: 0, valor: 0 };
          const tot = Object.values(data?.metodos ?? {}).reduce((a, x) => a + (x?.valor ?? 0), 0);
          return (
            <button key={m} onClick={() => reset(setMetodo)(metodo === m ? "" : m)}
              className={clsx("card flex items-center gap-3 px-4 py-3 text-left transition-colors hover:border-mint-line", metodo === m && "border-mint-line bg-mint-soft/60")}>
              <span className="grid size-9 place-items-center rounded-md bg-subtle text-forest [&_svg]:size-4">{ICONE_METODO[m]}</span>
              <span className="min-w-0 flex-1">
                <span className="flex justify-between text-[13px]"><b>{METODO[m]}</b><span className="text-muted num">{tot ? Math.round((d.valor / tot) * 100) : 0}%</span></span>
                <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-subtle"><span className="block h-full rounded-full bg-green" style={{ width: `${tot ? (d.valor / tot) * 100 : 0}%` }} /></span>
                <span className="mt-1 block text-[11.5px] text-muted num">{moeda(d.valor)} aprovados · {num(d.qtd)}</span>
              </span>
            </button>
          );
        })}
      </div>

      <ChartCard corpo="p-0" titulo="Transações" subtitulo="Aprovar e recusar só valem para pagamentos pendentes">
        <div className="flex flex-col gap-3 px-5 pb-4 lg:flex-row lg:items-center">
          <div className="-mx-1 max-w-full overflow-x-auto px-1 pb-0.5">
            <Segmented id="pag-st" tamanho="sm" valor={status} onChange={reset(setStatus)}
              opcoes={[{ valor: "", rotulo: "Todos" }, ...(["pendente", "aprovado", "recusado", "estornado"] as StatusPagamento[]).map((s) => ({ valor: s, rotulo: STATUS_PAGAMENTO[s].rotulo + "s", contagem: r[s]?.qtd ?? 0 }))]} />
          </div>
          <div className="flex flex-1 flex-wrap gap-2 lg:justify-end">
            <FilterDropdown rotulo="Método" icone={<Wallet />} valor={metodo} onChange={reset(setMetodo)}
              opcoes={[{ valor: "", rotulo: "Todos" }, ...Object.entries(METODO).map(([k, l]) => ({ valor: k, rotulo: l }))]} />
            <SearchInput valor={busca} onChange={reset(setBusca)} placeholder="Cliente, TX-000123 ou nº do pedido" className="w-full sm:w-72" />
          </div>
        </div>
        <DataTable colunas={colunas} linhas={data?.itens} chave={(g) => g.id} carregando={isLoading || isFetching} erro={error} tentar={refetch}
          ordem={ordem} onOrdenar={reset(setOrdem)} onLinha={(g) => setAberto(g.id)}
          vazio={{ titulo: "Nenhuma transação encontrada", texto: "Ajuste os filtros ou a busca.", icone: <CreditCard /> }}
          rodape={data && data.total > 0 && <Pagination total={data.total} pagina={data.pagina} limite={data.limite} onChange={setPagina} />} />
      </ChartCard>

      <DetalheTransacao id={aberto} fechar={() => setAberto(null)} aprovar={(g) => aprovar.mutate(g)} recusar={setRecusando} />
      <ConfirmationModal aberto={!!recusando} fechar={() => setRecusando(null)} perigo rotulo="Recusar pagamento" carregando={recusar.isPending}
        titulo={`Recusar ${recusando ? tx(recusando.id) : ""}?`}
        texto={recusando && <>O pedido <b className="text-ink">#{recusando.pedido_id}</b> de {recusando.cliente} ({moeda(recusando.valor)}) será cancelado e os itens voltam ao estoque.</>}
        pedirMotivo="Motivo da recusa" motivoSugestoes={MOTIVOS}
        confirmar={(motivo) => recusando && recusar.mutate({ g: recusando, motivo }, { onSuccess: () => setRecusando(null) })} />
    </div>
  );
}
