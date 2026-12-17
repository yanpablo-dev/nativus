import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { api } from "../../lib/api";
import { useAcao, useEntregadores } from "../../lib/queries";
import { STATUS_PEDIDO } from "../../lib/status";
import type { Pedido } from "../../lib/types";
import { moeda } from "../../lib/format";
import { ConfirmationModal, Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { DetalhePedido } from "./DetalhePedido";
import { NovoPedido } from "./NovoPedido";

interface Acoes {
  abrirPedido: (id: number) => void;
  novoPedido: () => void;
  avancar: (p: Pedido) => void;
  cancelar: (p: Pedido) => void;
  escolherEntregador: (p: Pedido) => void;
  ocupado: boolean;
}

const Ctx = createContext<Acoes | null>(null);
export const useAcoesPedido = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAcoesPedido fora do provedor");
  return c;
};

/** Ações de pedido disponíveis em qualquer tela (detalhe, avançar, cancelar, entregador, novo). */
export function AcoesPedidoProvider({ children }: { children: ReactNode }) {
  const [aberto, setAberto] = useState<number | null>(null);
  const [novo, setNovo] = useState(false);
  const [cancelando, setCancelando] = useState<Pedido | null>(null);
  const [entregador, setEntregador] = useState<{ p: Pedido; avancar: boolean } | null>(null);
  const [nomeEntregador, setNomeEntregador] = useState("");
  const { data: entregadores } = useEntregadores();

  const mAvancar = useAcao((p: Pedido) => api.post<Pedido>(`/api/pedidos/${p.id}/avancar`),
    (r) => `Pedido #${r.id}: ${STATUS_PEDIDO[r.status].rotulo}`);
  const mCancelar = useAcao(({ p, motivo }: { p: Pedido; motivo: string }) => api.post<Pedido>(`/api/pedidos/${p.id}/cancelar`, { motivo }),
    (r) => `Pedido #${r.id} cancelado`);
  const mEntregador = useAcao(({ p, nome }: { p: Pedido; nome: string }) => api.post<Pedido>(`/api/pedidos/${p.id}/entregador`, { entregador: nome }),
    (r) => `Entregador ${r.entregador} definido no pedido #${r.id}`);

  const avancar = useCallback((p: Pedido) => {
    if (p.status === "preparo" && !p.entregador) {
      setNomeEntregador("");
      setEntregador({ p, avancar: true });
      return;
    }
    mAvancar.mutate(p);
  }, [mAvancar]);

  const valor = useMemo<Acoes>(() => ({
    abrirPedido: setAberto,
    novoPedido: () => setNovo(true),
    avancar,
    cancelar: setCancelando,
    escolherEntregador: (p) => { setNomeEntregador(p.entregador ?? ""); setEntregador({ p, avancar: false }); },
    ocupado: mAvancar.isPending || mCancelar.isPending || mEntregador.isPending,
  }), [avancar, mAvancar.isPending, mCancelar.isPending, mEntregador.isPending]);

  const disponiveis = (entregadores ?? []).filter((e) => e.ativo);

  return (
    <Ctx.Provider value={valor}>
      {children}
      <DetalhePedido id={aberto} fechar={() => setAberto(null)} />
      <NovoPedido aberto={novo} fechar={() => setNovo(false)} aoCriar={(id) => setAberto(id)} />
      <ConfirmationModal
        aberto={!!cancelando} fechar={() => setCancelando(null)} perigo rotulo="Cancelar pedido" carregando={mCancelar.isPending}
        titulo={`Cancelar pedido #${cancelando?.id ?? ""}?`}
        texto={cancelando && (
          <>O pedido de <b className="text-ink">{cancelando.cliente}</b> ({moeda(cancelando.total)}) será cancelado e os itens voltam ao estoque.
            {cancelando.pagamento === "aprovado" && " O pagamento aprovado será estornado."}</>
        )}
        pedirMotivo="Motivo do cancelamento" motivoSugestoes={["Cliente desistiu", "Restaurante sem item", "Endereço não atendido", "Pedido duplicado"]}
        confirmar={(motivo) => cancelando && mCancelar.mutate({ p: cancelando, motivo }, { onSuccess: () => setCancelando(null) })}
      />
      <Modal aberto={!!entregador} fechar={() => setEntregador(null)} largura="max-w-md"
        titulo={`Entregador do pedido #${entregador?.p.id ?? ""}`}
        subtitulo={entregador && `${entregador.p.cliente} · ${entregador.p.bairro || "sem bairro"}`}
        rodape={<>
          <Button variante="outline" onClick={() => setEntregador(null)}>Cancelar</Button>
          <Button disabled={!nomeEntregador} carregando={mEntregador.isPending || mAvancar.isPending}
            onClick={() => entregador && mEntregador.mutate({ p: entregador.p, nome: nomeEntregador }, {
              onSuccess: (r) => { if (entregador.avancar) mAvancar.mutate(r); setEntregador(null); },
            })}>
            {entregador?.avancar ? "Definir e despachar" : "Salvar"}
          </Button>
        </>}>
        {disponiveis.length ? (
          <div className="divide-y divide-line overflow-hidden rounded-md border border-line">
            {disponiveis.map((e) => (
              <label key={e.id} className={`flex cursor-pointer items-center gap-3 px-3 py-2.5 text-[13px] transition-colors ${nomeEntregador === e.nome ? "bg-mint-soft" : "hover:bg-sidebar"}`}>
                <input type="radio" name="entregador" className="accent-[var(--nv-green)]" checked={nomeEntregador === e.nome} onChange={() => setNomeEntregador(e.nome)} />
                <span className="font-medium">{e.nome}</span>
                <span className="ml-auto text-[12px] text-muted">{e.veiculo}</span>
              </label>
            ))}
          </div>
        ) : (
          <p className="text-[13px] text-muted"><b className="font-medium text-ink">Nenhum entregador em turno.</b> Cadastre ou coloque um entregador em turno na página Entregas.</p>
        )}
      </Modal>
    </Ctx.Provider>
  );
}
