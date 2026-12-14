import { useEffect, useState } from "react";
import { Database, Keyboard, Palette, Store, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import { useAcao, useConfig } from "../lib/queries";
import { PageHeader } from "../components/layout/Topbar";
import { ChartCard } from "../components/ui/ChartCard";
import { Field } from "../components/ui/Controls";
import { Button } from "../components/ui/Button";
import { ConfirmationModal } from "../components/ui/Modal";
import { LoadingSkeleton } from "../components/ui/Feedback";
import { Badge } from "../components/ui/StatusBadge";
import type { Config } from "../lib/types";

const CORES = [
  ["--nv-mint", "Verde Menta"], ["--nv-green", "Verde Principal"], ["--nv-green-dark", "Verde Escuro"], ["--nv-forest", "Verde Floresta"],
  ["--nv-bg", "Background"], ["--nv-card", "Cards"], ["--nv-border", "Bordas"], ["--nv-text", "Texto principal"], ["--nv-muted", "Texto secundário"],
];
const ATALHOS = [["Ctrl + K  ou  /", "Pesquisa global"], ["N", "Novo pedido"], ["Alt + 1…4", "Overview, Pedidos, Entregas, Pagamentos"], ["Esc", "Fecha janelas e menus"]];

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
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard titulo={<span className="flex items-center gap-2"><Store className="size-4 text-green" />Loja</span>} subtitulo="Usados no Overview, no Novo pedido e nas metas de entrega">
          {isLoading ? <LoadingSkeleton linhas={4} altura="h-10" /> : (
            <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); salvar.mutate(undefined); }}>
              <Field rotulo="Nome da loja" className="sm:col-span-2"><input className="input" value={f.nome_loja ?? ""} onChange={(e) => setF({ ...f, nome_loja: e.target.value })} required /></Field>
              <Field rotulo="Taxa de entrega (R$)"><input className="input" inputMode="decimal" value={f.taxa_entrega ?? ""} onChange={(e) => setF({ ...f, taxa_entrega: e.target.value })} /></Field>
              <Field rotulo="Tempo previsto de entrega (min)" dica="Meta usada nos cronômetros e alertas de atraso."><input className="input" inputMode="numeric" value={f.tempo_previsto_min ?? ""} onChange={(e) => setF({ ...f, tempo_previsto_min: e.target.value })} /></Field>
              <div className="flex justify-end sm:col-span-2"><Button type="submit" carregando={salvar.isPending}>Salvar alterações</Button></div>
            </form>
          )}
        </ChartCard>

        <ChartCard titulo={<span className="flex items-center gap-2"><Palette className="size-4 text-green" />Design system</span>} subtitulo="Tokens centralizados em web/src/styles/tokens.css">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {CORES.map(([v, n]) => (
              <div key={v} className="overflow-hidden rounded-lg border border-line">
                <div className="h-10" style={{ background: `var(${v})` }} />
                <p className="truncate px-2 py-1.5 text-[11px] font-semibold" title={v}>{n}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button tamanho="sm">Primário</Button><Button tamanho="sm" variante="secondary">Secundário</Button>
            <Button tamanho="sm" variante="outline">Contorno</Button><Button tamanho="sm" variante="danger">Perigo</Button>
          </div>
        </ChartCard>

        <ChartCard titulo={<span className="flex items-center gap-2"><Keyboard className="size-4 text-green" />Atalhos</span>} subtitulo="Para as operações mais frequentes">
          <ul className="divide-y divide-line">
            {ATALHOS.map(([k, d]) => (
              <li key={k} className="flex items-center justify-between py-2.5 text-[13px]"><span className="text-muted">{d}</span><kbd className="rounded-md border border-line bg-subtle px-2 py-0.5 text-[12px] font-semibold">{k}</kbd></li>
            ))}
          </ul>
        </ChartCard>

        <ChartCard titulo={<span className="flex items-center gap-2"><Database className="size-4 text-green" />Base de dados</span>}
          subtitulo={cfg?.dados_demo === "1" ? "A base atual contém dados de demonstração" : "Operando com dados reais"}>
          {cfg?.dados_demo === "1" ? (
            <div className="rounded-lg border border-danger/20 bg-danger-bg/60 p-4">
              <div className="flex items-center gap-2"><Badge tom="warning">Demonstração</Badge></div>
              <p className="mt-2 text-[13px] text-muted">Pedidos, clientes, pagamentos, movimentações e notificações foram gerados para demonstração. Apague-os para começar a operar. Restaurantes, produtos, entregadores, usuários e configurações são mantidos (o estoque volta a zero).</p>
              <Button className="mt-3" variante="danger" icone={<Trash2 />} onClick={() => setLimpar(true)}>Apagar base de demonstração</Button>
            </div>
          ) : <p className="text-[13px] text-muted">Nenhuma ação pendente. Os dados exibidos são os registrados pela operação.</p>}
        </ChartCard>
      </div>
      <ConfirmationModal aberto={limpar} fechar={() => setLimpar(false)} perigo rotulo="Apagar definitivamente" carregando={apagar.isPending}
        titulo="Apagar a base de demonstração?" texto="Todos os pedidos, clientes, pagamentos, movimentações de estoque e notificações serão apagados. Isso não pode ser desfeito."
        confirmar={() => apagar.mutate(undefined, { onSuccess: () => setLimpar(false) })} />
    </div>
  );
}
