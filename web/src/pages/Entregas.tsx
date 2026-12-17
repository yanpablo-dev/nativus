import { useEffect, useState } from "react";
import clsx from "clsx";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowRight, Pencil, UserPlus } from "lucide-react";
import { api } from "../lib/api";
import { useAcao, useEntregas } from "../lib/queries";
import { dataHora, dec, hora, minutosDesde, moeda, num } from "../lib/format";
import { STATUS_PEDIDO } from "../lib/status";
import { cor, tick } from "../lib/tema";
import type { Entregador, Pedido, StatusPedido } from "../lib/types";
import { PageHeader } from "../components/layout/Topbar";
import { MetricCard, MetricStrip } from "../components/ui/MetricCard";
import { ChartCard, ChartTooltip } from "../components/ui/ChartCard";
import { Button, IconButton } from "../components/ui/Button";
import { DataTable, type Coluna } from "../components/ui/DataTable";
import { Field, LinhaOpcao, Pagination, Switch } from "../components/ui/Controls";
import { Modal } from "../components/ui/Modal";
import { EmptyState, ErrorState, LoadingSkeleton } from "../components/ui/Feedback";
import { MapaEntregas } from "../components/entregas/MapaEntregas";
import { useAcoesPedido } from "../components/pedidos/AcoesPedido";

const VEICULOS = ["Moto", "Bicicleta", "Carro", "A pé"];
const COLUNAS: StatusPedido[] = ["novo", "confirmado", "preparo", "em_rota"];
const SITUACAO = { disponivel: { rotulo: "Disponível", ponto: "bg-green" }, em_entrega: { rotulo: "Em entrega", ponto: "bg-info-dot" }, offline: { rotulo: "Fora de turno", ponto: "bg-neutral-dot" } } as const;

