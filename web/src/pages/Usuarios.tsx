import { useEffect, useState } from "react";
import { Pencil, Plus, ShieldCheck, UserCog } from "lucide-react";
import { api } from "../lib/api";
import { useAcao, useUsuarios } from "../lib/queries";
import { useUsuarioAtualId } from "../lib/store";
import { dataHora, iniciais } from "../lib/format";
import { PAPEL } from "../lib/status";
import type { Usuario } from "../lib/types";
import { PageHeader } from "../components/layout/Topbar";
import { ChartCard } from "../components/ui/ChartCard";
import { DataTable, type Coluna } from "../components/ui/DataTable";
import { Field, Segmented, Switch } from "../components/ui/Controls";
import { Button, IconButton } from "../components/ui/Button";
import { Modal } from "../components/ui/Modal";
import { Badge } from "../components/ui/StatusBadge";

const DESCRICAO = {
  admin: "Acesso total, inclusive usuários e configurações.",
  operador: "Opera pedidos, entregas e estoque.",
  financeiro: "Acompanha pagamentos, relatórios e analytics.",
};

function Editor({ u, fechar }: { u: Partial<Usuario> | null; fechar: () => void }) {
  const [f, setF] = useState({ nome: "", email: "", papel: "operador" as Usuario["papel"], ativo: true });
  useEffect(() => { if (u) setF({ nome: u.nome ?? "", email: u.email ?? "", papel: u.papel ?? "operador", ativo: u.ativo === undefined ? true : !!u.ativo }); }, [u]);
  const salvar = useAcao(() => (u?.id ? api.put(`/api/usuarios/${u.id}`, f) : api.post("/api/usuarios", f)), u?.id ? "Usuário atualizado" : "Usuário criado");
  return (
    <Modal aberto={!!u} fechar={fechar} largura="max-w-md" titulo={u?.id ? "Editar usuário" : "Novo usuário"}
      rodape={<><Button variante="outline" onClick={fechar}>Cancelar</Button><Button disabled={!f.nome.trim() || !f.email.trim()} carregando={salvar.isPending} onClick={() => salvar.mutate(undefined, { onSuccess: fechar })}>Salvar</Button></>}>
      <div className="grid gap-4">
        <Field rotulo="Nome"><input className="input" autoFocus value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></Field>
        <Field rotulo="E-mail"><input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field rotulo="Perfil de acesso" dica={DESCRICAO[f.papel]}>
          <Segmented id="papel" valor={f.papel} onChange={(papel) => setF({ ...f, papel })} opcoes={Object.entries(PAPEL).map(([v, r]) => ({ valor: v as Usuario["papel"], rotulo: r }))} />
        </Field>
        <div className="flex items-center justify-between rounded-lg border border-line p-3">
          <div><p className="font-semibold">Ativo</p><p className="text-[12px] text-muted">Inativo não aparece na troca de usuário.</p></div>
          <Switch ligado={f.ativo} onChange={(ativo) => setF({ ...f, ativo })} rotulo="Ativo" />
        </div>
      </div>
    </Modal>
  );
}

export default function Usuarios() {
  const { data, isLoading, error, refetch } = useUsuarios();
  const [atual] = useUsuarioAtualId();
  const [editando, setEditando] = useState<Partial<Usuario> | null>(null);

  const colunas: Coluna<Usuario>[] = [
    { chave: "nome", titulo: "Usuário", principal: true,
      render: (u) => (
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-full bg-forest text-[12px] font-bold text-mint">{iniciais(u.nome)}</span>
          <div className="min-w-0"><p className="truncate font-semibold">{u.nome} {u.id === atual && <span className="text-[11px] font-medium text-green">(você)</span>}</p><p className="truncate text-[12px] text-muted">{u.email}</p></div>
        </div>
      ) },
    { chave: "papel", titulo: "Perfil", render: (u) => <Badge tom={u.papel === "admin" ? "mint" : u.papel === "financeiro" ? "info" : "neutral"} ponto={false}>{u.papel === "admin" && <ShieldCheck className="size-3.5" />}{PAPEL[u.papel]}</Badge> },
    { chave: "ativo", titulo: "Situação", render: (u) => u.ativo ? <Badge tom="success">Ativo</Badge> : <Badge tom="neutral">Inativo</Badge> },
    { chave: "criado_em", titulo: "Criado em", oculta: "md", render: (u) => <span className="text-muted num">{dataHora(u.criado_em)}</span> },
    { chave: "acoes", titulo: "", alinhar: "right", render: (u) => <IconButton rotulo={`Editar ${u.nome}`} onClick={() => setEditando(u)}><Pencil /></IconButton> },
  ];

  return (
    <div>
      <PageHeader titulo="Usuários" descricao="Quem opera o Nativus e com qual perfil." acoes={<Button icone={<Plus />} onClick={() => setEditando({})}>Novo usuário</Button>} />
      <div className="mb-6 grid gap-3 md:grid-cols-3">
        {(Object.keys(PAPEL) as Usuario["papel"][]).map((p) => (
          <div key={p} className="card p-4">
            <p className="flex items-center justify-between font-semibold">{PAPEL[p]}<span className="text-[13px] text-muted num">{data?.filter((u) => u.papel === p && u.ativo).length ?? 0}</span></p>
            <p className="mt-1 text-[12.5px] text-muted">{DESCRICAO[p]}</p>
          </div>
        ))}
      </div>
      <ChartCard corpo="p-0" titulo="Equipe" subtitulo="O sistema exige ao menos um administrador ativo">
        <DataTable colunas={colunas} linhas={data} chave={(u) => u.id} carregando={isLoading} erro={error} tentar={refetch} onLinha={setEditando}
          vazio={{ titulo: "Nenhum usuário", icone: <UserCog /> }} />
      </ChartCard>
      <p className="mt-4 text-[12px] text-faint">Esta versão não tem login com senha: o usuário em uso é escolhido no menu de perfil, no canto superior direito.</p>
      <Editor u={editando} fechar={() => setEditando(null)} />
    </div>
  );
}
