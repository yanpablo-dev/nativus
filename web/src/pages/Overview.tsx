import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import clsx from "clsx";
import { ArrowRight } from "lucide-react";
import { useConfig, useEntregas, useResumo, useUsuarios } from "../lib/queries";
import { usePeriodo, useUsuarioAtualId } from "../lib/store";
import { dec, minutosDesde, moeda, num } from "../lib/format";
import type { Pedido, StatusPedido } from "../lib/types";
import { MetricCard, MetricStrip } from "../components/ui/MetricCard";
import { ChartCard } from "../components/ui/ChartCard";
import { Button } from "../components/ui/Button";
import { PeriodSelect } from "../components/ui/PeriodSelect";
import { ErrorState } from "../components/ui/Feedback";
import { GraficoVendas } from "../components/charts/GraficoVendas";
import { GraficoPedidos } from "../components/charts/GraficoPedidos";
import { GraficoMetodos } from "../components/charts/GraficoMetodos";
import { TabelaPedidos } from "../components/pedidos/TabelaPedidos";
import { PageHeader } from "../components/layout/Topbar";

function useRelogio() {
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setAgora(new Date()), 30_000); return () => clearInterval(t); }, []);
  return agora;
}

const ETAPAS: { status: StatusPedido; rotulo: string }[] = [
  { status: "novo", rotulo: "Pendentes" },
  { status: "confirmado", rotulo: "Confirmados" },
  { status: "preparo", rotulo: "Em preparo" },
  { status: "em_rota", rotulo: "Em rota" },
];

/**
 * Fluxo da operação agora: quantos pedidos estão em cada etapa, há quanto tempo o mais antigo espera
 * e quantos já passaram da meta de entrega.
 */
function FluxoAgora() {
  useRelogio();
  const { data: ent, isLoading } = useEntregas();
  const nav = useNavigate();
  const meta = ent?.tempo_previsto_min ?? 0;
  const atrasados = ent?.ativos.filter((p) => minutosDesde(p.criado_em) > meta).length ?? 0;
  const semEntregador = new Set(ent?.aguardando_entregador.map((p) => p.id));
  const maisAntigo = (lista: Pedido[]) => lista.reduce((m, p) => Math.max(m, minutosDesde(p.criado_em)), 0);

  return (
    <section className="card overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-5 py-3">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h2 className="text-[14px] font-semibold">Operação agora</h2>
          <p className="text-[12.5px] text-muted">
            {ent ? <><span className="num">{num(ent.ativos.length)}</span> pedido(s) em andamento · meta de entrega {meta} min</> : "Carregando…"}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {atrasados > 0 && (
            <span className="inline-flex h-[22px] items-center gap-1.5 rounded-[4px] border border-[#F2D3CF] bg-danger-bg px-1.5 text-[12px] font-medium text-danger">
              <span className="size-1.5 rounded-full bg-danger-dot" />{atrasados} acima da meta
            </span>
          )}
          <Button variante="ghost" tamanho="sm" onClick={() => nav("/entregas")}>Painel de entregas <ArrowRight /></Button>
        </div>
      </header>
      <div className="-mb-px -mr-px grid grid-cols-2 md:grid-cols-5 [&>*]:border-b [&>*]:border-r [&>*]:border-line">
        {ETAPAS.map((e, i) => {
          const lista = ent?.ativos.filter((p) => p.status === e.status) ?? [];
          const espera = maisAntigo(lista);
          const sem = lista.filter((p) => semEntregador.has(p.id)).length;
          return (
            <button key={e.status} onClick={() => nav("/entregas")} className="group relative flex flex-col items-start justify-start px-5 py-4 text-left transition-colors hover:bg-[#F8F9F7]">
              <p className="flex items-center gap-2 text-[12.5px] text-muted">
                <span className="text-[11px] text-faint num">{i + 1}</span>{e.rotulo}
              </p>
              {isLoading ? <div className="skeleton mt-1.5 h-7 w-12 rounded" /> : (
                <p className={clsx("mt-1 text-[26px] font-semibold leading-8 num", !lista.length && "text-faint")}>{num(lista.length)}</p>
              )}
              <p className={clsx("mt-0.5 text-[12px]", espera > meta ? "text-danger" : "text-faint")}>
                {lista.length ? `mais antigo há ${espera} min` : "nenhum"}
                {sem > 0 && <span className="text-warning"> · {sem} sem entregador</span>}
              </p>
              {i < ETAPAS.length - 1 && <ArrowRight className="absolute right-[-7px] top-1/2 z-10 hidden size-3.5 -translate-y-1/2 bg-card text-line-strong md:block" />}
            </button>
          );
        })}
        <div className="col-span-2 bg-sidebar px-5 py-4 md:col-span-1">
          <p className="text-[12.5px] text-muted">Entregues hoje</p>
          {isLoading ? <div className="skeleton mt-1.5 h-7 w-12 rounded" /> : <p className="mt-1 text-[26px] font-semibold leading-8 text-green-dark num">{num(ent?.concluidas_hoje)}</p>}
          <p className="mt-0.5 text-[12px] text-faint">{ent?.tempo_medio_min ? `${dec(ent.tempo_medio_min)} min em média (7 dias)` : "desde 00h"}</p>
        </div>
      </div>
    </section>
  );
}

