import { useEffect, useState } from "react";
import clsx from "clsx";
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, Boxes, History, PackageX, SlidersHorizontal } from "lucide-react";
import { api } from "../lib/api";
import { useAcao, useMovimentos, useProdutos } from "../lib/queries";
import { dataHora, dec, num } from "../lib/format";
import type { Movimento, Produto } from "../lib/types";
import { PageHeader } from "../components/layout/Topbar";
import { MetricCard } from "../components/ui/MetricCard";
import { ChartCard } from "../components/ui/ChartCard";
import { DataTable, type Coluna } from "../components/ui/DataTable";
import { Field, Pagination, SearchInput, Segmented } from "../components/ui/Controls";
import { Button } from "../components/ui/Button";
import { Modal } from "../components/ui/Modal";
import { Badge } from "../components/ui/StatusBadge";

type Tipo = "entrada" | "saida" | "ajuste";

function Movimentar({ p, fechar }: { p: Produto | null; fechar: () => void }) {
  const [tipo, setTipo] = useState<Tipo>("entrada");
  const [qtd, setQtd] = useState("");
  const [motivo, setMotivo] = useState("");
  useEffect(() => { if (p) { setTipo("entrada"); setQtd(""); setMotivo(""); } }, [p]);
  const salvar = useAcao(() => api.post<Produto>(`/api/estoque/${p!.id}/movimento`, { tipo, qtd, motivo }), (r) => `${r.nome}: saldo ${r.estoque}`);
  const n = Number(qtd) || 0;
  const novo = p ? (tipo === "entrada" ? p.estoque + n : tipo === "saida" ? p.estoque - n : n) : 0;
  return (
    <Modal aberto={!!p} fechar={fechar} largura="max-w-md" titulo={`Movimentar · ${p?.nome ?? ""}`} subtitulo={p && `Saldo atual: ${p.estoque} · mínimo ${p.estoque_minimo}`}
      rodape={<><Button variante="outline" onClick={fechar}>Cancelar</Button><Button disabled={qtd === "" || novo < 0} carregando={salvar.isPending} onClick={() => salvar.mutate(undefined, { onSuccess: fechar })}>Registrar</Button></>}>
      <div className="grid gap-4">
        <Segmented id="mov-tipo" valor={tipo} onChange={setTipo} opcoes={[
          { valor: "entrada", rotulo: <><ArrowDownLeft className="size-3.5" />Entrada</> },
          { valor: "saida", rotulo: <><ArrowUpRight className="size-3.5" />Saída</> },
          { valor: "ajuste", rotulo: <><SlidersHorizontal className="size-3.5" />Inventário</> },
        ]} />
        <Field rotulo={tipo === "ajuste" ? "Saldo contado" : "Quantidade"}>
          <input className="input" inputMode="numeric" autoFocus value={qtd} onChange={(e) => setQtd(e.target.value.replace(/\D/g, ""))} />
        </Field>
        <Field rotulo="Motivo"><input className="input" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder={tipo === "entrada" ? "Compra, produção…" : tipo === "saida" ? "Perda, consumo interno…" : "Contagem física"} /></Field>
        <div className={clsx("rounded-lg p-3 text-[13px]", novo < 0 ? "bg-danger-bg text-danger" : "bg-mint-soft text-green-dark")}>
          Saldo após o registro: <b className="num">{num(novo)}</b>{novo < 0 && " — saldo não pode ficar negativo"}
        </div>
      </div>
    </Modal>
  );
}

