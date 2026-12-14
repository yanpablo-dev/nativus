export type StatusPedido = "novo" | "confirmado" | "preparo" | "em_rota" | "entregue" | "cancelado";
export type StatusPagamento = "pendente" | "aprovado" | "recusado" | "estornado";
export type Metodo = "pix" | "cartao" | "dinheiro";

export interface Item { produto_id?: number; nome: string; qtd: number; preco: number }

export interface Pedido {
  id: number; cliente_id: number; cliente: string; bairro: string; telefone: string;
  restaurante_id: number | null; restaurante: string | null; restaurante_bairro: string | null;
  itens: Item[]; subtotal: number; taxa_entrega: number; total: number;
  status: StatusPedido; metodo: Metodo; entregador: string | null;
  pagamento: StatusPagamento; pagamento_id: number; motivo_recusa: string | null;
  criado_em: string; confirmado_em: string | null; preparo_em: string | null; saiu_em: string | null;
  entregue_em: string | null; cancelado_em: string | null;
}

export interface Pagina<T> { total: number; pagina: number; limite: number; itens: T[] }

export interface Kpi { valor: number; anterior: number; serie: number[] | null }
export interface Resumo {
  dias: number;
  kpis: {
    pedidos: Kpi & { hoje: number; ontem_mesma_hora: number };
    andamento: Kpi & { aguardando_preparo: number; preparando: number; em_entrega: number };
    receita: Kpi; ticket: Kpi; aprovados: Kpi; entregues: Kpi; cancelados: Kpi;
  };
}

export interface Graficos {
  diaria: { dia: string; receita: number; pedidos: number }[];
  status: Partial<Record<StatusPedido, number>>;
  por_hora: { hora: number; qtd: number }[];
  metodos: { metodo: Metodo; qtd: number; valor: number }[];
  tempo_medio_min: number; ticket_medio: number;
  top_produtos: { nome: string; qtd: number; valor: number }[];
  bairros: { bairro: string; qtd: number }[];
}

export type Escala = "dia" | "semana" | "mes" | "ano";
export interface Vendas {
  escala: Escala; total: number; total_anterior: number;
  pontos: { k: number; rotulo: string; atual: number; anterior: number; pedidos: number }[];
}

export interface Pagamento {
  id: number; pedido_id: number; metodo: Metodo; valor: number; status: StatusPagamento;
  motivo_recusa: string | null; criado_em: string; atualizado_em: string; cliente: string; pedido_status: StatusPedido;
}
export interface PagamentoDetalhe extends Pagamento {
  telefone: string; pedido_total: number; restaurante: string | null;
  historico: { status: StatusPagamento; motivo: string | null; criado_em: string }[];
}
export interface ListaPagamentos extends Pagina<Pagamento> {
  resumo: Partial<Record<StatusPagamento, { qtd: number; valor: number }>>;
  metodos: Partial<Record<Metodo, { qtd: number; valor: number }>>;
}

export interface Entregador {
  id: number; nome: string; veiculo: string; telefone: string; ativo: number; criado_em: string;
  status?: "disponivel" | "em_entrega" | "offline"; entregas_hoje?: number; tempo_rota_min?: number; pedido_atual?: number | null;
}
export interface PontoMapa { nome: string; x: number; y: number }
export interface Entregas {
  ativos: Pedido[]; aguardando_entregador: Pedido[]; entregadores: Entregador[];
  historico: Pagina<Pedido>; tempo_medio_min: number; concluidas_hoje: number;
  distribuicao: { bairro: string; qtd: number }[]; tempo_previsto_min: number;
  mapa: { tipo: string; bairros: PontoMapa[]; restaurantes: (PontoMapa & { id: number; bairro: string })[] };
}

export interface Cliente { id: number; nome: string; telefone: string; bairro: string; criado_em: string; pedidos: number; gasto: number; ultimo: string | null }
export interface Restaurante { id: number; nome: string; categoria: string; bairro: string; ativo: number; criado_em: string; produtos: number; pedidos: number; receita: number; cancelados: number; preparo_min: number }
export interface Produto {
  id: number; nome: string; categoria: string; preco: number; ativo: number; restaurante_id: number; restaurante: string;
  restaurante_ativo: number; estoque: number; estoque_minimo: number; vendidos: number; faturado: number;
  situacao: "ok" | "baixo" | "zerado"; cobertura_dias: number | null;
}
export interface Movimento { id: number; produto_id: number; produto: string; tipo: string; qtd: number; saldo: number; motivo: string | null; pedido_id: number | null; criado_em: string }
export interface Usuario { id: number; nome: string; email: string; papel: "admin" | "operador" | "financeiro"; ativo: number; criado_em: string }
export interface Notificacao { id: number; tipo: string; titulo: string; texto: string; link: string; lida: number; criado_em: string }
export type Config = { nome_loja: string; taxa_entrega: string; tempo_previsto_min: string; dados_demo: string };

export interface BuscaGlobal {
  pedidos: { id: number; cliente: string; status: StatusPedido; total: number; restaurante: string | null }[];
  clientes: { id: number; nome: string; bairro: string; telefone: string }[];
  produtos: { id: number; nome: string; preco: number; estoque: number }[];
  restaurantes: { id: number; nome: string; bairro: string }[];
  pagamentos: { id: number; pedido_id: number; status: StatusPagamento; valor: number }[];
}

export interface Analytics {
  dias: number; heatmap: number[][];
  etapas_min: { confirmacao: number; preparo: number; despacho: number; rota: number };
  clientes_semana: { semana: string; inicio: string; novos: number; recorrentes: number }[];
  conversao: { metodo: Metodo; total: number; aprovados: number; recusados: number; estornados: number }[];
  clientes_ativos: number; clientes_ativos_anterior: number; frequencia_media: number;
}

type StatusCheck = "ok" | "falha" | "nao_configurado";
export interface Saude {
  coletado_em: number;
  processo: { pid: number; uptime_s: number; python: string; sistema: string; threads: number; memoria: { atual: number; pico: number } | null };
  http: { requisicoes: number; erros_4xx: number; erros_5xx: number; ultimos_5min: number; p50_ms: number | null; p95_ms: number | null;
    por_grupo: Record<string, { requisicoes: number; erros: number; p95_ms: number | null; status: StatusCheck }>;
    serie: { t: number; req: number; p50: number | null; max: number | null }[] };
  banco: { status: StatusCheck; latencia_ms?: number; tamanho_bytes: number | null; motor: string; detalhe?: string };
  eventos: { publicados: number; entregues: number; falhas_entrega: number; assinantes: number };
  externos: Record<"rabbitmq" | "postgresql", { status: StatusCheck; detalhe?: string; latencia_ms?: number }>;
}
