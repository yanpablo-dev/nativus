import clsx from "clsx";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, AlertTriangle, CheckCircle2, Cpu, Database, Gauge, HardDrive, MinusCircle, Radio, Server, Timer, XCircle, Zap } from "lucide-react";
import { useSaude } from "../lib/queries";
import { bytes, dec, duracao, num } from "../lib/format";
import { cor } from "../lib/tema";
import type { Saude } from "../lib/types";
import { PageHeader } from "../components/layout/Topbar";
import { ChartCard, ChartTooltip } from "../components/ui/ChartCard";
import { MetricCard } from "../components/ui/MetricCard";
import { Badge } from "../components/ui/StatusBadge";
import { ErrorState, LoadingSkeleton } from "../components/ui/Feedback";
import { useConexao } from "../components/layout/AppLayout";

type St = "ok" | "falha" | "nao_configurado" | "degradado";
const ST: Record<St, { rotulo: string; tom: "success" | "danger" | "neutral" | "warning"; icone: React.ReactNode }> = {
  ok: { rotulo: "Operacional", tom: "success", icone: <CheckCircle2 className="text-green" /> },
  degradado: { rotulo: "Degradado", tom: "warning", icone: <AlertTriangle className="text-warning-dot" /> },
  falha: { rotulo: "Falha", tom: "danger", icone: <XCircle className="text-danger" /> },
  nao_configurado: { rotulo: "Não configurado", tom: "neutral", icone: <MinusCircle className="text-faint" /> },
};

const GRUPOS: Record<string, string> = {
  pedidos: "API de Pedidos", pagamentos: "API de Pagamentos", entregas: "API de Entregas", resumo: "API de Indicadores",
  graficos: "API de Gráficos", vendas: "API de Vendas", clientes: "API de Clientes", produtos: "API de Produtos",
  restaurantes: "API de Restaurantes", estoque: "API de Estoque", usuarios: "API de Usuários", notificacoes: "API de Notificações",
  busca: "Busca global", analytics: "API de Analytics", saude: "Health check", config: "Configuração", relatorios: "Exportação",
  entregadores: "API de Entregadores", web: "Interface web", demo: "Base de demonstração",
};

function Servico({ nome, descricao, status, detalhe, icone }: { nome: string; descricao: string; status: St; detalhe?: string; icone: React.ReactNode }) {
  const s = ST[status];
  return (
    <div className="flex items-start gap-3 rounded-lg border border-line p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-subtle text-muted [&_svg]:size-5">{icone}</span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{nome}</p><Badge tom={s.tom}>{s.rotulo}</Badge></div>
        <p className="text-[12px] text-muted">{descricao}</p>
        {detalhe && <p className="mt-1 break-words text-[11.5px] text-faint">{detalhe}</p>}
      </div>
    </div>
  );
}

function geral(s: Saude): St {
  if (s.banco.status === "falha") return "falha";
  if (Object.values(s.http.por_grupo).some((g) => g.status === "falha") || Object.values(s.externos).some((e) => e.status === "falha")) return "degradado";
  return "ok";
}

