import { createContext, useContext, useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { Sidebar } from "./Sidebar";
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

function Estrutura({ conexao }: { conexao: EstadoConexao }) {
  const [busca, setBusca] = useState(false);
  const [menu, setMenu] = useState(false);
  const { novoPedido } = useAcoesPedido();
  const loc = useLocation();
  useEffect(() => { window.scrollTo({ top: 0 }); setMenu(false); }, [loc.pathname]);

  return (
    <>
      <Sidebar conexao={conexao} aberto={menu} fechar={() => setMenu(false)} />
      <div className="flex min-h-screen flex-col lg:pl-[232px]">
        <Topbar abrirBusca={() => setBusca(true)} abrirMenu={() => setMenu(true)} novoPedido={novoPedido} />
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pt-7">
          <Outlet />
        </main>
      </div>
      <CommandPalette aberto={busca} fechar={() => setBusca(false)} />
      <Atalhos abrirBusca={() => setBusca(true)} />
      <Toaster />
    </>
  );
}

export function AppLayout() {
  const conexao = useTempoReal();
  return (
    <ConexaoCtx.Provider value={conexao}>
      <AcoesPedidoProvider>
        <Estrutura conexao={conexao} />
      </AcoesPedidoProvider>
    </ConexaoCtx.Provider>
  );
}
