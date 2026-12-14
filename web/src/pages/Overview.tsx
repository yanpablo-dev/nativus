import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Bike, CalendarDays, ChefHat, Clock3, DollarSign, Plus, Receipt, ShoppingBag, Truck } from "lucide-react";
import { useConfig, useEntregas, useResumo, useUsuarios } from "../lib/queries";
import { usePeriodo, useUsuarioAtualId } from "../lib/store";
import { moeda, num } from "../lib/format";
import { MetricCard } from "../components/ui/MetricCard";
import { ChartCard } from "../components/ui/ChartCard";
import { Button } from "../components/ui/Button";
import { PeriodSelect } from "../components/ui/PeriodSelect";
import { ErrorState } from "../components/ui/Feedback";
import { GraficoVendas } from "../components/charts/GraficoVendas";
import { GraficoPedidos } from "../components/charts/GraficoPedidos";
import { GraficoMetodos } from "../components/charts/GraficoMetodos";
import { TabelaPedidos } from "../components/pedidos/TabelaPedidos";
import { useAcoesPedido } from "../components/pedidos/AcoesPedido";
import { IndicadorConexao } from "../components/layout/Topbar";
import { useConexao } from "../components/layout/AppLayout";

function useRelogio() {
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setAgora(new Date()), 30_000); return () => clearInterval(t); }, []);
  return agora;
}

function Saudacao() {
  const agora = useRelogio();
  const { data: cfg } = useConfig();
  const { data: usuarios } = useUsuarios();
  const [uid] = useUsuarioAtualId();
  const { data: ent } = useEntregas();
  const conexao = useConexao();
  const { novoPedido } = useAcoesPedido();
  const nav = useNavigate();
  const h = agora.getHours();
  const saud = h < 5 ? "Boa madrugada" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  const nome = usuarios?.find((u) => u.id === uid)?.nome.split(" ")[0];
  const dataExtenso = agora.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const data = dataExtenso.charAt(0).toUpperCase() + dataExtenso.slice(1);
  const atrasados = ent?.ativos.filter((p) => (Date.now() - new Date(p.criado_em.replace(" ", "T")).getTime()) / 60000 > ent.tempo_previsto_min).length ?? 0;

  const resumo = [
    { icone: <ChefHat />, rotulo: "na cozinha", valor: ent ? ent.ativos.filter((p) => p.status !== "em_rota").length : null },
    { icone: <Truck />, rotulo: "em rota", valor: ent ? ent.ativos.filter((p) => p.status === "em_rota").length : null },
    { icone: <Bike />, rotulo: "aguardando entregador", valor: ent?.aguardando_entregador.length ?? null },
    { icone: <Clock3 />, rotulo: "entregues hoje", valor: ent?.concluidas_hoje ?? null },
  ];

  return (
    <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}
      className="relative mb-8 overflow-hidden rounded-[28px] bg-[linear-gradient(135deg,var(--nv-hero-from),var(--nv-hero-to))] p-6 text-white shadow-[0_30px_60px_-30px_rgba(6,78,59,.7)] sm:p-8">
      {/* brilhos e grade decorativos */}
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-mint/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 left-1/3 size-80 rounded-full bg-green/30 blur-3xl" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:32px_32px] [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_70%)]" />
      <div className="relative flex flex-wrap items-start justify-between gap-5">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-mint/80"><CalendarDays className="size-3.5" />{data}</p>
          <h1 className="mt-2 text-[28px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[38px]">
            {saud}{nome ? `, ${nome}` : ""}
          </h1>
          <p className="mt-1 text-[14px] text-white/70">
            <b className="font-semibold text-mint">{cfg?.nome_loja ?? "Nativus"}</b> ·{" "}
            {ent ? (ent.ativos.length ? `${num(ent.ativos.length)} pedido(s) em andamento agora` : "nenhum pedido em andamento agora") : "carregando a operação…"}
            {atrasados > 0 && <b className="ml-1 rounded-full bg-danger-dot/90 px-2 py-0.5 text-[12px] text-white">{atrasados} acima do tempo previsto</b>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <IndicadorConexao estado={conexao} escuro />
          <button onClick={() => nav("/entregas")}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-white/10 px-4 text-[13px] font-semibold text-white ring-1 ring-white/15 transition-colors hover:bg-white/20">
            <Truck className="size-4" />Entregas
          </button>
          <button onClick={novoPedido}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-mint px-4 text-[13px] font-bold text-forest transition-transform hover:-translate-y-0.5">
            <Plus className="size-4" strokeWidth={2.6} />Novo pedido
          </button>
        </div>
      </div>
      <div className="relative mt-7 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {resumo.map((r, i) => (
          <motion.div key={r.rotulo} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.06 }}
            className="flex items-center gap-3 rounded-2xl bg-white/[0.08] px-4 py-3 ring-1 ring-white/10 backdrop-blur">
            <span className="grid size-9 place-items-center rounded-xl bg-mint/15 text-mint [&_svg]:size-[18px]">{r.icone}</span>
            <div className="leading-tight">
              <p className="text-[22px] font-extrabold num">{r.valor === null ? "—" : num(r.valor)}</p>
              <p className="text-[11.5px] text-white/60">{r.rotulo}</p>
            </div>
          </motion.div>
        ))}
      </div>
    </motion.section>
  );
}