export default function Monitoramento() {
  const { data: s, error, refetch, dataUpdatedAt } = useSaude();
  const conexao = useConexao();
  if (error && !s) return <div className="card"><ErrorState erro={error} tentar={refetch} /></div>;
  if (!s) return <LoadingSkeleton linhas={5} altura="h-28" />;

  const st = geral(s);
  const grupos = Object.entries(s.http.por_grupo).filter(([g]) => g !== "eventos").sort((a, b) => b[1].requisicoes - a[1].requisicoes);
  const taxaErro = s.http.requisicoes ? (s.http.erros_5xx / s.http.requisicoes) * 100 : 0;
  const serie = s.http.serie.map((p) => ({ ...p, hora: new Date(p.t * 1000).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) }));

  return (
    <div>
      <PageHeader titulo={<>Nativus <span className="text-green">System Health</span></>}
        descricao={<>Medições reais deste servidor, atualizadas a cada 5 s · última coleta {new Date(dataUpdatedAt).toLocaleTimeString("pt-BR")}</>}
        acoes={<Badge tom={ST[st].tom} className="h-8 px-3 text-[12.5px]">{st === "ok" ? "Todos os sistemas operacionais" : ST[st].rotulo}</Badge>} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard indice={0} rotulo="Tempo no ar" icone={<Server />} valor={duracao(s.processo.uptime_s)} comparacao={`PID ${s.processo.pid} · Python ${s.processo.python}`} />
        <MetricCard indice={1} rotulo="Memória do processo" icone={<Cpu />} valor={bytes(s.processo.memoria?.atual)}
          comparacao={s.processo.memoria ? `pico ${bytes(s.processo.memoria.pico)} · ${s.processo.threads} threads` : "leitura indisponível neste sistema"} />
        <MetricCard indice={2} rotulo="Latência da API (p95)" icone={<Timer />} valor={s.http.p95_ms !== null ? `${dec(s.http.p95_ms)} ms` : "—"}
          comparacao={s.http.p50_ms !== null ? `mediana ${dec(s.http.p50_ms)} ms · ${num(s.http.ultimos_5min)} req. em 5 min` : "sem requisições nos últimos 5 min"} />
        <MetricCard indice={3} rotulo="Falhas de comunicação" icone={<AlertTriangle />} valor={num(s.http.erros_5xx)}
          comparacao={`${dec(taxaErro, 2)}% das ${num(s.http.requisicoes)} requisições · ${num(s.http.erros_4xx)} recusadas (4xx)`} />
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-3">
        <ChartCard className="xl:col-span-2" titulo="Tráfego e latência" subtitulo="Janelas de 10 s nos últimos 5 minutos (exclui o canal de eventos)">
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={serie} margin={{ top: 6, right: 4, bottom: 0, left: -12 }}>
                <defs><linearGradient id="gs" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={cor.principal} stopOpacity={0.3} /><stop offset="100%" stopColor={cor.menta} stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid stroke={cor.grade} vertical={false} />
                <XAxis dataKey="hora" tickLine={false} axisLine={false} tick={{ fill: cor.texto, fontSize: 10.5 }} minTickGap={40} dy={6} />
                <YAxis yAxisId="r" tickLine={false} axisLine={false} tick={{ fill: cor.texto, fontSize: 11 }} allowDecimals={false} />
                <YAxis yAxisId="l" orientation="right" tickLine={false} axisLine={false} tick={{ fill: cor.texto, fontSize: 11 }} unit=" ms" width={56} />
                <Tooltip content={<ChartTooltip formatar={(v, c) => (c === "req" ? `${num(v)} req.` : `${dec(v)} ms`)} />} />
                <Area yAxisId="r" type="monotone" dataKey="req" name="Requisições" stroke={cor.principal} strokeWidth={2} fill="url(#gs)" isAnimationActive={false} />
                <Area yAxisId="l" type="monotone" dataKey="p50" name="Latência mediana" stroke={cor.escuro} strokeWidth={1.5} fill="none" connectNulls isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
        <ChartCard titulo="Infraestrutura" subtitulo="Dependências do backend" corpo="px-5 pb-5 space-y-3">
          <Servico nome="Servidor HTTP" descricao={`${s.processo.sistema} · ${num(s.processo.threads)} threads`} status="ok" icone={<Server />} />
          <Servico nome={s.banco.motor} descricao={s.banco.latencia_ms !== undefined ? `Consulta de verificação em ${dec(s.banco.latencia_ms, 2)} ms · ${bytes(s.banco.tamanho_bytes)}` : "Sem resposta"}
            status={s.banco.status} detalhe={s.banco.detalhe} icone={<HardDrive />} />
          <Servico nome="PostgreSQL" descricao={s.externos.postgresql.latencia_ms !== undefined ? `Conexão TCP em ${dec(s.externos.postgresql.latencia_ms)} ms` : "Banco externo"}
            status={s.externos.postgresql.status} detalhe={s.externos.postgresql.detalhe} icone={<Database />} />
          <Servico nome="RabbitMQ" descricao={s.externos.rabbitmq.latencia_ms !== undefined ? `Conexão TCP em ${dec(s.externos.rabbitmq.latencia_ms)} ms` : "Mensageria externa"}
            status={s.externos.rabbitmq.status} detalhe={s.externos.rabbitmq.detalhe} icone={<Radio />} />
        </ChartCard>
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-3">
        <ChartCard titulo="Eventos em tempo real" subtitulo="Barramento interno (SSE)" corpo="px-5 pb-5">
          <dl className="grid grid-cols-2 gap-3">
            {[["Publicados", s.eventos.publicados, <Zap key="z" />], ["Entregues", s.eventos.entregues, <Activity key="a" />],
              ["Clientes conectados", s.eventos.assinantes, <Gauge key="g" />], ["Falhas de entrega", s.eventos.falhas_entrega, <AlertTriangle key="f" />]].map(([l, v, i]) => (
              <div key={String(l)} className="rounded-lg border border-line p-3">
                <dt className="flex items-center gap-1.5 text-[12px] text-muted [&_svg]:size-3.5">{i}{l}</dt>
                <dd className="text-[20px] font-extrabold num">{num(v as number)}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 flex items-center gap-2 text-[12px] text-muted">
            Esta aba: <Badge tom={conexao === "conectado" ? "success" : "warning"}>{conexao === "conectado" ? "recebendo eventos" : "reconectando"}</Badge>
          </p>
        </ChartCard>
        <ChartCard className="xl:col-span-2" titulo="Disponibilidade das APIs" subtitulo="Contadores desde que o servidor iniciou · p95 dos últimos 5 minutos" corpo="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead><tr className="border-y border-line bg-subtle/60 text-[11px] uppercase tracking-wide text-muted">
                <th className="px-5 py-2.5 font-semibold">Serviço</th><th className="px-4 font-semibold">Status</th>
                <th className="px-4 text-right font-semibold">Requisições</th><th className="px-4 text-right font-semibold">Erros 5xx</th><th className="px-5 text-right font-semibold">p95</th>
              </tr></thead>
              <tbody>
                {grupos.map(([g, d]) => (
                  <tr key={g} className="border-b border-line last:border-0">
                    <td className="px-5 py-3"><p className="font-semibold">{GRUPOS[g] ?? g}</p><p className="text-[11.5px] text-faint">{g === "web" ? "/" : `/api/${g}`}</p></td>
                    <td className="px-4"><span className="inline-flex items-center gap-1.5 [&_svg]:size-4">{ST[d.status].icone}{ST[d.status].rotulo}</span></td>
                    <td className="px-4 text-right num">{num(d.requisicoes)}</td>
                    <td className={clsx("px-4 text-right num", d.erros && "font-bold text-danger")}>{num(d.erros)}</td>
                    <td className="px-5 text-right num">{d.p95_ms !== null ? `${dec(d.p95_ms)} ms` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>
      <p className="mt-6 text-[12px] text-faint">
        Os indicadores acima vêm do próprio processo do Nativus. RabbitMQ e PostgreSQL só são verificados quando configurados em NATIVUS_RABBITMQ_URL e NATIVUS_POSTGRES_URL; nenhum número de infraestrutura é estimado.
      </p>
    </div>
  );
}
