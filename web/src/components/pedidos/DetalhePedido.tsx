import clsx from "clsx";
import { ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { usePedido } from "../../lib/queries";
import { dataHora, moeda, tx } from "../../lib/format";
import { METODO, STATUS_PEDIDO } from "../../lib/status";
import { Drawer } from "../ui/Modal";
import { StatusBadge } from "../ui/StatusBadge";
import { Button } from "../ui/Button";
import { ErrorState, LoadingSkeleton } from "../ui/Feedback";
import { useAcoesPedido } from "./AcoesPedido";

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
      titulo={<div className="flex items-center gap-3"><h2 className="text-[16px] font-semibold num">Pedido #{id}</h2>{p && <StatusBadge tipo="pedido" status={p.status} variante="etiqueta" />}</div>}
      subtitulo={p && `Recebido em ${dataHora(p.criado_em)}`}
      rodape={p && ativo && (
        <>
          <Button variante="danger" className="mr-auto" onClick={() => acoes.cancelar(p)}>Cancelar pedido</Button>
          {["confirmado", "preparo", "em_rota"].includes(p.status) && (
            <Button variante="outline" onClick={() => acoes.escolherEntregador(p)}>{p.entregador ? "Trocar entregador" : "Definir entregador"}</Button>
          )}
          {proxima && <Button carregando={acoes.ocupado} onClick={() => acoes.avancar(p)}>{proxima}<ArrowRight /></Button>}
        </>
      )}>
      {error ? <ErrorState erro={error} tentar={refetch} /> : isLoading || !p ? <LoadingSkeleton linhas={8} /> : (
        <div className="space-y-7">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-[13px]">
            <Info titulo="Cliente" texto={p.cliente} sub={p.bairro || "Bairro não informado"} />
            <Info titulo="Telefone" texto={p.telefone || "—"} />
            <Info titulo="Restaurante" texto={p.restaurante ?? "—"} sub={p.restaurante_bairro ?? undefined} />
            <Info titulo="Entregador" texto={p.entregador ?? "Não definido"} />
          </dl>

          <section>
            <h3 className="mb-2 text-[13px] font-semibold">Itens</h3>
            <table className="w-full text-[13px]">
              <tbody className="divide-y divide-line border-y border-line">
                {p.itens.map((i, n) => (
                  <tr key={n}>
                    <td className="w-10 py-2 text-muted num">{i.qtd}×</td>
                    <td className="py-2">{i.nome}</td>
                    <td className="py-2 text-right num">{moeda(i.qtd * i.preco)}</td>
                  </tr>
                ))}
                <tr><td /><td className="py-2 text-muted">Taxa de entrega</td><td className="py-2 text-right text-muted num">{moeda(p.taxa_entrega)}</td></tr>
                <tr className="font-semibold"><td /><td className="py-2.5">Total</td><td className="py-2.5 text-right num">{moeda(p.total)}</td></tr>
              </tbody>
            </table>
          </section>

          <section>
            <h3 className="mb-2 text-[13px] font-semibold">Pagamento</h3>
            <button onClick={() => { fechar(); nav(`/pagamentos?id=${p.pagamento_id}`); }}
              className="flex w-full items-center gap-3 rounded-md border border-line px-3.5 py-3 text-left transition-colors hover:border-line-strong hover:bg-sidebar">
              <span className="flex-1 text-[13px]">
                <span className="block font-medium">{METODO[p.metodo]} <span className="font-normal text-muted num">· {tx(p.pagamento_id)}</span></span>
                {p.motivo_recusa && <span className="block text-[12px] text-danger">{p.motivo_recusa}</span>}
              </span>
              <StatusBadge tipo="pagamento" status={p.pagamento} />
              <ArrowRight className="size-3.5 text-faint" />
            </button>
          </section>

          <section>
            <h3 className="mb-3 text-[13px] font-semibold">Linha do tempo</h3>
            <ol className="relative space-y-3.5 pl-6">
              <span className="absolute bottom-2 left-[5px] top-2 w-px bg-line" />
              {etapas.map(([rotulo, t]) => (
                <li key={rotulo} className="relative flex items-baseline justify-between gap-4">
                  <span className={clsx("absolute -left-6 top-[5px] size-[11px] rounded-full border-2 border-card", t ? "bg-green" : "bg-line-strong")} />
                  <p className={clsx("text-[13px]", t ? "font-medium" : "text-faint")}>{rotulo}</p>
                  <p className="text-[12.5px] text-muted num">{t ? dataHora(t) : "aguardando"}</p>
                </li>
              ))}
              {p.cancelado_em && (
                <li className="relative flex items-baseline justify-between gap-4">
                  <span className="absolute -left-6 top-[5px] size-[11px] rounded-full border-2 border-card bg-danger" />
                  <p className="text-[13px] font-medium text-danger">Cancelado</p>
                  <p className="text-[12.5px] text-muted num">{dataHora(p.cancelado_em)}</p>
                </li>
              )}
            </ol>
          </section>
        </div>
      )}
    </Drawer>
  );
}

function Info({ titulo, texto, sub }: { titulo: string; texto: string; sub?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] text-muted">{titulo}</dt>
      <dd className="truncate font-medium">{texto}</dd>
      {sub && <dd className="truncate text-[12.5px] text-muted">{sub}</dd>}
    </div>
  );
}
