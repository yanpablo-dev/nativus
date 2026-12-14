import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { Minus, Plus, Store } from "lucide-react";
import { api } from "../../lib/api";
import { useAcao, useClientes, useConfig, useProdutos } from "../../lib/queries";
import { moeda } from "../../lib/format";
import type { Metodo, Pedido } from "../../lib/types";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { Field, Segmented } from "../ui/Controls";
import { EmptyState } from "../ui/Feedback";

export function NovoPedido({ aberto, fechar, aoCriar }: { aberto: boolean; fechar: () => void; aoCriar: (id: number) => void }) {
  const { data: cfg } = useConfig();
  const { data: prod } = useProdutos({ ativos: "1" });
  const [restaurante, setRestaurante] = useState<number | null>(null);
  const [qtd, setQtd] = useState<Record<number, number>>({});
  const [cliente, setCliente] = useState({ nome: "", telefone: "", bairro: "" });
  const [clienteId, setClienteId] = useState<number | null>(null);
  const [metodo, setMetodo] = useState<Metodo>("pix");
  const { data: sugestoes } = useClientes({ busca: cliente.nome, limite: 6 });

  useEffect(() => {
    if (aberto) { setQtd({}); setCliente({ nome: "", telefone: "", bairro: "" }); setClienteId(null); setMetodo("pix"); }
  }, [aberto]);

  const restaurantes = useMemo(() => {
    const m = new Map<number, string>();
    prod?.itens.forEach((p) => m.set(p.restaurante_id, p.restaurante));
    return [...m.entries()];
  }, [prod]);
  const rid = restaurante ?? restaurantes[0]?.[0] ?? null;
  const cardapio = prod?.itens.filter((p) => p.restaurante_id === rid) ?? [];
  const subtotal = cardapio.reduce((a, p) => a + (qtd[p.id] || 0) * p.preco, 0);
  const taxa = Number(cfg?.taxa_entrega || 0);
  const itens = Object.entries(qtd).filter(([, q]) => q > 0).map(([id, q]) => ({ produto_id: Number(id), qtd: q }));

  const criar = useAcao(() => api.post<Pedido>("/api/pedidos", {
    metodo, itens, ...(clienteId ? { cliente_id: clienteId } : { cliente }),
  }), (r) => `Pedido #${r.id} registrado · ${moeda(r.total)}`);

  const mostrarSugestoes = !clienteId && cliente.nome.trim().length >= 2 && (sugestoes?.itens.length ?? 0) > 0;

  return (
    <Modal aberto={aberto} fechar={fechar} largura="max-w-2xl" titulo="Novo pedido" subtitulo={`Taxa de entrega atual: ${moeda(taxa)}`}
      rodape={<>
        <div className="mr-auto self-center text-[13px] text-muted">Total <b className="ml-1 text-[16px] text-ink num">{moeda(subtotal ? subtotal + taxa : 0)}</b></div>
        <Button variante="outline" onClick={fechar}>Cancelar</Button>
        <Button carregando={criar.isPending} disabled={!itens.length || (!clienteId && !cliente.nome.trim())}
          onClick={() => criar.mutate(undefined, { onSuccess: (r) => { fechar(); aoCriar(r.id); } })}>Registrar pedido</Button>
      </>}>
      <div className="grid gap-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field rotulo="Cliente" className="relative sm:col-span-3">
            <input className="input" value={cliente.nome} placeholder="Nome (busca os já cadastrados)"
              onChange={(e) => { setClienteId(null); setCliente({ ...cliente, nome: e.target.value }); }} />
            {mostrarSugestoes && (
              <ul className="absolute top-full z-10 mt-1 w-full overflow-hidden rounded-md border border-line bg-card shadow-md">
                {sugestoes!.itens.map((c) => (
                  <li key={c.id}>
                    <button type="button" className="flex w-full justify-between px-3 py-2 text-left text-[13px] hover:bg-subtle"
                      onClick={() => { setClienteId(c.id); setCliente({ nome: c.nome, telefone: c.telefone, bairro: c.bairro }); }}>
                      <span className="font-semibold">{c.nome}</span><span className="text-muted">{c.bairro}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Field>
          <Field rotulo="Telefone"><input className="input" disabled={!!clienteId} value={cliente.telefone} onChange={(e) => setCliente({ ...cliente, telefone: e.target.value })} placeholder="(11) 90000-0000" /></Field>
          <Field rotulo="Bairro" className="sm:col-span-2"><input className="input" disabled={!!clienteId} value={cliente.bairro} onChange={(e) => setCliente({ ...cliente, bairro: e.target.value })} /></Field>
        </div>

        <div>
          <p className="mb-2 text-[12.5px] font-semibold">Restaurante</p>
          <div className="flex flex-wrap gap-2">
            {restaurantes.map(([id, nome]) => (
              <button key={id} type="button" onClick={() => { setRestaurante(id); setQtd({}); }}
                className={clsx("inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[12.5px] font-semibold transition-colors",
                  rid === id ? "border-mint-line bg-mint-soft text-green-dark" : "border-line text-muted hover:text-ink")}>
                <Store className="size-3.5" />{nome}
              </button>
            ))}
          </div>
        </div>

        <div className="grid max-h-[300px] gap-2 overflow-y-auto pr-1">
          {!cardapio.length && <EmptyState titulo="Nenhum produto ativo" texto="Cadastre produtos na página Produtos." />}
          {cardapio.map((p) => {
            const q = qtd[p.id] || 0;
            const semEstoque = p.estoque <= q;
            return (
              <div key={p.id} className={clsx("flex items-center gap-3 rounded-lg border p-3 transition-colors", q ? "border-mint-line bg-mint-soft/50" : "border-line")}>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{p.nome}</p>
                  <p className="text-[12px] text-muted">{p.categoria} · {moeda(p.preco)} · <span className={p.estoque <= p.estoque_minimo ? "text-warning" : ""}>{p.estoque} em estoque</span></p>
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" aria-label={`Menos ${p.nome}`} disabled={!q} onClick={() => setQtd({ ...qtd, [p.id]: q - 1 })}
                    className="grid size-8 place-items-center rounded-md border border-line bg-card text-muted hover:text-ink disabled:opacity-40"><Minus className="size-3.5" /></button>
                  <span className="w-7 text-center font-bold num">{q}</span>
                  <button type="button" aria-label={`Mais ${p.nome}`} disabled={semEstoque} onClick={() => setQtd({ ...qtd, [p.id]: q + 1 })}
                    className="grid size-8 place-items-center rounded-md border border-mint-line bg-mint-soft text-green-dark hover:bg-mint disabled:opacity-40"><Plus className="size-3.5" /></button>
                </div>
              </div>
            );
          })}
        </div>

        <Field rotulo="Pagamento">
          <Segmented id="np-metodo" valor={metodo} onChange={setMetodo}
            opcoes={[{ valor: "pix", rotulo: "PIX" }, { valor: "cartao", rotulo: "Cartão" }, { valor: "dinheiro", rotulo: "Dinheiro na entrega" }]} />
        </Field>
      </div>
    </Modal>
  );
}
