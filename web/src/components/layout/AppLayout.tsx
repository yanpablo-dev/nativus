import { createContext, useContext, useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Dock } from "./Dock";
import { Topbar } from "./Topbar";
import { CommandPalette } from "./CommandPalette";
import { Toaster } from "../ui/Toaster";
import { AcoesPedidoProvider, useAcoesPedido } from "../pedidos/AcoesPedido";
import { useTempoReal, type EstadoConexao } from "../../lib/tempoReal";
import { TODAS_ROTAS } from "./navegacao";

const ConexaoCtx = createContext<EstadoConexao>("conectando");
export const useConexao = () => useContext(ConexaoCtx);

function digitando(e: KeyboardEvent) {
  const t = e.target as HTMLElement;
  return t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName);
}

function Atalhos({ abrirBusca }: { abrirBusca: () => void }) {
  const { novoPedido } = useAcoesPedido();
  const nav = useNavigate();
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); abrirBusca(); return; }
      if (document.querySelector("[role=dialog]")) return;
      if (e.altKey && /^[1-4]$/.test(e.key)) {
        const r = TODAS_ROTAS.find((x) => x.atalho === e.key);
        if (r) { e.preventDefault(); nav(r.rota); }
        return;
      }
      if (digitando(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "/") { e.preventDefault(); abrirBusca(); }
      if (e.key.toLowerCase() === "n") { e.preventDefault(); novoPedido(); }
    };
    document.addEventListener("keydown", f);
    return () => document.removeEventListener("keydown", f);
  }, [abrirBusca, novoPedido, nav]);
  return null;
}

export function AppLayout() {
  const conexao = useTempoReal();
  const [busca, setBusca] = useState(false);
  const loc = useLocation();
  useEffect(() => { window.scrollTo({ top: 0 }); }, [loc.pathname]);

  return (
    <ConexaoCtx.Provider value={conexao}>
      <AcoesPedidoProvider>
        <div className="flex min-h-screen flex-col">
          <Topbar conexao={conexao} abrirBusca={() => setBusca(true)} />
          <main className="mx-auto w-full max-w-[1480px] flex-1 px-4 pb-36 pt-7 sm:px-6 md:pb-32 lg:px-8 lg:pt-9">
            <AnimatePresence mode="wait">
              <motion.div key={loc.pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}>
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
        <Dock />
        <CommandPalette aberto={busca} fechar={() => setBusca(false)} />
        <Atalhos abrirBusca={() => setBusca(true)} />
        <Toaster />
      </AcoesPedidoProvider>
    </ConexaoCtx.Provider>
  );
}
