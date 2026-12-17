import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Pencil, Plus } from "lucide-react";
import { api } from "../lib/api";
import { useAcao, useRestaurantes } from "../lib/queries";
import { usePeriodo } from "../lib/store";
import { dec, moeda, num } from "../lib/format";
import type { Restaurante } from "../lib/types";
import { PageHeader } from "../components/layout/Topbar";
import { Button, IconButton } from "../components/ui/Button";
import { Field, LinhaOpcao, Switch } from "../components/ui/Controls";
import { Modal } from "../components/ui/Modal";
import { Badge } from "../components/ui/StatusBadge";
import { BarraProporcao, ChartCard } from "../components/ui/ChartCard";
import { DataTable, type Coluna } from "../components/ui/DataTable";
import { PeriodSelect } from "../components/ui/PeriodSelect";

function Editor({ r, fechar }: { r: Partial<Restaurante> | null; fechar: () => void }) {
  const [f, setF] = useState({ nome: "", categoria: "", bairro: "", ativo: true });
  useEffect(() => { if (r) setF({ nome: r.nome ?? "", categoria: r.categoria ?? "", bairro: r.bairro ?? "", ativo: r.ativo === undefined ? true : !!r.ativo }); }, [r]);
  const salvar = useAcao(() => (r?.id ? api.put(`/api/restaurantes/${r.id}`, f) : api.post("/api/restaurantes", f)), r?.id ? "Restaurante atualizado" : "Restaurante cadastrado");
  return (
    <Modal aberto={!!r} fechar={fechar} largura="max-w-md" titulo={r?.id ? "Editar restaurante" : "Novo restaurante"}
      rodape={<><Button variante="outline" onClick={fechar}>Cancelar</Button><Button disabled={!f.nome.trim()} carregando={salvar.isPending} onClick={() => salvar.mutate(undefined, { onSuccess: fechar })}>Salvar</Button></>}>
      <div className="grid gap-4">
        <Field rotulo="Nome"><input className="input" autoFocus value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></Field>
        <Field rotulo="Categoria"><input className="input" value={f.categoria} onChange={(e) => setF({ ...f, categoria: e.target.value })} placeholder="Ex.: Açaí, Pokes, Lanches" /></Field>
        <Field rotulo="Bairro" dica="Usado para posicionar o restaurante no mapa de entregas."><input className="input" value={f.bairro} onChange={(e) => setF({ ...f, bairro: e.target.value })} /></Field>
        <LinhaOpcao titulo="Recebendo pedidos" descricao="Desativado, some do Novo pedido.">
          <Switch ligado={f.ativo} onChange={(ativo) => setF({ ...f, ativo })} rotulo="Recebendo pedidos" />
        </LinhaOpcao>
      </div>
    </Modal>
  );
}

export default function Restaurantes() {
  const [dias] = usePeriodo();
  const { data, isLoading, error, refetch } = useRestaurantes(dias);
  const [editando, setEditando] = useState<Partial<Restaurante> | null>(null);
  const nav = useNavigate();
  const lista = [...(data?.itens ?? [])].sort((a, b) => b.receita - a.receita);
  const total = lista.reduce((a, r) => a + r.receita, 0);
  const maior = Math.max(1, ...lista.map((r) => r.receita));

  const colunas: Coluna<Restaurante>[] = [
    { chave: "nome", titulo: "Restaurante", principal: true,
      render: (r) => <div className="min-w-0"><p className="truncate font-medium">{r.nome}</p><p className="truncate text-[12px] text-muted">{r.categoria || "Sem categoria"} · {r.bairro || "—"}</p></div> },
    { chave: "ativo", titulo: "Situação", render: (r) => r.ativo ? <Badge tom="success">Recebendo pedidos</Badge> : <Badge tom="neutral">Pausado</Badge> },
    { chave: "produtos", titulo: "Produtos", alinhar: "right", oculta: "md",
      render: (r) => <button onClick={(e) => { e.stopPropagation(); nav(`/produtos?restaurante=${r.id}`); }} className="text-green-dark hover:underline num">{num(r.produtos)}</button> },
    { chave: "pedidos", titulo: "Pedidos", alinhar: "right", render: (r) => <span className="num">{num(r.pedidos)}</span> },
    { chave: "cancelados", titulo: "Cancelamentos", alinhar: "right", oculta: "lg",
      render: (r) => <span className="num">{num(r.cancelados)} <span className="text-faint">({dec(r.pedidos ? (r.cancelados / r.pedidos) * 100 : 0)}%)</span></span> },
    { chave: "preparo", titulo: "Preparo médio", alinhar: "right", oculta: "lg", render: (r) => <span className="num">{r.preparo_min ? `${dec(r.preparo_min)} min` : "—"}</span> },
    { chave: "receita", titulo: "Receita entregue", alinhar: "right", largura: "200px",
      render: (r) => (
        <div className="ml-auto max-w-[180px]">
          <div className="flex justify-between gap-3"><span className="text-[12px] text-faint num">{total ? `${dec((r.receita / total) * 100)}%` : ""}</span><span className="font-medium num">{moeda(r.receita)}</span></div>
          <BarraProporcao valor={r.receita} maximo={maior} className="mt-1" />
        </div>
      ) },
    { chave: "acoes", titulo: "", alinhar: "right", largura: "48px",
      render: (r) => <IconButton rotulo={`Editar ${r.nome}`} onClick={(e) => { e.stopPropagation(); setEditando(r); }}><Pencil /></IconButton> },
  ];

  return (
    <div>
      <PageHeader titulo="Restaurantes" descricao={`Parceiros e desempenho nos últimos ${dias} dias.`}
        acoes={<><PeriodSelect /><Button icone={<Plus />} onClick={() => setEditando({})}>Novo restaurante</Button></>} />
      <ChartCard corpo="p-0" titulo={<>{num(lista.length)} <span className="font-normal text-muted">restaurantes · {num(lista.filter((r) => r.ativo).length)} recebendo pedidos</span></>}
        subtitulo="Ordenados por receita de pedidos entregues">
        <DataTable colunas={colunas} linhas={isLoading ? undefined : lista} chave={(r) => r.id} carregando={isLoading} erro={error} tentar={refetch}
          onLinha={setEditando} vazio={{ titulo: "Nenhum restaurante cadastrado", texto: "Use “Novo restaurante” para cadastrar o primeiro parceiro." }} />
      </ChartCard>
      <Editor r={editando} fechar={() => setEditando(null)} />
    </div>
  );
}
