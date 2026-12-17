import clsx from "clsx";
import { CartesianGrid, ComposedChart, Area, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useSaude } from "../lib/queries";
import { bytes, dec, duracao, num } from "../lib/format";
import { cor, tick } from "../lib/tema";
import type { Saude } from "../lib/types";
import { PageHeader } from "../components/layout/Topbar";
import { ChartCard, ChartTooltip, Legenda } from "../components/ui/ChartCard";
import { MetricCard, MetricStrip } from "../components/ui/MetricCard";
import { Badge } from "../components/ui/StatusBadge";
import { ErrorState, LoadingSkeleton } from "../components/ui/Feedback";
import { useConexao } from "../components/layout/AppLayout";

type St = "ok" | "falha" | "nao_configurado" | "degradado";
const ST: Record<St, { rotulo: string; tom: "success" | "danger" | "neutral" | "warning" }> = {
  ok: { rotulo: "Operacional", tom: "success" },
  degradado: { rotulo: "Degradado", tom: "warning" },
  falha: { rotulo: "Falha", tom: "danger" },
  nao_configurado: { rotulo: "Não configurado", tom: "neutral" },
};

const GRUPOS: Record<string, string> = {
  pedidos: "API de Pedidos", pagamentos: "API de Pagamentos", entregas: "API de Entregas", resumo: "API de Indicadores",
  graficos: "API de Gráficos", vendas: "API de Vendas", clientes: "API de Clientes", produtos: "API de Produtos",
  restaurantes: "API de Restaurantes", estoque: "API de Estoque", usuarios: "API de Usuários", notificacoes: "API de Notificações",
  busca: "Busca global", analytics: "API de Analytics", saude: "Health check", config: "Configuração", relatorios: "Exportação",
  entregadores: "API de Entregadores", web: "Interface web", demo: "Base de demonstração",
};

function geral(s: Saude): St {
  if (s.banco.status === "falha") return "falha";
  if (Object.values(s.http.por_grupo).some((g) => g.status === "falha") || Object.values(s.externos).some((e) => e.status === "falha")) return "degradado";
  return "ok";
}

