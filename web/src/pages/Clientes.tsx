import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Users } from "lucide-react";
import { useClientes, usePedidos } from "../lib/queries";
import { dataHora, iniciais, moeda, num } from "../lib/format";
import type { Cliente } from "../lib/types";
import { PageHeader } from "../components/layout/Topbar";
import { ChartCard } from "../components/ui/ChartCard";
import { DataTable, type Coluna, type Ordem } from "../components/ui/DataTable";
import { Pagination, SearchInput } from "../components/ui/Controls";
import { Drawer } from "../components/ui/Modal";
import { StatusBadge } from "../components/ui/StatusBadge";
import { LoadingSkeleton } from "../components/ui/Feedback";
import { useAcoesPedido } from "../components/pedidos/AcoesPedido";

function DetalheCliente({ c, fechar }: { c: Cliente | null; fechar: () => void }) {
  const { data, isLoading } = usePedidos({ cliente_id: c?.id, limite: 20 });
  const { abrirPedido } = useAcoesPedido();
  return (
    <Drawer aberto={!!c} fechar={fechar} titulo={c?.nome ?? ""} subtitulo={c && `${c.bairro || "Sem bairro"} · ${c.telefone || "sem telefone"}`}>
      {c && (
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-3">
            {[["Pedidos", num(c.pedidos)], ["Total gasto", moeda(c.gasto)], ["Ticket", moeda(c.pedidos ? c.gasto / c.pedidos : 0)]].map(([l, v]) => (
              <div key={l} className="rounded-lg border border-line p-3"><p className="text-[11.5px] text-muted">{l}</p><p className="font-bold num">{v}</p></div>
            ))}
          </div>
          <section>
            <h3 className="label-caps mb-2">Últimos pedidos</h3>
            {isLoading ? <LoadingSkeleton linhas={5} altura="h-12" /> : (
              <ul className="divide-y divide-line rounded-lg border border-line">
                {data?.itens.map((p) => (
                  <li key={p.id}>
                    <button onClick={() => { fechar(); abrirPedido(p.id); }} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-subtle">
                      <span className="font-bold text-green-dark num">#{p.id}</span>
                      <span className="min-w-0 flex-1"><span className="block truncate text-[13px]">{p.restaurante}</span><span className="text-[11.5px] text-muted num">{dataHora(p.criado_em)}</span></span>
                      <span className="text-right"><span className="block font-semibold num">{moeda(p.total)}</span><StatusBadge tipo="pedido" status={p.status} /></span>
                    </button>
                  </li>
                ))}
                {!data?.itens.length && <li className="p-4 text-center text-[13px] text-muted">Nenhum pedido.</li>}
              </ul>
            )}
          </section>
        </div>
      )}
    </Drawer>
  );
}

export default function Clientes() {
  const [params] = useSearchParams();
  const [busca, setBusca] = useState(params.get("busca") ?? "");
  const [ordem, setOrdem] = useState<Ordem>({ campo: "gasto", dir: "desc" });
  const [pagina, setPagina] = useState(1);
  const [aberto, setAberto] = useState<Cliente | null>(null);
  const { data, isLoading, isFetching, error, refetch } = useClientes({ busca, ordem: ordem.campo, dir: ordem.dir, pagina, limite: 15 });

  const colunas: Coluna<Cliente>[] = [
    { chave: "nome", titulo: "Cliente", ordenavel: true, principal: true,
      render: (c) => (
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-mint-soft text-[12px] font-bold text-green-dark">{iniciais(c.nome)}</span>
          <div className="min-w-0"><p className="truncate font-semibold">{c.nome}</p><p className="truncate text-[12px] text-muted">{c.telefone || "sem telefone"}</p></div>
        </div>
      ) },
    { chave: "bairro", titulo: "Bairro", oculta: "md", render: (c) => c.bairro || "—" },
    { chave: "pedidos", titulo: "Pedidos", ordenavel: true, alinhar: "right", render: (c) => <span className="num">{num(c.pedidos)}</span> },
    { chave: "gasto", titulo: "Total gasto", ordenavel: true, alinhar: "right", render: (c) => <span className="font-bold num">{moeda(c.gasto)}</span> },
    { chave: "ultimo", titulo: "Último pedido", ordenavel: true, oculta: "lg", render: (c) => <span className="text-muted num">{c.ultimo ? dataHora(c.ultimo) : "nunca"}</span> },
  ];

  return (
    <div>
      <PageHeader titulo="Clientes" descricao="Base de clientes com histórico de pedidos e valor gasto (pedidos entregues)." />
      <ChartCard corpo="p-0" titulo={`${num(data?.total ?? 0)} clientes`} subtitulo="Clique para ver o histórico"
        acoes={<SearchInput valor={busca} onChange={(v) => { setBusca(v); setPagina(1); }} placeholder="Nome, bairro ou telefone" className="w-full sm:w-72" />}>
        <DataTable colunas={colunas} linhas={data?.itens} chave={(c) => c.id} carregando={isLoading || isFetching} erro={error} tentar={refetch}
          ordem={ordem} onOrdenar={(o) => { setOrdem(o); setPagina(1); }} onLinha={setAberto}
          vazio={{ titulo: "Nenhum cliente encontrado", icone: <Users /> }}
          rodape={data && data.total > 0 && <Pagination total={data.total} pagina={data.pagina} limite={data.limite} onChange={setPagina} />} />
      </ChartCard>
      <DetalheCliente c={aberto} fechar={() => setAberto(null)} />
    </div>
  );
}