export default function Estoque() {
  const [filtro, setFiltro] = useState<"" | "baixo">("");
  const [busca, setBusca] = useState("");
  const [movendo, setMovendo] = useState<Produto | null>(null);
  const [historico, setHistorico] = useState<number | "">("");
  const [pagina, setPagina] = useState(1);
  const { data: todos } = useProdutos({ dias: 30 });
  const { data, isLoading, isFetching, error, refetch } = useProdutos({ estoque: filtro, busca, dias: 30 });
  const { data: movs, isLoading: carregandoMov } = useMovimentos({ produto_id: historico, pagina, limite: 12 });

  const itens = todos?.itens ?? [];
  const baixos = itens.filter((p) => p.situacao === "baixo").length;
  const zerados = itens.filter((p) => p.situacao === "zerado").length;
  const unidades = itens.reduce((a, p) => a + p.estoque, 0);

  const colunas: Coluna<Produto>[] = [
    { chave: "nome", titulo: "Produto", principal: true, render: (p) => <div><p className="font-semibold">{p.nome}</p><p className="text-[12px] text-muted">{p.restaurante}</p></div> },
    { chave: "saldo", titulo: "Saldo", alinhar: "right", render: (p) => <span className="text-[15px] font-extrabold num">{num(p.estoque)}</span> },
    { chave: "nivel", titulo: "Nível", oculta: "md",
      render: (p) => {
        const ref = Math.max(p.estoque_minimo * 4, p.estoque, 1);
        return (
          <div className="w-36">
            <div className="relative h-2 overflow-hidden rounded-full bg-subtle">
              <div className={clsx("h-full rounded-full", p.situacao === "ok" ? "bg-green" : p.situacao === "baixo" ? "bg-warning-dot" : "bg-danger-dot")} style={{ width: `${(p.estoque / ref) * 100}%` }} />
              <span className="absolute top-0 h-full w-0.5 bg-ink/40" style={{ left: `${(p.estoque_minimo / ref) * 100}%` }} title={`Mínimo ${p.estoque_minimo}`} />
            </div>
            <p className="mt-1 text-[11px] text-faint">mínimo {p.estoque_minimo}</p>
          </div>
        );
      } },
    { chave: "cobertura", titulo: "Cobertura", alinhar: "right", oculta: "lg", render: (p) => <span className="text-muted num">{p.cobertura_dias !== null ? `${dec(p.cobertura_dias)} dias` : "—"}</span> },
    { chave: "situacao", titulo: "Situação", render: (p) => ({ ok: <Badge tom="success">Normal</Badge>, baixo: <Badge tom="warning">Baixo</Badge>, zerado: <Badge tom="danger">Zerado</Badge> })[p.situacao] },
    { chave: "acoes", titulo: "", alinhar: "right",
      render: (p) => (
        <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button variante="ghost" tamanho="sm" icone={<History />} onClick={() => { setHistorico(p.id); setPagina(1); }}>Histórico</Button>
          <Button variante="secondary" tamanho="sm" onClick={() => setMovendo(p)}>Movimentar</Button>
        </div>
      ) },
  ];

  const colMov: Coluna<Movimento>[] = [
    { chave: "data", titulo: "Data", principal: true, render: (m) => <span className="text-muted num">{dataHora(m.criado_em)}</span> },
    { chave: "produto", titulo: "Produto", render: (m) => <span className="font-semibold">{m.produto}</span> },
    { chave: "tipo", titulo: "Tipo", render: (m) => <Badge tom={m.qtd > 0 ? "success" : m.tipo === "saida" ? "warning" : "neutral"}>{{ entrada: "Entrada", saida: "Saída", ajuste: "Inventário", estorno: "Devolução" }[m.tipo] ?? m.tipo}</Badge> },
    { chave: "qtd", titulo: "Qtd.", alinhar: "right", render: (m) => <span className={clsx("font-bold num", m.qtd > 0 ? "text-green-dark" : "text-danger")}>{m.qtd > 0 ? "+" : ""}{m.qtd}</span> },
    { chave: "saldo", titulo: "Saldo", alinhar: "right", render: (m) => <span className="num">{m.saldo}</span> },
    { chave: "motivo", titulo: "Motivo", oculta: "md", render: (m) => <span className="text-[12.5px] text-muted">{m.motivo ?? "—"}</span> },
  ];

  return (
    <div>
      <PageHeader titulo="Estoque" descricao="Saldos por produto. Pedidos baixam o estoque e cancelamentos devolvem automaticamente." />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard indice={0} rotulo="Produtos controlados" icone={<Boxes />} valor={num(itens.length)} comparacao={`${num(unidades)} unidades em estoque`} />
        <MetricCard indice={1} rotulo="Abaixo do mínimo" icone={<AlertTriangle />} valor={num(baixos)} comparacao="precisam de reposição" onClick={() => setFiltro("baixo")} />
        <MetricCard indice={2} rotulo="Zerados" icone={<PackageX />} valor={num(zerados)} comparacao="indisponíveis para venda" onClick={() => setFiltro("baixo")} />
        <MetricCard indice={3} rotulo="Movimentações" icone={<History />} valor={num(movs?.total ?? 0)} comparacao={historico ? "do produto selecionado" : "registradas"} />
      </div>

      <ChartCard className="mt-6" corpo="p-0" titulo="Saldos" subtitulo="Cobertura = dias que o saldo dura no ritmo de venda dos últimos 30 dias"
        acoes={<>
          <Segmented id="est-f" tamanho="sm" valor={filtro} onChange={setFiltro} opcoes={[{ valor: "", rotulo: "Todos" }, { valor: "baixo", rotulo: "Abaixo do mínimo", contagem: baixos + zerados }]} />
          <SearchInput valor={busca} onChange={setBusca} placeholder="Produto" className="w-full sm:w-56" />
        </>}>
        <DataTable colunas={colunas} linhas={data?.itens} chave={(p) => p.id} carregando={isLoading || isFetching} erro={error} tentar={refetch}
          onLinha={setMovendo} vazio={{ titulo: filtro ? "Nenhum produto abaixo do mínimo" : "Nenhum produto", icone: <Boxes /> }} />
      </ChartCard>

      <ChartCard className="mt-6" corpo="p-0" titulo="Movimentações"
        subtitulo={historico ? `Produto: ${itens.find((p) => p.id === historico)?.nome ?? ""}` : "Todas as entradas, saídas, inventários e devoluções"}
        acoes={historico ? <Button variante="outline" tamanho="sm" onClick={() => { setHistorico(""); setPagina(1); }}>Ver todas</Button> : undefined}>
        <DataTable colunas={colMov} linhas={movs?.itens} chave={(m) => m.id} carregando={carregandoMov}
          vazio={{ titulo: "Sem movimentações", icone: <History /> }}
          rodape={movs && movs.total > 0 && <Pagination total={movs.total} pagina={movs.pagina} limite={movs.limite} onChange={setPagina} />} />
      </ChartCard>

      <Movimentar p={movendo} fechar={() => setMovendo(null)} />
    </div>
  );
}
