import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Pencil, Plus } from "lucide-react";
import { api } from "../lib/api";
import { useAcao, useProdutos, useRestaurantes } from "../lib/queries";
import { usePeriodo } from "../lib/store";
import { moeda, num } from "../lib/format";
import type { Produto } from "../lib/types";
import { PageHeader } from "../components/layout/Topbar";
import { ChartCard } from "../components/ui/ChartCard";
import { DataTable, type Coluna } from "../components/ui/DataTable";
import { Field, FilterDropdown, LinhaOpcao, SearchInput, Switch } from "../components/ui/Controls";
import { Button, IconButton } from "../components/ui/Button";
import { Modal } from "../components/ui/Modal";
import { Badge } from "../components/ui/StatusBadge";

function Editor({ p, fechar }: { p: Partial<Produto> | null; fechar: () => void }) {
  const { data: rest } = useRestaurantes(30);
  const [f, setF] = useState({ nome: "", categoria: "", preco: "", restaurante_id: "", estoque_minimo: "5", estoque_inicial: "0", ativo: true });
  useEffect(() => {
    if (p) setF({ nome: p.nome ?? "", categoria: p.categoria ?? "", preco: p.preco ? String(p.preco).replace(".", ",") : "",
      restaurante_id: String(p.restaurante_id ?? rest?.itens[0]?.id ?? ""), estoque_minimo: String(p.estoque_minimo ?? 5), estoque_inicial: "0", ativo: p.ativo === undefined ? true : !!p.ativo });
  }, [p, rest]);
  const salvar = useAcao(() => (p?.id ? api.put(`/api/produtos/${p.id}`, f) : api.post("/api/produtos", f)), p?.id ? "Produto atualizado" : "Produto cadastrado");
  return (
    <Modal aberto={!!p} fechar={fechar} titulo={p?.id ? "Editar produto" : "Novo produto"} subtitulo={p?.id ? "O saldo de estoque é ajustado na página Estoque." : undefined}
      rodape={<><Button variante="outline" onClick={fechar}>Cancelar</Button><Button disabled={!f.nome.trim() || !f.preco} carregando={salvar.isPending} onClick={() => salvar.mutate(undefined, { onSuccess: fechar })}>Salvar</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field rotulo="Nome" className="sm:col-span-2"><input className="input" autoFocus value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></Field>
        <Field rotulo="Restaurante">
          <select className="input" value={f.restaurante_id} onChange={(e) => setF({ ...f, restaurante_id: e.target.value })}>
            {rest?.itens.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}
          </select>
        </Field>
        <Field rotulo="Categoria"><input className="input" value={f.categoria} onChange={(e) => setF({ ...f, categoria: e.target.value })} /></Field>
        <Field rotulo="Preço (R$)"><input className="input" inputMode="decimal" value={f.preco} onChange={(e) => setF({ ...f, preco: e.target.value })} placeholder="0,00" /></Field>
        <Field rotulo="Estoque mínimo" dica="Abaixo disso vira alerta."><input className="input" inputMode="numeric" value={f.estoque_minimo} onChange={(e) => setF({ ...f, estoque_minimo: e.target.value })} /></Field>
        {!p?.id && <Field rotulo="Estoque inicial"><input className="input" inputMode="numeric" value={f.estoque_inicial} onChange={(e) => setF({ ...f, estoque_inicial: e.target.value })} /></Field>}
        <div className="sm:col-span-2">
          <LinhaOpcao titulo="Disponível para venda" descricao="Inativo não aparece no Novo pedido.">
            <Switch ligado={f.ativo} onChange={(ativo) => setF({ ...f, ativo })} rotulo="Disponível" />
          </LinhaOpcao>
        </div>
      </div>
    </Modal>
  );
}

export default function Produtos() {
  const [params] = useSearchParams();
  const [dias] = usePeriodo();
  const [busca, setBusca] = useState(params.get("busca") ?? "");
  const [rest, setRest] = useState(params.get("restaurante") ?? "");
  const [editando, setEditando] = useState<Partial<Produto> | null>(null);
  const { data: restaurantes } = useRestaurantes(30);
  const { data, isLoading, isFetching, error, refetch } = useProdutos({ busca, restaurante_id: rest, dias });

  const colunas: Coluna<Produto>[] = [
    { chave: "nome", titulo: "Produto", principal: true,
      render: (p) => <div className="min-w-0"><p className="truncate font-medium">{p.nome}</p><p className="text-[12px] text-muted">{p.categoria}</p></div> },
    { chave: "restaurante", titulo: "Restaurante", oculta: "md", render: (p) => <span className="text-muted">{p.restaurante}</span> },
    { chave: "ativo", titulo: "Situação", render: (p) => p.ativo && p.restaurante_ativo ? <Badge tom="success">Ativo</Badge> : <Badge tom="neutral">{p.ativo ? "Restaurante pausado" : "Inativo"}</Badge> },
    { chave: "preco", titulo: "Preço", alinhar: "right", render: (p) => <span className="num">{moeda(p.preco)}</span> },
    { chave: "vendidos", titulo: `Vendidos (${dias} d)`, alinhar: "right", render: (p) => <span className="num">{num(p.vendidos)}</span> },
    { chave: "faturado", titulo: "Faturado", alinhar: "right", oculta: "lg", render: (p) => <span className="font-medium num">{moeda(p.faturado)}</span> },
    { chave: "estoque", titulo: "Estoque", alinhar: "right",
      render: (p) => <span className={p.situacao === "ok" ? "num" : p.situacao === "zerado" ? "font-medium text-danger num" : "font-medium text-warning num"}>{num(p.estoque)}</span> },
    { chave: "acoes", titulo: "", alinhar: "right", largura: "48px", render: (p) => <IconButton rotulo={`Editar ${p.nome}`} onClick={(e) => { e.stopPropagation(); setEditando(p); }}><Pencil /></IconButton> },
  ];

  return (
    <div>
      <PageHeader titulo="Produtos" descricao={`Cardápio de todos os restaurantes, com preço e venda dos últimos ${dias} dias.`}
        acoes={<Button icone={<Plus />} onClick={() => setEditando({})}>Novo produto</Button>} />
      <ChartCard corpo="p-0" titulo={<>{num(data?.itens.length ?? 0)} <span className="font-normal text-muted">produtos</span></>}
        acoes={<>
          <FilterDropdown rotulo="Restaurante" valor={rest} onChange={setRest}
            opcoes={[{ valor: "", rotulo: "Todos" }, ...(restaurantes?.itens ?? []).map((r) => ({ valor: String(r.id), rotulo: r.nome }))]} />
          <SearchInput valor={busca} onChange={setBusca} placeholder="Nome ou categoria" className="w-full sm:w-60" />
        </>}>
        <DataTable colunas={colunas} linhas={data?.itens} chave={(p) => p.id} carregando={isLoading || isFetching} erro={error} tentar={refetch}
          onLinha={setEditando} vazio={{ titulo: "Nenhum produto", texto: "Cadastre o primeiro item do cardápio." }} />
      </ChartCard>
      <Editor p={editando} fechar={() => setEditando(null)} />
    </div>
  );
}
