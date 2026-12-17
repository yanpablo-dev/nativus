import { NavLink } from "react-router-dom";
import clsx from "clsx";
import { X } from "lucide-react";
import { NAVEGACAO } from "./navegacao";
import { useConfig, useEntregas } from "../../lib/queries";
import type { EstadoConexao } from "../../lib/tempoReal";
import { Logo } from "./Logo";
import { UserProfile } from "./UserProfile";

function useContadores(): Record<string, number | undefined> {
  const { data: ent } = useEntregas();
  return { "/entregas": ent?.ativos.length || undefined };
}

export function IndicadorConexao({ estado }: { estado: EstadoConexao }) {
  const ok = estado === "conectado";
  const texto = ok ? "Tempo real ativo" : estado === "conectando" ? "Conectando…" : "Reconectando…";
  return (
    <span className="inline-flex items-center gap-2 text-[12px] text-muted" title={ok ? "Recebendo eventos do servidor" : texto}>
      <span className={clsx("size-[7px] rounded-full", ok ? "bg-green" : "bg-warning-dot")} />
      {texto}
    </span>
  );
}

/** Conteúdo da navegação lateral (fixa no desktop, gaveta no celular). */
function Conteudo({ conexao, aoNavegar, fechar }: { conexao: EstadoConexao; aoNavegar?: () => void; fechar?: () => void }) {
  const contadores = useContadores();
  const { data: cfg } = useConfig();
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
        <Logo />
        {fechar && <button onClick={fechar} aria-label="Fechar menu" className="grid size-8 place-items-center rounded-md text-muted hover:bg-subtle"><X className="size-4" /></button>}
      </div>

      <div className="border-b border-line px-4 py-3">
        <p className="text-[11.5px] text-faint">Loja</p>
        <p className="truncate text-[13px] font-medium" title={cfg?.nome_loja}>{cfg?.nome_loja ?? "—"}</p>
        {cfg?.dados_demo === "1" && (
          <NavLink to="/configuracoes" onClick={aoNavegar}
            className="mt-2 inline-flex h-[22px] items-center rounded-[4px] border border-[#F0DDB8] bg-warning-bg px-1.5 text-[11.5px] font-medium text-warning hover:border-warning-dot">
            Base de demonstração
          </NavLink>
        )}
      </div>

      <nav aria-label="Principal" className="flex-1 overflow-y-auto px-2 pb-4">
        {NAVEGACAO.map((g) => (
          <div key={g.grupo}>
            <p className="px-2.5 pb-1 pt-4 text-[11.5px] font-medium text-faint">{g.grupo}</p>
            <ul className="space-y-px">
              {g.itens.map((i) => (
                <li key={i.rota}>
                  <NavLink to={i.rota} onClick={aoNavegar}
                    className={({ isActive }) => clsx("relative flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors",
                      isActive ? "bg-[#E9ECE8] font-medium text-ink" : "text-muted hover:bg-subtle hover:text-ink")}>
                    {({ isActive }) => (
                      <>
                        {isActive && <span className="absolute -left-2 top-1.5 bottom-1.5 w-[3px] rounded-r bg-green" />}
                        <i.icone className={clsx("size-4 shrink-0", isActive ? "text-green" : "text-faint")} strokeWidth={1.8} />
                        <span className="flex-1 truncate">{i.titulo}</span>
                        {contadores[i.rota] && <span className="text-[12px] font-medium text-ink num">{contadores[i.rota]}</span>}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-line p-2">
        <div className="px-2.5 pb-2 pt-1"><IndicadorConexao estado={conexao} /></div>
        <UserProfile />
      </div>
    </div>
  );
}

export function Sidebar({ conexao, aberto, fechar }: { conexao: EstadoConexao; aberto: boolean; fechar: () => void }) {
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[232px] border-r border-line bg-sidebar lg:block print:hidden">
        <Conteudo conexao={conexao} />
      </aside>
      {aberto && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-label="Navegação">
          <div className="absolute inset-0 bg-[rgba(18,24,20,0.38)]" onClick={fechar} />
          <aside className="absolute inset-y-0 left-0 w-[260px] max-w-[85vw] border-r border-line bg-sidebar shadow-md">
            <Conteudo conexao={conexao} aoNavegar={fechar} fechar={fechar} />
          </aside>
        </div>
      )}
    </>
  );
}
