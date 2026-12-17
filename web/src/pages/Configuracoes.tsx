import { useEffect, useState, type ReactNode } from "react";
import { api } from "../lib/api";
import { useAcao, useConfig } from "../lib/queries";
import { PageHeader } from "../components/layout/Topbar";
import { Field } from "../components/ui/Controls";
import { Button } from "../components/ui/Button";
import { ConfirmationModal } from "../components/ui/Modal";
import { LoadingSkeleton } from "../components/ui/Feedback";
import { Badge } from "../components/ui/StatusBadge";
import type { Config } from "../lib/types";

const CORES = [
  ["--nv-green", "Verde da marca"], ["--nv-green-dark", "Verde escuro"], ["--nv-mint", "Tinta de seleção"],
  ["--nv-text", "Texto"], ["--nv-muted", "Texto secundário"], ["--nv-border", "Bordas"], ["--nv-bg", "Fundo"],
];
const ATALHOS = [["Ctrl + K  ou  /", "Pesquisa global"], ["N", "Novo pedido"], ["Alt + 1…4", "Visão geral, Pedidos, Entregas, Pagamentos"], ["Esc", "Fecha janelas e menus"]];

/** Seção de configurações: título e explicação à esquerda, conteúdo à direita. */
function Secao({ titulo, descricao, children }: { titulo: string; descricao: ReactNode; children: ReactNode }) {
  return (
    <section className="grid gap-4 border-t border-line py-7 first:border-t-0 first:pt-0 lg:grid-cols-[280px_1fr] lg:gap-10">
      <div>
        <h2 className="text-[14px] font-semibold">{titulo}</h2>
        <p className="mt-1 text-[12.5px] text-muted">{descricao}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export default function Configuracoes() {
  const { data: cfg, isLoading } = useConfig();
  const [f, setF] = useState<Partial<Config>>({});
  const [limpar, setLimpar] = useState(false);
  useEffect(() => { if (cfg) setF({ ...cfg, taxa_entrega: String(cfg.taxa_entrega).replace(".", ",") }); }, [cfg]);
  const salvar = useAcao(() => api.put<Config>("/api/config", f), "Configurações salvas");
  const apagar = useAcao(() => api.post("/api/demo/limpar"), "Base de demonstração apagada");

  return (
    <div>
      <PageHeader titulo="Configurações" descricao="Dados da loja, parâmetros de operação e base de dados." />
      <div className="card px-6 py-7">
        <Secao titulo="Loja" descricao="Usados na visão geral, no novo pedido e nas metas de entrega.">
          {isLoading ? <LoadingSkeleton linhas={3} altura="h-9" /> : (
            <form className="grid max-w-xl gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); salvar.mutate(undefined); }}>
              <Field rotulo="Nome da loja" className="sm:col-span-2"><input className="input" value={f.nome_loja ?? ""} onChange={(e) => setF({ ...f, nome_loja: e.target.value })} required /></Field>
              <Field rotulo="Taxa de entrega (R$)"><input className="input" inputMode="decimal" value={f.taxa_entrega ?? ""} onChange={(e) => setF({ ...f, taxa_entrega: e.target.value })} /></Field>
              <Field rotulo="Tempo previsto de entrega (min)" dica="Meta usada nos cronômetros e alertas de atraso."><input className="input" inputMode="numeric" value={f.tempo_previsto_min ?? ""} onChange={(e) => setF({ ...f, tempo_previsto_min: e.target.value })} /></Field>
              <div className="sm:col-span-2"><Button type="submit" carregando={salvar.isPending}>Salvar alterações</Button></div>
            </form>
          )}
        </Secao>

        <Secao titulo="Base de dados" descricao={cfg?.dados_demo === "1" ? "A base atual contém dados de demonstração." : "Operando com dados reais."}>
          {cfg?.dados_demo === "1" ? (
            <div className="max-w-xl">
              <Badge tom="warning" variante="etiqueta">Demonstração</Badge>
              <p className="mt-2 text-[13px] text-muted">Pedidos, clientes, pagamentos, movimentações e notificações foram gerados para demonstração. Apague-os para começar a operar. Restaurantes, produtos, entregadores, usuários e configurações são mantidos (o estoque volta a zero).</p>
              <Button className="mt-4" variante="danger" onClick={() => setLimpar(true)}>Apagar base de demonstração</Button>
            </div>
          ) : <p className="text-[13px] text-muted">Nenhuma ação pendente. Os dados exibidos são os registrados pela operação.</p>}
        </Secao>

        <Secao titulo="Atalhos de teclado" descricao="Para as operações mais frequentes.">
          <table className="w-full max-w-xl text-[13px]">
            <tbody className="divide-y divide-line border-y border-line">
              {ATALHOS.map(([k, d]) => (
                <tr key={k}><td className="py-2 text-muted">{d}</td><td className="py-2 text-right"><kbd className="rounded-[3px] border border-line bg-sidebar px-1.5 py-0.5 font-sans text-[12px]">{k}</kbd></td></tr>
              ))}
            </tbody>
          </table>
        </Secao>

        <Secao titulo="Identidade visual" descricao={<>Cores centralizadas em <code className="text-[12px]">web/src/styles/tokens.css</code>.</>}>
          <div className="flex max-w-xl flex-wrap gap-x-5 gap-y-3">
            {CORES.map(([v, n]) => (
              <div key={v} className="flex items-center gap-2 text-[12.5px]">
                <span className="size-5 rounded-[4px] border border-line" style={{ background: `var(${v})` }} />
                <span>{n}</span>
              </div>
            ))}
          </div>
        </Secao>
      </div>
      <ConfirmationModal aberto={limpar} fechar={() => setLimpar(false)} perigo rotulo="Apagar definitivamente" carregando={apagar.isPending}
        titulo="Apagar a base de demonstração?" texto="Todos os pedidos, clientes, pagamentos, movimentações de estoque e notificações serão apagados. Isso não pode ser desfeito."
        confirmar={() => apagar.mutate(undefined, { onSuccess: () => setLimpar(false) })} />
    </div>
  );
}
