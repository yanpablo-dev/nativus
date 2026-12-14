import { useEffect, useState } from "react";
import clsx from "clsx";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowRight, Bike, CheckCircle2, Clock3, Pencil, Plus, Timer, Truck, UserPlus, Users } from "lucide-react";
import { api } from "../lib/api";
import { useAcao, useEntregas } from "../lib/queries";
import { dataHora, dec, hora, minutosDesde, moeda, num } from "../lib/format";
import { STATUS_PEDIDO } from "../lib/status";
import { cor } from "../lib/tema";
import type { Entregador, Pedido, StatusPedido } from "../lib/types";
import { PageHeader } from "../components/layout/Topbar";
import { MetricCard } from "../components/ui/MetricCard";
import { ChartCard, ChartTooltip } from "../components/ui/ChartCard";
import { Badge, StatusBadge } from "../components/ui/StatusBadge";
import { Button, IconButton } from "../components/ui/Button";
import { DataTable, type Coluna } from "../components/ui/DataTable";
import { Field, Pagination, Switch } from "../components/ui/Controls";
import { Modal } from "../components/ui/Modal";
import { EmptyState, ErrorState, LoadingSkeleton } from "../components/ui/Feedback";
import { MapaEntregas } from "../components/entregas/MapaEntregas";
import { useAcoesPedido } from "../components/pedidos/AcoesPedido";

const VEICULOS = ["Moto", "Bicicleta", "Carro", "A pé"];
const COLUNAS: StatusPedido[] = ["novo", "confirmado", "preparo", "em_rota"];

function Cronometro({ desde, limite }: { desde: string; limite: number }) {
  const [, setT] = useState(0);
  useEffect(() => { const i = setInterval(() => setT((x) => x + 1), 15_000); return () => clearInterval(i); }, []);
  const m = minutosDesde(desde);
  const atraso = m > limite;
  return (
    <div>
      <div className="flex items-center justify-between text-[11.5px]">
        <span className={clsx("font-bold num", atraso ? "text-danger" : "text-muted")}>{m} min</span>
        <span className="text-faint">meta {limite} min</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-subtle">
        <div className={clsx("h-full rounded-full transition-all duration-700", atraso ? "bg-danger-dot" : "bg-green")} style={{ width: `${Math.min(100, (m / limite) * 100)}%` }} />
      </div>
    </div>
  );
}

function EditorEntregador({ e, fechar }: { e: Partial<Entregador> | null; fechar: () => void }) {
  const [f, setF] = useState({ nome: "", veiculo: "Moto", telefone: "", ativo: true });
  useEffect(() => { if (e) setF({ nome: e.nome ?? "", veiculo: e.veiculo ?? "Moto", telefone: e.telefone ?? "", ativo: e.ativo === undefined ? true : !!e.ativo }); }, [e]);
  const salvar = useAcao(() => (e?.id ? api.put(`/api/entregadores/${e.id}`, f) : api.post("/api/entregadores", f)), e?.id ? "Entregador atualizado" : "Entregador cadastrado");
  return (
    <Modal aberto={!!e} fechar={fechar} largura="max-w-md" titulo={e?.id ? "Editar entregador" : "Novo entregador"}
      rodape={<><Button variante="outline" onClick={fechar}>Cancelar</Button><Button carregando={salvar.isPending} disabled={!f.nome.trim()} onClick={() => salvar.mutate(undefined, { onSuccess: fechar })}>Salvar</Button></>}>
      <div className="grid gap-4">
        <Field rotulo="Nome"><input className="input" value={f.nome} onChange={(x) => setF({ ...f, nome: x.target.value })} autoFocus /></Field>
        <Field rotulo="Telefone"><input className="input" value={f.telefone} onChange={(x) => setF({ ...f, telefone: x.target.value })} placeholder="(11) 90000-0000" /></Field>
        <Field rotulo="Veículo">
          <div className="flex flex-wrap gap-2">
            {VEICULOS.map((v) => (
              <button key={v} type="button" onClick={() => setF({ ...f, veiculo: v })}
                className={clsx("h-9 rounded-full border px-3.5 text-[12.5px] font-semibold", f.veiculo === v ? "border-mint-line bg-mint-soft text-green-dark" : "border-line text-muted")}>{v}</button>
            ))}
          </div>
        </Field>
        <div className="flex items-center justify-between rounded-lg border border-line p-3">
          <div><p className="font-semibold">Em turno</p><p className="text-[12px] text-muted">Fora de turno não recebe pedidos.</p></div>
          <Switch ligado={f.ativo} onChange={(ativo) => setF({ ...f, ativo })} rotulo="Em turno" />
        </div>
      </div>
    </Modal>
  );
}