export default function Monitoramento() {
  const { data: s, error, refetch, dataUpdatedAt } = useSaude();
  const conexao = useConexao();
  if (error && !s) return <div className="card"><ErrorState erro={error} tentar={refetch} /></div>;
  if (!s) return <LoadingSkeleton linhas={5} altura="h-24" />;

  const st = geral(s);
  const grupos = Object.entries(s.http.por_grupo).filter(([g]) => g !== "eventos").sort((a, b) => b[1].requisicoes - a[1].requisicoes);
  const taxaErro = s.http.requisicoes ? (s.http.erros_5xx / s.http.requisicoes) * 100 : 0;
  const serie = s.http.serie.map((p) => ({ ...p, hora: new Date(p.t * 1000).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) }));
  const servicos: { nome: string; descricao: string; status: St; detalhe?: string }[] = [
    { nome: "Servidor HTTP", descricao: `${s.processo.sistema} · ${num(s.processo.threads)} threads`, status: "ok" },
    { nome: s.banco.motor, descricao: s.banco.latencia_ms !== undefined ? `Consulta de verificação em ${dec(s.banco.latencia_ms, 2)} ms · ${bytes(s.banco.tamanho_bytes)}` : "Sem resposta", status: s.banco.status, detalhe: s.banco.detalhe },
    { nome: "PostgreSQL", descricao: s.externos.postgresql.latencia_ms !== undefined ? `Conexão TCP em ${dec(s.externos.postgresql.latencia_ms)} ms` : "Banco externo", status: s.externos.postgresql.status, detalhe: s.externos.postgresql.detalhe },
    { nome: "RabbitMQ", descricao: s.externos.rabbitmq.latencia_ms !== undefined ? `Conexão TCP em ${dec(s.externos.rabbitmq.latencia_ms)} ms` : "Mensageria externa", status: s.externos.rabbitmq.status, detalhe: s.externos.rabbitmq.detalhe },
  ];

  return (
    <div className="space-y-6">
      <PageHeader titulo="Monitoramento"
        descricao={<>Medições reais deste servidor, atualizadas a cada 5 s · última coleta às <span className="num">{new Date(dataUpdatedAt).toLocaleTimeString("pt-BR")}</span></>}
        acoes={<Badge tom={ST[st].tom} variante="etiqueta" className="h-7 px-2 text-[12.5px]">{st === "ok" ? "Todos os sistemas operacionais" : ST[st].rotulo}</Badge>} />

      <MetricStrip>
        <MetricCard rotulo="Tempo no ar" valor={duracao(s.processo.uptime_s)} comparacao={`PID ${s.processo.pid} · Python ${s.processo.python}`} />
        <MetricCard rotulo="Memória do processo" valor={bytes(s.processo.memoria?.atual)}
          comparacao={s.processo.memoria ? `pico ${bytes(s.processo.memoria.pico)} · ${s.processo.threads} threads` : "leitura indisponível neste sistema"} />
        <MetricCard rotulo="Latência da API (p95)" valor={s.http.p95_ms !== null ? `${dec(s.http.p95_ms)} ms` : "—"}
          comparacao={s.http.p50_ms !== null ? `mediana ${dec(s.http.p50_ms)} ms · ${num(s.http.ultimos_5min)} req. em 5 min` : "sem requisições nos últimos 5 min"} />
        <MetricCard rotulo="Erros do servidor (5xx)" valor={num(s.http.erros_5xx)}
          comparacao={`${dec(taxaErro, 2)}% de ${num(s.http.requisicoes)} requisições · ${num(s.http.erros_4xx)} recusadas (4xx)`} />
      </MetricStrip>

      <div className="grid items-start gap-6 xl:grid-cols-3">
        <ChartCard className="xl:col-span-2" titulo="Tráfego e latência" subtitulo="Janelas de 10 s nos últimos 5 minutos, sem o canal de eventos"
          acoes={<Legenda itens={[{ rotulo: "Requisições", cor: cor.principal }, { rotulo: "Latência mediana", cor: cor.escuro, tracejado: true }]} />}>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={serie} margin={{ top: 6, right: 0, bottom: 0, left: -12 }}>
                <CartesianGrid stroke={cor.grade} vertical={false} />
                <XAxis dataKey="hora" tickLine={false} axisLine={{ stroke: cor.grade }} tick={tick()} minTickGap={48} dy={4} />
                <YAxis yAxisId="r" tickLine={false} axisLine={false} tick={tick()} allowDecimals={false} />
                <YAxis yAxisId="l" orientation="right" tickLine={false} axisLine={false} tick={tick()} unit=" ms" width={56} />
                <Tooltip content={<ChartTooltip formatar={(v, c) => (c === "req" ? `${num(v)} req.` : `${dec(v)} ms`)} />} />
                <Area yAxisId="r" type="monotone" dataKey="req" name="Requisições" stroke={cor.principal} strokeWidth={1.75} fill={cor.principal} fillOpacity={0.06} isAnimationActive={false} />
                <Line yAxisId="l" type="monotone" dataKey="p50" name="Latência mediana" stroke={cor.escuro} strokeWidth={1.25} strokeDasharray="4 3" dot={false} connectNulls isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard titulo="Infraestrutura" subtitulo="Dependências do backend" corpo="p-0">
          <ul className="divide-y divide-line">
            {servicos.map((x) => (
              <li key={x.nome} className="px-5 py-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[13px] font-medium">{x.nome}</p>
                  <Badge tom={ST[x.status].tom}>{ST[x.status].rotulo}</Badge>
                </div>
                <p className="text-[12px] text-muted">{x.descricao}</p>
                {x.detalhe && <p className="mt-0.5 break-words text-[12px] text-faint">{x.detalhe}</p>}
              </li>
            ))}
          </ul>
        </ChartCard>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-3">
        <ChartCard titulo="Eventos em tempo real" subtitulo="Barramento interno (SSE)" corpo="p-0">
          <dl className="divide-y divide-line text-[13px]">
            {([["Publicados", s.eventos.publicados], ["Entregues", s.eventos.entregues], ["Clientes conectados", s.eventos.assinantes], ["Falhas de entrega", s.eventos.falhas_entrega]] as [string, number][]).map(([l, v]) => (
              <div key={l} className="flex items-center justify-between px-5 py-2.5">
                <dt className="text-muted">{l}</dt>
                <dd className={clsx("font-medium num", l === "Falhas de entrega" && v > 0 && "text-danger")}>{num(v)}</dd>
              </div>
            ))}
            <div className="flex items-center justify-between px-5 py-2.5">
              <dt className="text-muted">Esta aba</dt>
              <dd><Badge tom={conexao === "conectado" ? "success" : "warning"}>{conexao === "conectado" ? "Recebendo eventos" : "Reconectando"}</Badge></dd>
            </div>
          </dl>
        </ChartCard>
        <ChartCard className="xl:col-span-2" titulo="Disponibilidade das APIs" subtitulo="Contadores desde que o servidor iniciou · p95 dos últimos 5 minutos" corpo="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead><tr className="border-b border-line bg-sidebar text-[12px] text-muted">
                <th className="py-2 pl-5 font-medium">Serviço</th><th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 text-right font-medium">Requisições</th><th className="px-3 py-2 text-right font-medium">Erros 5xx</th><th className="py-2 pr-5 text-right font-medium">p95</th>
              </tr></thead>
              <tbody className="divide-y divide-line">
                {grupos.map(([g, d]) => (
                  <tr key={g}>
                    <td className="py-2.5 pl-5"><p className="font-medium">{GRUPOS[g] ?? g}</p><p className="text-[12px] text-faint">{g === "web" ? "/" : `/api/${g}`}</p></td>
                    <td className="px-3"><Badge tom={ST[d.status].tom}>{ST[d.status].rotulo}</Badge></td>
                    <td className="px-3 text-right num">{num(d.requisicoes)}</td>
                    <td className={clsx("px-3 text-right num", d.erros ? "font-medium text-danger" : "text-muted")}>{num(d.erros)}</td>
                    <td className="pr-5 text-right num">{d.p95_ms !== null ? `${dec(d.p95_ms)} ms` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>
      <p className="text-[12px] text-faint">
        Os indicadores vêm do próprio processo do Nativus. RabbitMQ e PostgreSQL só são verificados quando configurados em NATIVUS_RABBITMQ_URL e NATIVUS_POSTGRES_URL; nenhum número de infraestrutura é estimado.
      </p>
    </div>
  );
}
