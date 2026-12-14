import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import clsx from "clsx";
import { ChevronUp, LayoutGrid, Plus, X } from "lucide-react";
import { NAVEGACAO, rotaAtual, type GrupoNav, type ItemNav } from "./navegacao";
import { useFora } from "../ui/Controls";
import { useEntregas } from "../../lib/queries";
import { useAcoesPedido } from "../pedidos/AcoesPedido";

const MOLA = { type: "spring", stiffness: 520, damping: 38 } as const;
const OPERACAO = NAVEGACAO[0];
const OUTROS = NAVEGACAO.slice(1);

function useContadores(): Record<string, number | undefined> {
  const { data: ent } = useEntregas();
  return { "/entregas": ent?.ativos.length || undefined };
}

function Contador({ n, className }: { n?: number; className?: string }) {
  if (!n) return null;
  return <span className={clsx("grid h-[18px] min-w-[18px] place-items-center rounded-full bg-mint px-1 text-[10.5px] font-extrabold text-forest num", className)}>{n}</span>;
}

/** Item direto da barra (desktop/tablet). */
function ItemDock({ item, contador }: { item: ItemNav; contador?: number }) {
  return (
    <NavLink to={item.rota} title={item.titulo}
      className={({ isActive }) => clsx("relative flex h-11 items-center gap-2 rounded-2xl px-3 text-[13px] font-semibold transition-colors xl:px-4",
        isActive ? "text-forest" : "text-white/70 hover:bg-white/10 hover:text-white")}>
      {({ isActive }) => (
        <>
          {isActive && <motion.span layoutId="dock-ativo" transition={MOLA} className="absolute inset-0 rounded-2xl bg-mint shadow-[0_6px_20px_-6px_rgba(167,243,208,.7)]" />}
          <item.icone className="relative size-[18px] shrink-0" strokeWidth={2.1} />
          <span className="relative hidden lg:inline">{item.titulo}</span>
          <Contador n={contador} className={clsx("relative", isActive && "bg-forest text-mint", "max-lg:absolute max-lg:-right-1 max-lg:-top-1")} />
        </>
      )}
    </NavLink>
  );
}

