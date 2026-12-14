import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import clsx from "clsx";
import { CornerDownLeft, CreditCard, Package, Plus, Search, ShoppingBag, Store, User } from "lucide-react";
import { useBusca } from "../../lib/queries";
import { moeda, tx } from "../../lib/format";
import { STATUS_PAGAMENTO, STATUS_PEDIDO } from "../../lib/status";
import { TODAS_ROTAS } from "./navegacao";
import { useAcoesPedido } from "../pedidos/AcoesPedido";

interface Resultado { id: string; grupo: string; titulo: string; sub?: string; icone: React.ReactNode; acao: () => void }

/** Pesquisa global (Ctrl+K): pedidos, clientes, produtos, restaurantes, transações e páginas. */
export function CommandPalette({ aberto, fechar }: { aberto: boolean; fechar: () => void }) {
  const [q, setQ] = useState("");
  const [termo, setTermo] = useState("");
  const [sel, setSel] = useState(0);
  const nav = useNavigate();
  const { abrirPedido, novoPedido } = useAcoesPedido();
  const { data, isFetching } = useBusca(termo);

  useEffect(() => { const t = setTimeout(() => setTermo(q), 180); return () => clearTimeout(t); }, [q]);
  useEffect(() => { if (aberto) { setQ(""); setTermo(""); setSel(0); } }, [aberto]);

  const resultados = useMemo<Resultado[]>(() => {
    const ir = (r: string) => () => { fechar(); nav(r); };
    const t = q.trim().toLowerCase();
    const paginas = TODAS_ROTAS.filter((r) => !t || r.titulo.toLowerCase().includes(t) || r.descricao.toLowerCase().includes(t))
      .slice(0, t ? 4 : 13)
      .map((r) => ({ id: r.rota, grupo: "Ir para", titulo: r.titulo, sub: r.descricao, icone: <r.icone />, acao: ir(r.rota) }));
    const comandos: Resultado[] = !t || "novo pedido".includes(t)
      ? [{ id: "novo", grupo: "Ações", titulo: "Novo pedido", sub: "Atalho: N", icone: <Plus />, acao: () => { fechar(); novoPedido(); } }] : [];
    if (!data || termo.trim().length < 2) return [...comandos, ...paginas];
    return [
      ...data.pedidos.map((p) => ({ id: `p${p.id}`, grupo: "Pedidos", titulo: `#${p.id} · ${p.cliente}`, sub: `${p.restaurante ?? ""} · ${STATUS_PEDIDO[p.status].rotulo} · ${moeda(p.total)}`, icone: <ShoppingBag />, acao: () => { fechar(); abrirPedido(p.id); } })),
      ...data.pagamentos.map((g) => ({ id: `g${g.id}`, grupo: "Transações", titulo: tx(g.id), sub: `Pedido #${g.pedido_id} · ${STATUS_PAGAMENTO[g.status].rotulo} · ${moeda(g.valor)}`, icone: <CreditCard />, acao: ir(`/pagamentos?id=${g.id}`) })),
      ...data.clientes.map((c) => ({ id: `c${c.id}`, grupo: "Clientes", titulo: c.nome, sub: `${c.bairro} · ${c.telefone}`, icone: <User />, acao: ir(`/clientes?busca=${encodeURIComponent(c.nome)}`) })),
      ...data.produtos.map((p) => ({ id: `pr${p.id}`, grupo: "Produtos", titulo: p.nome, sub: `${moeda(p.preco)} · ${p.estoque} em estoque`, icone: <Package />, acao: ir(`/produtos?busca=${encodeURIComponent(p.nome)}`) })),
      ...data.restaurantes.map((r) => ({ id: `r${r.id}`, grupo: "Restaurantes", titulo: r.nome, sub: r.bairro, icone: <Store />, acao: ir("/restaurantes") })),
      ...comandos, ...paginas,
    ];
  }, [data, termo, q, fechar, nav, abrirPedido, novoPedido]);

  useEffect(() => setSel(0), [resultados.length]);

  const tecla = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(resultados.length - 1, s + 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
    if (e.key === "Enter") resultados[sel]?.acao();
    if (e.key === "Escape") fechar();
  };

  let grupoAnterior = "";
  return createPortal(
    <AnimatePresence>
      {aberto && (
        <motion.div className="fixed inset-0 z-[55] flex items-start justify-center bg-ink/30 px-3 pt-[10vh] backdrop-blur-[2px]"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && fechar()}>
          <motion.div initial={{ opacity: 0, y: -12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }} role="dialog" aria-label="Pesquisa global"
            className="w-full max-w-xl overflow-hidden rounded-xl bg-card shadow-md ring-1 ring-line">
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search className={clsx("size-[18px] text-faint", isFetching && "animate-pulse text-green")} />
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={tecla}
                placeholder="Buscar pedido, cliente, produto, TX-…" className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-faint" />
              <kbd className="rounded border border-line px-1.5 text-[11px] text-faint">Esc</kbd>
            </div>
            <ul className="max-h-[56vh] overflow-y-auto p-2">
              {!resultados.length && <li className="px-3 py-8 text-center text-[13px] text-muted">Nada encontrado para “{q}”.</li>}
              {resultados.map((r, i) => {
                const cab = r.grupo !== grupoAnterior;
                grupoAnterior = r.grupo;
                return (
                  <li key={r.id}>
                    {cab && <p className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wide text-faint first:pt-1">{r.grupo}</p>}
                    <button onMouseEnter={() => setSel(i)} onClick={r.acao}
                      className={clsx("flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left", i === sel ? "bg-mint-soft" : "hover:bg-subtle")}>
                      <span className={clsx("grid size-8 place-items-center rounded-md [&_svg]:size-4", i === sel ? "bg-mint text-green-dark" : "bg-subtle text-muted")}>{r.icone}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-semibold">{r.titulo}</span>
                        {r.sub && <span className="block truncate text-[12px] text-muted">{r.sub}</span>}
                      </span>
                      {i === sel && <CornerDownLeft className="size-4 text-green" />}
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line bg-subtle/60 px-4 py-2.5 text-[11.5px] text-muted">
              <span><kbd className="font-sans font-semibold">↑↓</kbd> navegar</span>
              <span><kbd className="font-semibold">Enter</kbd> abrir</span>
              <span><kbd className="font-semibold">N</kbd> novo pedido</span>
              <span><kbd className="font-semibold">Alt+1…4</kbd> páginas de operação</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
