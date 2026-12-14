import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import clsx from "clsx";
import { ChefHat, MapPin, Package, Pencil, Plus, Store } from "lucide-react";
import { api } from "../lib/api";
import { useAcao, useRestaurantes } from "../lib/queries";
import { usePeriodo } from "../lib/store";
import { dec, moeda, num } from "../lib/format";
import type { Restaurante } from "../lib/types";
import { PageHeader } from "../components/layout/Topbar";
import { Button, IconButton } from "../components/ui/Button";
import { Field, Switch } from "../components/ui/Controls";
import { Modal } from "../components/ui/Modal";
import { Badge } from "../components/ui/StatusBadge";
import { PeriodSelect } from "../components/ui/PeriodSelect";
import { EmptyState, ErrorState, LoadingSkeleton } from "../components/ui/Feedback";
import { useNavigate } from "react-router-dom";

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
        <div className="flex items-center justify-between rounded-lg border border-line p-3">
          <div><p className="font-semibold">Recebendo pedidos</p><p className="text-[12px] text-muted">Desativado some do Novo pedido.</p></div>
          <Switch ligado={f.ativo} onChange={(ativo) => setF({ ...f, ativo })} rotulo="Recebendo pedidos" />
        </div>
      </div>
    </Modal>
  );
}

export default function Restaurantes() {
  const [dias] = usePeriodo();
  const { data, isLoading, error, refetch } = useRestaurantes(dias);
  const [editando, setEditando] = useState<Partial<Restaurante> | null>(null);
  const nav = useNavigate();
  const lista = data?.itens ?? [];
  const maior = Math.max(1, ...lista.map((r) => r.receita));

  return (
    <div>
      <PageHeader titulo="Restaurantes" descricao={`Parceiros e desempenho nos últimos ${dias} dias.`}
        acoes={<><PeriodSelect /><Button icone={<Plus />} onClick={() => setEditando({})}>Novo restaurante</Button></>} />
      {error ? <div className="card"><ErrorState erro={error} tentar={refetch} /></div> : isLoading ? <LoadingSkeleton linhas={3} altura="h-40" /> : !lista.length ? (
        <div className="card"><EmptyState icone={<Store />} titulo="Nenhum restaurante" acao={<Button icone={<Plus />} onClick={() => setEditando({})}>Cadastrar</Button>} /></div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {lista.map((r, i) => (
            <motion.article key={r.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} whileHover={{ y: -3 }}
              className={clsx("card p-5 transition-shadow hover:shadow-mint", !r.ativo && "opacity-70")}>
              <header className="flex items-start gap-3">
                <span className="grid size-11 place-items-center rounded-lg bg-mint-soft text-green-dark"><Store className="size-5" /></span>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-[15px] font-bold">{r.nome}</h3>
                  <p className="flex items-center gap-1 text-[12px] text-muted"><MapPin className="size-3" />{r.bairro || "—"} · {r.categoria || "Sem categoria"}</p>
                </div>
                <IconButton rotulo={`Editar ${r.nome}`} onClick={() => setEditando(r)} className="size-8"><Pencil /></IconButton>
              </header>
              <div className="mt-4 flex items-center gap-2">
                {r.ativo ? <Badge tom="success">Recebendo pedidos</Badge> : <Badge tom="neutral">Pausado</Badge>}
                <button onClick={() => nav(`/produtos?restaurante=${r.id}`)} className="inline-flex items-center gap-1 text-[12px] font-semibold text-green-dark hover:underline"><Package className="size-3.5" />{r.produtos} produtos</button>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-[12.5px]">
                <div><dt className="text-muted">Receita entregue</dt><dd className="text-[17px] font-extrabold num">{moeda(r.receita)}</dd></div>
                <div><dt className="text-muted">Pedidos</dt><dd className="text-[17px] font-extrabold num">{num(r.pedidos)}</dd></div>
                <div><dt className="text-muted">Cancelamentos</dt><dd className="font-semibold num">{num(r.cancelados)} <span className="font-normal text-muted">({dec(r.pedidos ? (r.cancelados / r.pedidos) * 100 : 0)}%)</span></dd></div>
                <div><dt className="flex items-center gap-1 text-muted"><ChefHat className="size-3" />Preparo médio</dt><dd className="font-semibold num">{r.preparo_min ? `${dec(r.preparo_min)} min` : "—"}</dd></div>
              </dl>
              <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-subtle" title="Participação na receita">
                <motion.div className="h-full rounded-full bg-green" initial={{ width: 0 }} animate={{ width: `${(r.receita / maior) * 100}%` }} transition={{ duration: 0.8, delay: 0.2 }} />
              </div>
            </motion.article>
          ))}
        </div>
      )}
      <Editor r={editando} fechar={() => setEditando(null)} />
    </div>
  );
}