/** Grupo que abre um menu para cima com as páginas dele. */
function GrupoDock({ grupo }: { grupo: GrupoNav }) {
  const [aberto, setAberto] = useState(false);
  const ref = useFora<HTMLDivElement>(aberto, () => setAberto(false));
  const loc = useLocation();
  const ativo = grupo.itens.find((i) => loc.pathname.startsWith(i.rota));
  const Icone = ativo?.icone ?? grupo.icone;
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setAberto((a) => !a)} aria-expanded={aberto} aria-haspopup="menu" title={grupo.grupo}
        className={clsx("relative flex h-11 items-center gap-2 rounded-2xl px-3 text-[13px] font-semibold transition-colors xl:px-4",
          ativo ? "text-forest" : aberto ? "bg-white/10 text-white" : "text-white/70 hover:bg-white/10 hover:text-white")}>
        {ativo && <motion.span layoutId="dock-ativo" transition={MOLA} className="absolute inset-0 rounded-2xl bg-mint shadow-[0_6px_20px_-6px_rgba(167,243,208,.7)]" />}
        <Icone className="relative size-[18px] shrink-0" strokeWidth={2.1} />
        <span className="relative hidden lg:inline">{ativo?.titulo ?? grupo.grupo}</span>
        <ChevronUp className={clsx("relative hidden size-3.5 opacity-60 transition-transform lg:block", !aberto && "rotate-180")} />
      </button>
      <AnimatePresence>
        {aberto && (
          <motion.div role="menu" initial={{ opacity: 0, y: 10, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.16 }}
            className="absolute bottom-full left-1/2 mb-4 w-72 -translate-x-1/2 origin-bottom rounded-2xl border border-line bg-card/95 p-2 shadow-[0_24px_60px_-20px_rgba(6,78,59,.45)] backdrop-blur-xl">
            <p className="px-3 pb-1.5 pt-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-faint">{grupo.grupo}</p>
            {grupo.itens.map((i) => (
              <NavLink key={i.rota} to={i.rota} role="menuitem" onClick={() => setAberto(false)}
                className={({ isActive }) => clsx("flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors", isActive ? "bg-mint-soft" : "hover:bg-subtle")}>
                {({ isActive }) => (
                  <>
                    <span className={clsx("grid size-9 shrink-0 place-items-center rounded-xl", isActive ? "bg-green text-white" : "bg-subtle text-green-dark")}>
                      <i.icone className="size-[18px]" />
                    </span>
                    <span className="min-w-0">
                      <span className={clsx("block text-[13.5px] font-semibold", isActive ? "text-green-dark" : "text-ink")}>{i.titulo}</span>
                      <span className="block truncate text-[11.5px] text-muted">{i.descricao}</span>
                    </span>
                  </>
                )}
              </NavLink>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Folha "Mais" do celular com todas as páginas. */
function FolhaMais({ aberto, fechar }: { aberto: boolean; fechar: () => void }) {
  const contadores = useContadores();
  return (
    <AnimatePresence>
      {aberto && (
        <motion.div className="fixed inset-0 z-50 bg-forest/30 backdrop-blur-[2px] md:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={fechar}>
          <motion.div role="dialog" aria-label="Todas as páginas" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", stiffness: 420, damping: 40 }}
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-[28px] bg-card px-4 pb-8 pt-3 shadow-md">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line-strong" />
            <div className="mb-2 flex items-center justify-between px-1">
              <p className="text-[16px] font-bold">Navegar</p>
              <button onClick={fechar} aria-label="Fechar" className="grid size-9 place-items-center rounded-full bg-subtle text-muted"><X className="size-4" /></button>
            </div>
            {NAVEGACAO.map((g) => (
              <section key={g.grupo} className="mt-4">
                <p className="mb-2 px-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-faint">{g.grupo}</p>
                <div className="grid grid-cols-3 gap-2">
                  {g.itens.map((i) => (
                    <NavLink key={i.rota} to={i.rota} onClick={fechar}
                      className={({ isActive }) => clsx("relative flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-3 text-center text-[12px] font-semibold",
                        isActive ? "border-mint-line bg-mint-soft text-green-dark" : "border-line text-ink")}>
                      <i.icone className="size-5 text-green" />
                      {i.titulo}
                      <Contador n={contadores[i.rota]} className="absolute right-1.5 top-1.5 bg-green text-white" />
                    </NavLink>
                  ))}
                </div>
              </section>
            ))}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function ItemCelular({ item, contador }: { item: ItemNav; contador?: number }) {
  return (
    <NavLink to={item.rota} className={({ isActive }) => clsx("relative flex flex-1 flex-col items-center gap-0.5 py-1.5 text-[10.5px] font-semibold", isActive ? "text-mint" : "text-white/60")}>
      {({ isActive }) => (
        <>
          {isActive && <motion.span layoutId="dock-cel" transition={MOLA} className="absolute -top-1.5 h-1 w-6 rounded-full bg-mint" />}
          <item.icone className="size-5" />
          {item.titulo}
          <Contador n={contador} className="absolute right-[18%] top-0" />
        </>
      )}
    </NavLink>
  );
}

/** Navegação principal, fixa na parte de baixo da tela. */
export function Dock() {
  const { novoPedido } = useAcoesPedido();
  const contadores = useContadores();
  const loc = useLocation();
  const [mais, setMais] = useState(false);
  const atual = rotaAtual(loc.pathname);
  const [ov, ped, ent] = OPERACAO.itens;
  const foraDaBarra = !!atual && ![ov.rota, ped.rota, ent.rota].includes(atual.item.rota);

  return (
    <>
      {/* Desktop e tablet: dock flutuante */}
      <nav aria-label="Principal" className="fixed inset-x-0 bottom-5 z-40 hidden justify-center px-4 md:flex print:hidden">
        <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 300, damping: 30, delay: 0.1 }}
          className="flex items-center gap-1 rounded-[22px] bg-forest/95 p-1.5 shadow-[0_24px_50px_-18px_rgba(6,78,59,.65)] ring-1 ring-white/10 backdrop-blur-xl">
          {OPERACAO.itens.map((i) => <ItemDock key={i.rota} item={i} contador={contadores[i.rota]} />)}
          <span className="mx-1 h-6 w-px bg-white/15" />
          {OUTROS.map((g) => <GrupoDock key={g.grupo} grupo={g} />)}
          <span className="mx-1 h-6 w-px bg-white/15" />
          <motion.button whileTap={{ scale: 0.94 }} onClick={novoPedido} title="Novo pedido (N)"
            className="flex h-11 items-center gap-2 rounded-2xl bg-green px-3.5 text-[13px] font-bold text-white transition-colors hover:bg-[#0EA472] xl:px-4">
            <Plus className="size-[18px]" strokeWidth={2.6} /><span className="hidden lg:inline">Novo pedido</span>
          </motion.button>
        </motion.div>
      </nav>

      {/* Celular: barra de abas */}
      <nav aria-label="Principal" className="fixed inset-x-3 bottom-3 z-40 md:hidden print:hidden">
        <div className="flex items-end rounded-[24px] bg-forest/95 px-2 pb-1.5 pt-2.5 shadow-[0_18px_40px_-14px_rgba(6,78,59,.7)] ring-1 ring-white/10 backdrop-blur-xl">
          <ItemCelular item={ov} />
          <ItemCelular item={ped} />
          <div className="flex flex-1 justify-center">
            <motion.button whileTap={{ scale: 0.92 }} onClick={novoPedido} aria-label="Novo pedido"
              className="-mt-7 grid size-14 place-items-center rounded-full bg-mint text-forest shadow-[0_10px_24px_-8px_rgba(16,185,129,.9)] ring-4 ring-bg">
              <Plus className="size-6" strokeWidth={2.6} />
            </motion.button>
          </div>
          <ItemCelular item={ent} contador={contadores[ent.rota]} />
          <button onClick={() => setMais(true)} className={clsx("relative flex flex-1 flex-col items-center gap-0.5 py-1.5 text-[10.5px] font-semibold", foraDaBarra ? "text-mint" : "text-white/60")}>
            {foraDaBarra && <motion.span layoutId="dock-cel" transition={MOLA} className="absolute -top-1.5 h-1 w-6 rounded-full bg-mint" />}
            {foraDaBarra && atual ? <atual.item.icone className="size-5" /> : <LayoutGrid className="size-5" />}
            <span className="max-w-[72px] truncate">{foraDaBarra && atual ? atual.item.titulo : "Mais"}</span>
          </button>
        </div>
      </nav>
      <FolhaMais aberto={mais} fechar={() => setMais(false)} />
    </>
  );
}
