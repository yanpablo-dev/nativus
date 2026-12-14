import clsx from "clsx";
import { ArrowRight, Bike, Check, CreditCard, MapPin, Phone, Store, X } from "lucide-react";
import { usePedido } from "../../lib/queries";
import { dataHora, moeda, tx } from "../../lib/format";
import { METODO, STATUS_PEDIDO } from "../../lib/status";
import { Drawer } from "../ui/Modal";
import { StatusBadge } from "../ui/StatusBadge";
import { Button } from "../ui/Button";
import { ErrorState, LoadingSkeleton } from "../ui/Feedback";
import { useAcoesPedido } from "./AcoesPedido";
import { useNavigate } from "react-router-dom";

export function DetalhePedido({ id, fechar }: { id: number | null; fechar: () => void }) {
  const { data: p, isLoading, error, refetch } = usePedido(id);
  const acoes = useAcoesPedido();
  const nav = useNavigate();
  const etapas = p ? [
    ["Pedido recebido", p.criado_em], ["Confirmado", p.confirmado_em], ["Em preparo", p.preparo_em],
    ["Saiu para entrega", p.saiu_em], ["Entregue", p.entregue_em],
  ] as const : [];
  const proxima = p && STATUS_PEDIDO[p.status].acao;
  const ativo = p && ["novo", "confirmado", "preparo", "em_rota"].includes(p.status);

  return (
    <Drawer aberto={!!id} fechar={fechar}
      titulo={<div className="flex items-center gap-3"><h2 className="text-[18px] font-bold">Pedido #{id}</h2>{p && <StatusBadge tipo="pedido" status={p.status} />}</div>}
      subtitulo={p && `Recebido em ${dataHora(p.criado_em)}`}
      rodape={p && ativo && (
        <>
          <Button variante="danger" onClick={() => acoes.cancelar(p)}>Cancelar pedido</Button>
          {["confirmado", "preparo", "em_rota"].includes(p.status) && (
            <Button variante="outline" icone={<Bike />} onClick={() => acoes.escolherEntregador(p)}>{p.entregador ? "Trocar entregador" : "Entregador"}</Button>
          )}
          {proxima && <Button carregando={acoes.ocupado} onClick={() => acoes.avancar(p)}>{proxima}<ArrowRight /></Button>}
        </>
      )}>
      {error ? <ErrorState erro={error} tentar={refetch} /> : isLoading || !p ? <LoadingSkeleton linhas={8} /> : (
        <div className="space-y-6">
          <section className="grid gap-3 sm:grid-cols-2">
            <Info icone={<MapPin />} titulo="Cliente" texto={p.cliente} sub={p.bairro || "Bairro não informado"} />
            <Info icone={<Phone />} titulo="Telefone" texto={p.telefone || "—"} />
            <Info icone={<Store />} titulo="Restaurante" texto={p.restaurante ?? "—"} sub={p.restaurante_bairro ?? undefined} />
            <Info icone={<Bike />} titulo="Entregador" texto={p.entregador ?? "Não definido"} />
          </section>

          <section>
            <h3 className="label-caps mb-2">Itens</h3>
            <div className="divide-y divide-line rounded-lg border border-line">
              {p.itens.map((i, n) => (
                <div key={n} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13.5px]">
                  <span><b className="font-semibold">{i.qtd}×</b> {i.nome}</span>
                  <span className="num text-muted">{moeda(i.qtd * i.preco)}</span>
                </div>
              ))}
              <div className="flex justify-between px-4 py-2.5 text-[13px] text-muted"><span>Taxa de entrega</span><span className="num">{moeda(p.taxa_entrega)}</span></div>
              <div className="flex justify-between bg-subtle/60 px-4 py-3 font-bold"><span>Total</span><span className="num">{moeda(p.total)}</span></div>
            </div>
          </section>

          <section>
            <h3 className="label-caps mb-2">Pagamento</h3>
            <button onClick={() => { fechar(); nav(`/pagamentos?id=${p.pagamento_id}`); }}
              className="flex w-full items-center gap-3 rounded-lg border border-line p-3.5 text-left transition-colors hover:border-mint-line hover:bg-mint-soft/40">
              <span className="grid size-9 place-items-center rounded-md bg-mint-soft text-green-dark"><CreditCard className="size-4" /></span>
              <span className="flex-1">
                <span className="block font-semibold">{METODO[p.metodo]} · {tx(p.pagamento_id)}</span>
                {p.motivo_recusa && <span className="block text-[12px] text-danger">{p.motivo_recusa}</span>}
              </span>
              <StatusBadge tipo="pagamento" status={p.pagamento} />
            </button>
          </section>

          <section>
            <h3 className="label-caps mb-3">Linha do tempo</h3>
            <ol className="relative space-y-4 pl-7">
              <span className="absolute bottom-2 left-[9px] top-2 w-px bg-line" />
              {etapas.map(([rotulo, t]) => (
                <li key={rotulo} className="relative">
                  <span className={clsx("absolute -left-7 top-0.5 grid size-[19px] place-items-center rounded-full ring-4 ring-card",
                    t ? "bg-green text-white" : "border-2 border-line bg-card")}>{t && <Check className="size-3" strokeWidth={3} />}</span>
                  <p className={clsx("text-[13.5px] font-semibold", !t && "text-faint")}>{rotulo}</p>
                  <p className="text-[12px] text-muted">{t ? dataHora(t) : "aguardando"}</p>
                </li>
              ))}
              {p.cancelado_em && (
                <li className="relative">
                  <span className="absolute -left-7 top-0.5 grid size-[19px] place-items-center rounded-full bg-danger text-white ring-4 ring-card"><X className="size-3" strokeWidth={3} /></span>
                  <p className="text-[13.5px] font-semibold text-danger">Cancelado</p>
                  <p className="text-[12px] text-muted">{dataHora(p.cancelado_em)}</p>
                </li>
              )}
            </ol>
          </section>
        </div>
      )}
    </Drawer>
  );
}

function Info({ icone, titulo, texto, sub }: { icone: React.ReactNode; titulo: string; texto: string; sub?: string }) {
  return (
    <div className="flex gap-3 rounded-lg border border-line p-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-subtle text-muted [&_svg]:size-4">{icone}</span>
      <div className="min-w-0">
        <p className="text-[11.5px] text-faint">{titulo}</p>
        <p className="truncate font-semibold">{texto}</p>
        {sub && <p className="truncate text-[12px] text-muted">{sub}</p>}
      </div>
    </div>
  );
}
