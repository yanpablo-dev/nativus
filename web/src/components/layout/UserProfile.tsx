import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import clsx from "clsx";
import { Check, ChevronsUpDown } from "lucide-react";
import { useUsuarios } from "../../lib/queries";
import { useUsuarioAtualId } from "../../lib/store";
import { iniciais } from "../../lib/format";
import { PAPEL } from "../../lib/status";
import { Popover } from "../ui/Controls";

/** Usuário em uso nesta estação. (Não há login nesta versão: o usuário é escolhido aqui.) */
export function UserProfile() {
  const { data: usuarios } = useUsuarios();
  const [atualId, setAtualId] = useUsuarioAtualId();
  const nav = useNavigate();
  const ativos = (usuarios ?? []).filter((u) => u.ativo);
  const atual = ativos.find((u) => u.id === atualId) ?? ativos[0];

  useEffect(() => { if (atual && atual.id !== atualId) setAtualId(atual.id); }, [atual, atualId, setAtualId]);
  if (!atual) return <div className="skeleton h-11 rounded-md" />;

  return (
    <Popover alinhar="left" lado="cima" largura="w-[calc(100%)] min-w-[216px]"
      gatilho={({ aberto, alternar }) => (
        <button onClick={alternar} aria-expanded={aberto} aria-label="Usuário em uso"
          className={clsx("flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-subtle", aberto && "bg-subtle")}>
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#DDE3DE] text-[11px] font-semibold text-ink">{iniciais(atual.nome)}</span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[13px] font-medium">{atual.nome}</span>
            <span className="block truncate text-[11.5px] text-muted">{PAPEL[atual.papel]}</span>
          </span>
          <ChevronsUpDown className="size-3.5 shrink-0 text-faint" />
        </button>
      )}>
      {(fechar) => (
        <div className="text-[13px]">
          <div className="border-b border-line px-3 py-2.5">
            <p className="font-medium">{atual.nome}</p>
            <p className="truncate text-[12px] text-muted">{atual.email}</p>
          </div>
          {ativos.length > 1 && (
            <div className="border-b border-line py-1">
              <p className="px-3 pb-1 pt-1.5 text-[11.5px] text-faint">Trocar usuário</p>
              {ativos.map((u) => (
                <button key={u.id} onClick={() => { setAtualId(u.id); fechar(); }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-subtle">
                  <Check className={clsx("size-3.5 text-green", u.id === atual.id ? "opacity-100" : "opacity-0")} />
                  <span className="flex-1 truncate">{u.nome}</span>
                  <span className="text-[11.5px] text-faint">{PAPEL[u.papel]}</span>
                </button>
              ))}
            </div>
          )}
          <div className="py-1">
            <button onClick={() => { fechar(); nav("/usuarios"); }} className="block w-full px-3 py-1.5 text-left hover:bg-subtle">Gerenciar usuários</button>
            <button onClick={() => { fechar(); nav("/configuracoes"); }} className="block w-full px-3 py-1.5 text-left hover:bg-subtle">Configurações</button>
          </div>
        </div>
      )}
    </Popover>
  );
}