export default function Entregas() {
  const [pagina, setPagina] = useState(1);
  const { data: d, isLoading, error, refetch } = useEntregas({ pagina, limite: 10 });
  const acoes = useAcoesPedido();
  const [editando, setEditando] = useState<Partial<Entregador> | null>(null);
  const turno = useAcao((e: Entregador) => api.put(`/api/entregadores/${e.id}`, { ...e, ativo: !e.ativo }),
    (_, e) => `${e.nome} ${e.ativo ? "saiu do" : "entrou em"} turno`);

  if (error) return <div className="card"><ErrorState erro={error} tentar={refetch} /></div>;
  if (isLoading || !d) return <LoadingSkeleton linhas={6} altura="h-28" />;

  const emRota = d.ativos.filter((p) => p.status === "em_rota").length;
  const disponiveis = d.entregadores.filter((e) => e.status === "disponivel").length;
  const emTurno = d.entregadores.filter((e) => e.ativo).length;

  const colHist: Coluna<Pedido>[] = [
    { chave: "id", titulo: "Pedido", principal: true, render: (p) => <span className="font-bold text-green-dark num">#{p.id}</span> },
    { chave: "cliente", titulo: "Cliente", render: (p) => <div><p className="font-semibold">{p.cliente}</p><p className="text-[12px] text-muted">{p.bairro}</p></div> },
    { chave: "entregador", titulo: "Entregador", render: (p) => p.entregador ?? "—" },
    { chave: "rota", titulo: "Tempo total", oculta: "md", render: (p) => <span className="num">{p.entregue_em ? Math.round((new Date(p.entregue_em.replace(" ", "T")).getTime() - new Date(p.criado_em.replace(" ", "T")).getTime()) / 60000) : "—"} min</span> },
    { chave: "entregue_em", titulo: "Entregue em", oculta: "lg", render: (p) => <span className="text-muted num">{dataHora(p.entregue_em)}</span> },
    { chave: "total", titulo: "Valor", alinhar: "right", render: (p) => <span className="font-bold num">{moeda(p.total)}</span> },
  ];

  return (
    <div>
      <PageHeader titulo="Entregas" descricao="Painel de logística: cozinha, rotas, entregadores e histórico."
        acoes={<Button variante="outline" icone={<UserPlus />} onClick={() => setEditando({})}>Novo entregador</Button>} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard indice={0} rotulo="Entregas em andamento" icone={<Truck />} valor={num(emRota)} comparacao={`${num(d.ativos.length - emRota)} ainda na cozinha`} />
        <MetricCard indice={1} rotulo="Entregas concluídas hoje" icone={<CheckCircle2 />} valor={num(d.concluidas_hoje)} comparacao="desde 00h" />
        <MetricCard indice={2} rotulo="Entregadores disponíveis" icone={<Users />} valor={`${num(disponiveis)} / ${num(emTurno)}`} comparacao={`${num(d.entregadores.length)} cadastrados · ${num(emTurno)} em turno`} />
        <MetricCard indice={3} rotulo="Tempo médio de entrega" icone={<Timer />} valor={d.tempo_medio_min ? `${dec(d.tempo_medio_min)} min` : "—"} comparacao={`do pedido à entrega · 7 dias · meta ${d.tempo_previsto_min} min`} />
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-3">
        <ChartCard className="xl:col-span-2" titulo="Mapa da operação" subtitulo={`${emRota} entregador(es) em rota agora`} indice={0}>
          <MapaEntregas dados={d} />
        </ChartCard>
        <ChartCard titulo="Entregadores" subtitulo="Status em tempo real" corpo="px-2 pb-3" indice={1}>
          {!d.entregadores.length && <EmptyState icone={<Bike />} titulo="Nenhum entregador" texto="Cadastre a equipe para despachar pedidos." acao={<Button tamanho="sm" icone={<Plus />} onClick={() => setEditando({})}>Cadastrar</Button>} />}
          <ul className="space-y-1">
            {d.entregadores.map((e) => (
              <li key={e.id} className="flex items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-subtle">
                <span className={clsx("relative grid size-9 place-items-center rounded-full text-[13px] font-bold", e.ativo ? "bg-mint-soft text-green-dark" : "bg-subtle text-faint")}>
                  {e.nome[0]}
                  <span className={clsx("absolute -bottom-0.5 -right-0.5 size-3 rounded-full ring-2 ring-card", { disponivel: "bg-green", em_entrega: "bg-info-dot", offline: "bg-neutral-dot" }[e.status ?? "offline"])} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{e.nome} <span className="font-normal text-muted">· {e.veiculo}</span></p>
                  <p className="text-[11.5px] text-muted">
                    {e.status === "em_entrega" ? <button className="font-semibold text-info hover:underline" onClick={() => e.pedido_atual && acoes.abrirPedido(e.pedido_atual)}>Pedido #{e.pedido_atual}</button>
                      : e.status === "disponivel" ? "Disponível" : "Fora de turno"}
                    {" · "}{num(e.entregas_hoje)} hoje{e.tempo_rota_min ? ` · ${dec(e.tempo_rota_min)} min/rota` : ""}
                  </p>
                </div>
                <Switch ligado={!!e.ativo} onChange={() => turno.mutate(e)} rotulo={`${e.nome} em turno`} />
                <IconButton rotulo={`Editar ${e.nome}`} onClick={() => setEditando(e)} className="size-8"><Pencil /></IconButton>
              </li>
            ))}
          </ul>
        </ChartCard>
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-3">
        <ChartCard className="xl:col-span-3" titulo="Fila operacional" subtitulo="Pedidos ativos por etapa · cronômetro desde o recebimento" corpo="px-5 pb-5" indice={2}>
          <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1 md:grid md:grid-cols-4 md:overflow-visible">
            {COLUNAS.map((s) => {
              const lista = d.ativos.filter((p) => p.status === s);
              return (
                <section key={s} className="min-w-[240px] snap-start rounded-lg bg-subtle/70 p-2.5 md:min-w-0">
                  <header className="mb-2 flex items-center justify-between px-1">
                    <StatusBadge tipo="pedido" status={s} />
                    <span className="text-[12px] font-bold text-muted num">{lista.length}</span>
                  </header>
                  <div className="space-y-2">
                    {!lista.length && <p className="px-1 py-6 text-center text-[12px] text-faint">Vazio</p>}
                    {lista.map((p) => (
                      <article key={p.id} className="rounded-md border border-line bg-card p-3 shadow-xs transition-shadow hover:shadow-md">
                        <button onClick={() => acoes.abrirPedido(p.id)} className="block w-full text-left">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-green-dark num">#{p.id}</span>
                            <span className="text-[11px] text-faint">{hora(p.criado_em)}</span>
                          </div>
                          <p className="truncate text-[13px] font-semibold">{p.cliente}</p>
                          <p className="truncate text-[11.5px] text-muted">{p.restaurante} → {p.bairro}</p>
                        </button>
                        <div className="my-2"><Cronometro desde={p.criado_em} limite={d.tempo_previsto_min} /></div>
                        <div className="flex items-center gap-1.5">
                          {p.status !== "novo" && (
                            <button onClick={() => acoes.escolherEntregador(p)} className={clsx("inline-flex h-7 min-w-0 flex-1 items-center gap-1 truncate rounded-md border px-2 text-[11.5px] font-semibold",
                              p.entregador ? "border-line text-ink" : "border-dashed border-warning-dot text-warning")}>
                              <Bike className="size-3.5 shrink-0" /><span className="truncate">{p.entregador ?? "Entregador"}</span>
                            </button>
                          )}
                          {p.status === "novo" && <span className="flex-1 text-[11.5px] text-muted">{moeda(p.total)}</span>}
                          <Button tamanho="sm" className="h-7 px-2" onClick={() => acoes.avancar(p)} aria-label={STATUS_PEDIDO[p.status].acao} title={STATUS_PEDIDO[p.status].acao}>
                            <ArrowRight />
                          </Button>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </ChartCard>

        <div className="grid items-start gap-4 md:grid-cols-2 xl:col-span-3">
          <ChartCard titulo="Aguardando entregador" subtitulo="Confirmados ou em preparo sem entregador" corpo="px-2 pb-3" indice={3}>
            {!d.aguardando_entregador.length ? <EmptyState icone={<CheckCircle2 />} titulo="Tudo atribuído" texto="Nenhum pedido aguardando entregador." /> : (
              <ul className="space-y-1">
                {d.aguardando_entregador.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-subtle">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold"><span className="text-green-dark num">#{p.id}</span> · {p.cliente}</p>
                      <p className="flex items-center gap-1 text-[11.5px] text-muted"><Clock3 className="size-3" />{minutosDesde(p.criado_em)} min · {p.bairro}</p>
                    </div>
                    <Button tamanho="sm" variante="secondary" icone={<Bike />} onClick={() => acoes.escolherEntregador(p)}>Atribuir</Button>
                  </li>
                ))}
              </ul>
            )}
          </ChartCard>
          <ChartCard titulo="Distribuição de entregas" subtitulo="Por bairro · últimos 7 dias" indice={4}>
            {!d.distribuicao.length ? <EmptyState titulo="Sem entregas na semana" /> : (
              <div style={{ height: Math.max(160, d.distribuicao.length * 30) }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={d.distribuicao} layout="vertical" margin={{ top: 0, right: 12, bottom: 0, left: 0 }}>
                    <CartesianGrid stroke={cor.grade} horizontal={false} />
                    <XAxis type="number" hide allowDecimals={false} />
                    <YAxis type="category" dataKey="bairro" width={110} tickLine={false} axisLine={false} tick={{ fill: cor.texto, fontSize: 11.5 }} />
                    <Tooltip cursor={{ fill: "var(--nv-mint-soft)" }} content={<ChartTooltip formatar={num} />} />
                    <Bar dataKey="qtd" name="Entregas" fill={cor.principal} radius={[0, 5, 5, 0]} barSize={14} animationDuration={800} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </ChartCard>
        </div>
      </div>

      <ChartCard className="mt-6" corpo="p-0" titulo="Histórico de entregas" subtitulo={`${num(d.historico.total)} entregas concluídas`} indice={5}
        acoes={<Badge tom="success">{num(d.concluidas_hoje)} hoje</Badge>}>
        <DataTable colunas={colHist} linhas={d.historico.itens} chave={(p) => p.id} onLinha={(p) => acoes.abrirPedido(p.id)}
          vazio={{ titulo: "Nenhuma entrega concluída ainda", icone: <Truck /> }}
          rodape={d.historico.total > 0 && <Pagination total={d.historico.total} pagina={d.historico.pagina} limite={d.historico.limite} onChange={setPagina} />} />
      </ChartCard>

      <EditorEntregador e={editando} fechar={() => setEditando(null)} />
    </div>
  );
}