export default function Overview() {
  const [dias] = usePeriodo();
  const { data, isLoading, error, refetch } = useResumo(dias);
  const nav = useNavigate();
  const k = data?.kpis;
  const comp = `vs. ${dias} dias anteriores`;
  const andamento = k?.andamento;
  const totalEtapas = andamento ? andamento.aguardando_preparo + andamento.preparando + andamento.em_entrega : 0;

  return (
    <div>
      <Saudacao />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-bold tracking-tight">Indicadores</h2>
          <p className="text-[12.5px] text-muted">Últimos {dias} dias comparados com o período anterior</p>
        </div>
        <PeriodSelect />
      </div>

      {error ? <div className="card"><ErrorState erro={error} tentar={refetch} /></div> : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard indice={0} carregando={isLoading} rotulo="Vendas totais" icone={<DollarSign />}
            valor={moeda(k?.receita.valor)} atual={k?.receita.valor} anterior={k?.receita.anterior} serie={k?.receita.serie}
            comparacao={k && `${moeda(k.receita.anterior)} ${comp}`} onClick={() => nav("/relatorios")} />
          <MetricCard indice={1} carregando={isLoading} rotulo="Pedidos realizados" icone={<ShoppingBag />}
            valor={num(k?.pedidos.valor)} atual={k?.pedidos.valor} anterior={k?.pedidos.anterior} serie={k?.pedidos.serie}
            comparacao={k && `${num(k.pedidos.hoje)} hoje · ${num(k.pedidos.ontem_mesma_hora)} ontem até esta hora`} onClick={() => nav("/pedidos")} />
          <MetricCard indice={2} carregando={isLoading} rotulo="Pedidos em andamento" icone={<Clock3 />}
            valor={num(andamento?.valor)} comparacao="agora, em tempo real" onClick={() => nav("/entregas")}
            rodape={andamento && (
              <div>
                <div className="mb-2.5 flex h-2 overflow-hidden rounded-full bg-subtle">
                  {totalEtapas > 0 && <>
                    <span className="bg-warning-dot transition-all" style={{ width: `${(andamento.aguardando_preparo / totalEtapas) * 100}%` }} />
                    <span className="bg-violet-dot transition-all" style={{ width: `${(andamento.preparando / totalEtapas) * 100}%` }} />
                    <span className="bg-green transition-all" style={{ width: `${(andamento.em_entrega / totalEtapas) * 100}%` }} />
                  </>}
                </div>
                <dl className="grid grid-cols-3 gap-1 text-[11.5px]">
                  <div><dt className="text-muted">Aguardando</dt><dd className="font-bold num">{num(andamento.aguardando_preparo)}</dd></div>
                  <div><dt className="text-muted">Preparando</dt><dd className="font-bold num">{num(andamento.preparando)}</dd></div>
                  <div><dt className="text-muted">Em entrega</dt><dd className="font-bold num">{num(andamento.em_entrega)}</dd></div>
                </dl>
              </div>
            )} />
          <MetricCard indice={3} carregando={isLoading} rotulo="Ticket médio" icone={<Receipt />}
            valor={moeda(k?.ticket.valor)} atual={k?.ticket.valor} anterior={k?.ticket.anterior} serie={k?.ticket.serie}
            comparacao={k && `${moeda(k.ticket.anterior)} ${comp}`} />
        </div>
      )}

      <div className="mb-4 mt-8">
        <h2 className="text-[17px] font-bold tracking-tight">Análise operacional</h2>
        <p className="text-[12.5px] text-muted">Vendas, volume de pedidos e formas de pagamento</p>
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <GraficoVendas className="xl:col-span-2" indice={0} />
        <GraficoMetodos dias={dias} indice={1} />
        <GraficoPedidos dias={dias} className="xl:col-span-3" indice={2} />
      </div>

      <ChartCard className="mt-8" corpo="p-0" titulo="Pedidos recentes" subtitulo="Clique em um pedido para ver os detalhes"
        acoes={<Button variante="secondary" tamanho="sm" onClick={() => nav("/pedidos")}>Ver todos <ArrowRight /></Button>}>
        <TabelaPedidos limite={8} />
      </ChartCard>
    </div>
  );
}