function Cronometro({ desde, limite }: { desde: string; limite: number }) {
  const [, setT] = useState(0);
  useEffect(() => { const i = setInterval(() => setT((x) => x + 1), 15_000); return () => clearInterval(i); }, []);
  const m = minutosDesde(desde);
  const atraso = m > limite;
  return (
    <div className="flex items-center gap-2">
      <div className="h-1 flex-1 overflow-hidden rounded-full bg-subtle">
        <div className={clsx("h-full rounded-full", atraso ? "bg-danger-dot" : "bg-green")} style={{ width: `${Math.min(100, (m / limite) * 100)}%` }} />
      </div>
      <span className={clsx("w-12 text-right text-[12px] num", atraso ? "font-medium text-danger" : "text-muted")}>{m} min</span>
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
          <select className="input" value={f.veiculo} onChange={(x) => setF({ ...f, veiculo: x.target.value })}>
            {VEICULOS.map((v) => <option key={v}>{v}</option>)}
          </select>
        </Field>
        <LinhaOpcao titulo="Em turno" descricao="Fora de turno não recebe pedidos.">
          <Switch ligado={f.ativo} onChange={(ativo) => setF({ ...f, ativo })} rotulo="Em turno" />
        </LinhaOpcao>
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
  if (isLoading || !d) return <LoadingSkeleton linhas={6} altura="h-24" />;

  const emRota = d.ativos.filter((p) => p.status === "em_rota").length;
  const disponiveis = d.entregadores.filter((e) => e.status === "disponivel").length;
  const emTurno = d.entregadores.filter((e) => e.ativo).length;

  const colHist: Coluna<Pedido>[] = [
    { chave: "id", titulo: "Pedido", principal: true, render: (p) => <span className="font-medium num">#{p.id}</span> },
    { chave: "cliente", titulo: "Cliente", render: (p) => <div><p className="font-medium">{p.cliente}</p><p className="text-[12px] text-muted">{p.bairro}</p></div> },
    { chave: "entregador", titulo: "Entregador", render: (p) => p.entregador ?? "—" },
    { chave: "rota", titulo: "Tempo total", alinhar: "right", oculta: "md", render: (p) => <span className="num">{p.entregue_em ? Math.round((new Date(p.entregue_em.replace(" ", "T")).getTime() - new Date(p.criado_em.replace(" ", "T")).getTime()) / 60000) : "—"} min</span> },
    { chave: "entregue_em", titulo: "Entregue em", oculta: "lg", render: (p) => <span className="text-muted num">{dataHora(p.entregue_em)}</span> },
    { chave: "total", titulo: "Valor", alinhar: "right", render: (p) => <span className="font-medium num">{moeda(p.total)}</span> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader titulo="Entregas" descricao="Cozinha, rotas, entregadores e histórico, atualizados em tempo real."
        acoes={<Button variante="outline" icone={<UserPlus />} onClick={() => setEditando({})}>Novo entregador</Button>} />

      <MetricStrip>
        <MetricCard rotulo="Em rota agora" valor={num(emRota)} comparacao={`${num(d.ativos.length - emRota)} ainda na cozinha`} />
        <MetricCard rotulo="Concluídas hoje" valor={num(d.concluidas_hoje)} comparacao="desde 00h" />
        <MetricCard rotulo="Entregadores disponíveis" valor={<>{num(disponiveis)}<span className="text-[15px] font-normal text-faint"> / {num(emTurno)}</span></>} comparacao={`${num(d.entregadores.length)} cadastrados · ${num(emTurno)} em turno`} />
        <MetricCard rotulo="Tempo médio de entrega" valor={d.tempo_medio_min ? `${dec(d.tempo_medio_min)} min` : "—"} comparacao={`pedido até entrega · 7 dias · meta ${d.tempo_previsto_min} min`} />
      </MetricStrip>

      <ChartCard titulo="Fila operacional" subtitulo="Pedidos ativos por etapa · tempo desde o recebimento" corpo="p-0">
        <div className="grid divide-y divide-line md:grid-cols-4 md:divide-x md:divide-y-0">
          {COLUNAS.map((s) => {
            const lista = d.ativos.filter((p) => p.status === s);
            return (
              <section key={s} className="min-w-0">
                <header className="flex items-center justify-between border-b border-line bg-sidebar px-4 py-2">
                  <span className="text-[12.5px] font-medium">{STATUS_PEDIDO[s].rotulo}</span>
                  <span className="text-[12.5px] text-muted num">{lista.length}</span>
                </header>
                <ul className="max-h-[420px] divide-y divide-line overflow-y-auto">
                  {!lista.length && <li className="px-4 py-6 text-center text-[12.5px] text-faint">Nenhum pedido</li>}
                  {lista.map((p) => (
                    <li key={p.id} className="px-4 py-3">
                      <button onClick={() => acoes.abrirPedido(p.id)} className="block w-full text-left">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[13px] font-medium"><span className="num">#{p.id}</span> · {p.cliente}</span>
                          <span className="text-[11.5px] text-faint num">{hora(p.criado_em)}</span>
                        </div>
                        <p className="truncate text-[12px] text-muted">{p.restaurante} → {p.bairro}</p>
                      </button>
                      <div className="mt-2"><Cronometro desde={p.criado_em} limite={d.tempo_previsto_min} /></div>
                      <div className="mt-2 flex items-center gap-1.5">
                        {p.status !== "novo" ? (
                          <button onClick={() => acoes.escolherEntregador(p)} className={clsx("h-7 min-w-0 flex-1 truncate rounded-md border px-2 text-left text-[12px]",
                            p.entregador ? "border-line text-ink hover:bg-subtle" : "border-dashed border-warning-dot text-warning hover:bg-warning-bg")}>
                            {p.entregador ?? "Definir entregador"}
                          </button>
                        ) : <span className="flex-1 text-[12px] text-muted num">{moeda(p.total)}</span>}
                        <Button tamanho="sm" className="h-7" onClick={() => acoes.avancar(p)} title={STATUS_PEDIDO[p.status].acao}>
                          Avançar <ArrowRight />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </ChartCard>

      <div className="grid gap-6 xl:grid-cols-3">
        <ChartCard className="xl:col-span-2" titulo="Mapa da operação" subtitulo={`${emRota} entregador(es) em rota agora`}>
          <MapaEntregas dados={d} />
        </ChartCard>
        <ChartCard titulo="Entregadores" subtitulo={`${num(emTurno)} em turno`} corpo="p-0">
          {!d.entregadores.length && <EmptyState titulo="Nenhum entregador" texto="Cadastre a equipe para despachar pedidos." acao={<Button tamanho="sm" onClick={() => setEditando({})}>Cadastrar entregador</Button>} />}
          <ul className="divide-y divide-line">
            {d.entregadores.map((e) => {
              const s = SITUACAO[e.status ?? "offline"];
              return (
                <li key={e.id} className="flex items-center gap-3 px-5 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium">{e.nome} <span className="font-normal text-muted">· {e.veiculo}</span></p>
                    <p className="flex flex-wrap items-center gap-x-2 text-[12px] text-muted">
                      {e.status === "em_entrega" && e.pedido_atual
                        ? <button className="text-info hover:underline" onClick={() => acoes.abrirPedido(e.pedido_atual!)}>Em entrega · pedido #{e.pedido_atual}</button>
                        : <span className="inline-flex items-center gap-1.5"><span className={clsx("size-1.5 rounded-full", s.ponto)} />{s.rotulo}</span>}
                      <span className="num">· {num(e.entregas_hoje)} hoje{e.tempo_rota_min ? ` · ${dec(e.tempo_rota_min)} min/rota` : ""}</span>
                    </p>
                  </div>
                  <Switch ligado={!!e.ativo} onChange={() => turno.mutate(e)} rotulo={`${e.nome} em turno`} />
                  <IconButton rotulo={`Editar ${e.nome}`} onClick={() => setEditando(e)}><Pencil /></IconButton>
                </li>
              );
            })}
          </ul>
        </ChartCard>
      </div>

      <div className="grid items-start gap-6 md:grid-cols-2">
        <ChartCard titulo="Aguardando entregador" subtitulo="Confirmados ou em preparo sem entregador" corpo="p-0">
          {!d.aguardando_entregador.length ? <EmptyState titulo="Tudo atribuído" texto="Nenhum pedido aguardando entregador." /> : (
            <ul className="divide-y divide-line">
              {d.aguardando_entregador.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-5 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium"><span className="num">#{p.id}</span> · {p.cliente}</p>
                    <p className="text-[12px] text-muted"><span className="num">{minutosDesde(p.criado_em)} min</span> · {p.bairro}</p>
                  </div>
                  <Button tamanho="sm" variante="outline" onClick={() => acoes.escolherEntregador(p)}>Atribuir</Button>
                </li>
              ))}
            </ul>
          )}
        </ChartCard>
        <ChartCard titulo="Entregas por bairro" subtitulo="Últimos 7 dias">
          {!d.distribuicao.length ? <EmptyState titulo="Sem entregas na semana" /> : (
            <div style={{ height: Math.max(150, d.distribuicao.length * 28) }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={d.distribuicao} layout="vertical" margin={{ top: 0, right: 28, bottom: 0, left: 0 }}>
                  <CartesianGrid stroke={cor.grade} horizontal={false} />
                  <XAxis type="number" hide allowDecimals={false} />
                  <YAxis type="category" dataKey="bairro" width={110} tickLine={false} axisLine={false} tick={{ ...tick(), fill: "var(--nv-muted)", fontSize: 12 }} />
                  <Tooltip cursor={{ fill: "rgba(20,28,24,0.04)" }} content={<ChartTooltip formatar={num} />} />
                  <Bar dataKey="qtd" name="Entregas" fill={cor.principal} radius={[0, 2, 2, 0]} barSize={12} isAnimationActive={false}
                    label={{ position: "right", fill: "var(--nv-muted)", fontSize: 11 }} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>
      </div>

      <ChartCard corpo="p-0" titulo="Histórico de entregas" subtitulo={`${num(d.historico.total)} entregas concluídas · ${num(d.concluidas_hoje)} hoje`}>
        <DataTable colunas={colHist} linhas={d.historico.itens} chave={(p) => p.id} onLinha={(p) => acoes.abrirPedido(p.id)}
          vazio={{ titulo: "Nenhuma entrega concluída ainda" }}
          rodape={d.historico.total > 0 && <Pagination total={d.historico.total} pagina={d.historico.pagina} limite={d.historico.limite} onChange={setPagina} />} />
      </ChartCard>

      <EditorEntregador e={editando} fechar={() => setEditando(null)} />
    </div>
  );
}
