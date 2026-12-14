import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import clsx from "clsx";
import { Check, ChevronDown, Settings, UserCog } from "lucide-react";
import { useUsuarios } from "../../lib/queries";
import { useUsuarioAtualId } from "../../lib/store";
import { iniciais } from "../../lib/format";
import { PAPEL } from "../../lib/status";
import { Popover } from "../ui/Controls";

/** Perfil do usuário em uso nesta estação. (Não há login nesta versão: o usuário é escolhido aqui.) */
export function UserProfile() {
  const { data: usuarios } = useUsuarios();
  const [atualId, setAtualId] = useUsuarioAtualId();
  const nav = useNavigate();
  const ativos = (usuarios ?? []).filter((u) => u.ativo);
  const atual = ativos.find((u) => u.id === atualId) ?? ativos[0];

  useEffect(() => { if (atual && atual.id !== atualId) setAtualId(atual.id); }, [atual, atualId, setAtualId]);
  if (!atual) return <div className="skeleton size-10 rounded-full" />;

  return (
    <Popover alinhar="right" largura="w-64"
      gatilho={({ aberto, alternar }) => (
        <button onClick={alternar} aria-expanded={aberto} aria-label="Perfil do usuário"
          className={clsx("flex items-center gap-2.5 rounded-lg py-1 pl-1 pr-2 transition-colors hover:bg-subtle", aberto && "bg-subtle")}>
          <span className="grid size-8 place-items-center rounded-full bg-forest text-[12px] font-bold text-mint">{iniciais(atual.nome)}</span>
          <span className="hidden text-left leading-tight xl:block">
            <span className="block text-[13px] font-semibold">{atual.nome}</span>
            <span className="block text-[11.5px] text-muted">{PAPEL[atual.papel]}</span>
          </span>
          <ChevronDown className="hidden size-4 text-faint xl:block" />
        </button>
      )}>
      {(fechar) => (
        <div>
          <div className="border-b border-line px-4 py-3">
            <p className="font-semibold">{atual.nome}</p>
            <p className="truncate text-[12px] text-muted">{atual.email}</p>
          </div>
          {ativos.length > 1 && (
            <div className="border-b border-line p-1">
              <p className="px-2.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-faint">Trocar usuário</p>
              {ativos.map((u) => (
                <button key={u.id} onClick={() => { setAtualId(u.id); fechar(); }}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[13px] hover:bg-subtle">
                  <Check className={clsx("size-3.5 text-green", u.id === atual.id ? "opacity-100" : "opacity-0")} />
                  <span className="flex-1 truncate">{u.nome}</span>
                  <span className="text-[11px] text-faint">{PAPEL[u.papel]}</span>
                </button>
              ))}
            </div>
          )}
          <div className="p-1">
            <button onClick={() => { fechar(); nav("/usuarios"); }} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-[13px] hover:bg-subtle"><UserCog className="size-4 text-muted" />Gerenciar usuários</button>
            <button onClick={() => { fechar(); nav("/configuracoes"); }} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-[13px] hover:bg-subtle"><Settings className="size-4 text-muted" />Configurações</button>
          </div>
        </div>
      )}
    </Popover>
  );
}
