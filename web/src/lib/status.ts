import type { Metodo, StatusPagamento, StatusPedido } from "./types";

export type Tom = "success" | "warning" | "danger" | "info" | "violet" | "neutral" | "mint";

export const STATUS_PEDIDO: Record<StatusPedido, { rotulo: string; tom: Tom; acao?: string }> = {
  novo: { rotulo: "Pendente", tom: "warning", acao: "Confirmar pedido" },
  confirmado: { rotulo: "Confirmado", tom: "info", acao: "Iniciar preparo" },
  preparo: { rotulo: "Preparando", tom: "violet", acao: "Saiu para entrega" },
  em_rota: { rotulo: "Saiu para entrega", tom: "mint", acao: "Confirmar entrega" },
  entregue: { rotulo: "Entregue", tom: "success" },
  cancelado: { rotulo: "Cancelado", tom: "danger" },
};

export const STATUS_PAGAMENTO: Record<StatusPagamento, { rotulo: string; tom: Tom }> = {
  pendente: { rotulo: "Pendente", tom: "warning" },
  aprovado: { rotulo: "Aprovado", tom: "success" },
  recusado: { rotulo: "Recusado", tom: "danger" },
  estornado: { rotulo: "Estornado", tom: "neutral" },
};

export const METODO: Record<Metodo, string> = { pix: "PIX", cartao: "Cartão", dinheiro: "Dinheiro" };
export const ATIVOS: StatusPedido[] = ["novo", "confirmado", "preparo", "em_rota"];
export const PAPEL = { admin: "Administrador", operador: "Operador", financeiro: "Financeiro" } as const;
