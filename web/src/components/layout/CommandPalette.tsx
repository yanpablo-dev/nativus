import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import clsx from "clsx";
import { CornerDownLeft, Search } from "lucide-react";
import { useBusca } from "../../lib/queries";
import { moeda, tx } from "../../lib/format";
import { STATUS_PAGAMENTO, STATUS_PEDIDO } from "../../lib/status";
import { TODAS_ROTAS } from "./navegacao";
import { useAcoesPedido } from "../pedidos/AcoesPedido";

interface Resultado { id: string; grupo: string; titulo: string; sub?: string; acao: () => void }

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
      .map((r) => ({ id: r.rota, grupo: "Páginas", titulo: r.titulo, sub: r.descricao, acao: ir(r.rota) }));
    const comandos: Resultado[] = !t || "novo pedido".includes(t)
      ? [{ id: "novo", grupo: "Ações", titulo: "Novo pedido", sub: "Atalho: N", acao: () => { fechar(); novoPedido(); } }] : [];
    if (!data || termo.trim().length < 2) return [...comandos, ...paginas];
    return [
      ...data.pedidos.map((p) => ({ id: `p${p.id}`, grupo: "Pedidos", titulo: `#${p.id} · ${p.cliente}`, sub: `${p.restaurante ?? ""} · ${STATUS_PEDIDO[p.status].rotulo} · ${moeda(p.total)}`, acao: () => { fechar(); abrirPedido(p.id); } })),
      ...data.pagamentos.map((g) => ({ id: `g${g.id}`, grupo: "Transações", titulo: tx(g.id), sub: `Pedido #${g.pedido_id} · ${STATUS_PAGAMENTO[g.status].rotulo} · ${moeda(g.valor)}`, acao: ir(`/pagamentos?id=${g.id}`) })),
      ...data.clientes.map((c) => ({ id: `c${c.id}`, grupo: "Clientes", titulo: c.nome, sub: `${c.bairro} · ${c.telefone}`, acao: ir(`/clientes?busca=${encodeURIComponent(c.nome)}`) })),
      ...data.produtos.map((p) => ({ id: `pr${p.id}`, grupo: "Produtos", titulo: p.nome, sub: `${moeda(p.preco)} · ${p.estoque} em estoque`, acao: ir(`/produtos?busca=${encodeURIComponent(p.nome)}`) })),
      ...data.restaurantes.map((r) => ({ id: `r${r.id}`, grupo: "Restaurantes", titulo: r.nome, sub: r.bairro, acao: ir("/restaurantes") })),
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

  if (!aberto) return null;
  let grupoAnterior = "";
  return createPortal(
    <div className="fixed inset-0 z-[55] flex items-start justify-center bg-[rgba(18,24,20,0.38)] px-3 pt-[12vh]"
      onMouseDown={(e) => e.target === e.currentTarget && fechar()}>
      <div role="dialog" aria-label="Pesquisa global" className="w-full max-w-xl overflow-hidden rounded-lg border border-line bg-card shadow-md">
        <div className="flex items-center gap-2.5 border-b border-line px-4">
          <Search className={clsx("size-4 text-faint", isFetching && "text-green")} />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={tecla}
            placeholder="Buscar pedido, cliente, produto, TX-…" className="h-12 flex-1 bg-transparent text-[14px] outline-none placeholder:text-faint focus-visible:shadow-none" />
          <kbd className="rounded-[3px] border border-line px-1 font-sans text-[10.5px] text-faint">Esc</kbd>
        </div>
        <ul className="max-h-[56vh] overflow-y-auto py-1.5">
          {!resultados.length && <li className="px-4 py-8 text-center text-[13px] text-muted">Nada encontrado para “{q}”.</li>}
          {resultados.map((r, i) => {
            const cab = r.grupo !== grupoAnterior;
            grupoAnterior = r.grupo;
            return (
              <li key={r.id}>
                {cab && <p className="px-4 pb-1 pt-2.5 text-[11.5px] font-medium text-faint">{r.grupo}</p>}
                <button onMouseEnter={() => setSel(i)} onClick={r.acao}
                  className={clsx("flex w-full items-center gap-3 px-4 py-2 text-left", i === sel && "bg-mint-soft")}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium">{r.titulo}</span>
                    {r.sub && <span className="block truncate text-[12px] text-muted">{r.sub}</span>}
                  </span>
                  {i === sel && <CornerDownLeft className="size-3.5 text-green-dark" />}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line bg-sidebar px-4 py-2 text-[11.5px] text-muted">
          <span>↑↓ navegar</span><span>Enter abrir</span><span>N novo pedido</span><span>Alt+1…4 páginas de operação</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
