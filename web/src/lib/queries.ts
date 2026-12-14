import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { avisar, marcarAcaoLocal } from "./store";
import type {
  Analytics, BuscaGlobal, Config, Entregador, Entregas, Graficos, ListaPagamentos, Movimento, Notificacao, Pagina,
  PagamentoDetalhe, Pedido, Produto, Restaurante, Resumo, Saude, Escala, Usuario, Vendas, Cliente,
} from "./types";

type P = Record<string, string | number | undefined>;
const lista = { placeholderData: keepPreviousData };

export const useConfig = () => useQuery({ queryKey: ["config"], queryFn: () => api.get<Config>("/api/config") });
export const useResumo = (dias: number) =>
  useQuery({ queryKey: ["resumo", dias], queryFn: () => api.get<Resumo>("/api/resumo", { dias }), ...lista });
export const useGraficos = (dias: number) =>
  useQuery({ queryKey: ["graficos", dias], queryFn: () => api.get<Graficos>("/api/graficos", { dias }), ...lista });
export const useVendas = (escala: Escala) =>
  useQuery({ queryKey: ["vendas", escala], queryFn: () => api.get<Vendas>("/api/vendas", { escala }), ...lista });
export const useSeriePedidos = (dias: number) =>
  useQuery({
    queryKey: ["pedidos-serie", dias], ...lista,
    queryFn: () => api.get<{ dia: string; concluidos: number; cancelados: number; andamento: number }[]>("/api/pedidos/serie", { dias }),
  });
export const usePedidos = (p: P) =>
  useQuery({ queryKey: ["pedidos", p], queryFn: () => api.get<Pagina<Pedido> & { contagem: Record<string, number> }>("/api/pedidos", p), ...lista });
export const usePedido = (id: number | null) =>
  useQuery({ queryKey: ["pedido", id], queryFn: () => api.get<Pedido>(`/api/pedidos/${id}`), enabled: !!id });
export const usePagamentos = (p: P) =>
  useQuery({ queryKey: ["pagamentos", p], queryFn: () => api.get<ListaPagamentos>("/api/pagamentos", p), ...lista });
export const usePagamento = (id: number | null) =>
  useQuery({ queryKey: ["pagamento", id], queryFn: () => api.get<PagamentoDetalhe>(`/api/pagamentos/${id}`), enabled: !!id });
export const useEntregas = (p: P = {}) =>
  useQuery({ queryKey: ["entregas", p], queryFn: () => api.get<Entregas>("/api/entregas", p), ...lista, refetchInterval: 30_000 });
export const useClientes = (p: P) =>
  useQuery({ queryKey: ["clientes", p], queryFn: () => api.get<Pagina<Cliente>>("/api/clientes", p), ...lista });
export const useRestaurantes = (dias: number) =>
  useQuery({ queryKey: ["restaurantes", dias], queryFn: () => api.get<{ itens: Restaurante[] }>("/api/restaurantes", { dias }), ...lista });
export const useProdutos = (p: P) =>
  useQuery({ queryKey: ["produtos", p], queryFn: () => api.get<{ itens: Produto[] }>("/api/produtos", { ...p, formato: "completo" }), ...lista });
export const useMovimentos = (p: P) =>
  useQuery({ queryKey: ["movimentos", p], queryFn: () => api.get<Pagina<Movimento>>("/api/estoque/movimentos", p), ...lista });
export const useEntregadores = () =>
  useQuery({ queryKey: ["entregadores"], queryFn: () => api.get<Entregador[]>("/api/entregadores") });
export const useUsuarios = () => useQuery({ queryKey: ["usuarios"], queryFn: () => api.get<Usuario[]>("/api/usuarios") });
export const useNotificacoes = () =>
  useQuery({ queryKey: ["notificacoes"], queryFn: () => api.get<{ itens: Notificacao[]; nao_lidas: number }>("/api/notificacoes") });
export const useBusca = (q: string) =>
  useQuery({ queryKey: ["busca", q], queryFn: () => api.get<BuscaGlobal>("/api/busca", { q }), enabled: q.trim().length >= 2, ...lista });
export const useAnalytics = (dias: number) =>
  useQuery({ queryKey: ["analytics", dias], queryFn: () => api.get<Analytics>("/api/analytics", { dias }), ...lista });
export const useSaude = () =>
  useQuery({ queryKey: ["saude"], queryFn: () => api.get<Saude>("/api/saude"), refetchInterval: 5_000 });

/** Mutação padrão: chama a API, avisa o resultado e atualiza todas as telas. */
export function useAcao<A, R = unknown>(fn: (a: A) => Promise<R>, sucesso?: string | ((r: R, a: A) => string)) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: A) => { marcarAcaoLocal(); return fn(a); },
    onSuccess: (r, a) => {
      qc.invalidateQueries();
      if (sucesso) avisar(typeof sucesso === "function" ? sucesso(r, a) : sucesso, "ok");
    },
    onError: (e: Error) => avisar(e.message, "erro", "Não foi possível concluir"),
  });
}