export default function Overview() {
  const [dias] = usePeriodo();
  const agora = useRelogio();
  const { data, isLoading, error, refetch } = useResumo(dias);
  const { data: cfg } = useConfig();
  const { data: usuarios } = useUsuarios();
  const [uid] = useUsuarioAtualId();
  const nav = useNavigate();
  const k = data?.kpis;
  const comp = `vs. ${dias} dias anteriores`;
  const h = agora.getHours();
  const saud = h < 5 ? "Boa madrugada" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  const nome = usuarios?.find((u) => u.id === uid)?.nome.split(" ")[0];
  const dataTxt = agora.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  const data_ = dataTxt.charAt(0).toUpperCase() + dataTxt.slice(1);
  const taxaCanc = k && k.pedidos.valor ? (k.cancelados.valor / k.pedidos.valor) * 100 : 0;

  return (
    <div className="space-y-6">
      <PageHeader titulo={`${saud}${nome ? `, ${nome}` : ""}`}
        descricao={`${data_} · ${cfg?.nome_loja ?? "Nativus"}`} />

      <FluxoAgora />

      <div>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold">Resultado do período</h2>
            <p className="text-[12.5px] text-muted">Últimos {dias} dias comparados com os {dias} dias anteriores</p>
          </div>
          <PeriodSelect />
        </div>
        {error ? <div className="card"><ErrorState erro={error} tentar={refetch} /></div> : (
          <MetricStrip>
            <MetricCard carregando={isLoading} rotulo="Vendas" onClick={() => nav("/relatorios")}
              valor={moeda(k?.receita.valor)} atual={k?.receita.valor} anterior={k?.receita.anterior} serie={k?.receita.serie}
              comparacao={k && `${moeda(k.receita.anterior)} ${comp}`} />
            <MetricCard carregando={isLoading} rotulo="Pedidos" onClick={() => nav("/pedidos")}
              valor={num(k?.pedidos.valor)} atual={k?.pedidos.valor} anterior={k?.pedidos.anterior} serie={k?.pedidos.serie}
              comparacao={k && `${num(k.pedidos.hoje)} hoje · ${num(k.pedidos.ontem_mesma_hora)} ontem até esta hora`} />
            <MetricCard carregando={isLoading} rotulo="Ticket médio"
              valor={moeda(k?.ticket.valor)} atual={k?.ticket.valor} anterior={k?.ticket.anterior} serie={k?.ticket.serie}
              comparacao={k && `${moeda(k.ticket.anterior)} ${comp}`} />
            <MetricCard carregando={isLoading} rotulo="Cancelamentos" inverso
              valor={num(k?.cancelados.valor)} atual={k?.cancelados.valor} anterior={k?.cancelados.anterior} serie={k?.cancelados.serie}
              comparacao={k && `${dec(taxaCanc)}% dos pedidos do período`} />
          </MetricStrip>
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <GraficoVendas className="xl:col-span-2" />
        <GraficoMetodos dias={dias} />
      </div>
      <GraficoPedidos dias={dias} />

      <ChartCard corpo="p-0 pt-4" titulo="Pedidos recentes" subtitulo="Clique em um pedido para ver os detalhes"
        acoes={<Button variante="outline" tamanho="sm" onClick={() => nav("/pedidos")}>Ver todos</Button>}>
        <TabelaPedidos limite={8} />
      </ChartCard>
    </div>
  );
}
