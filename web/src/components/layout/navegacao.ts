import {
  Activity, BarChart3, Boxes, CreditCard, FileBarChart, LayoutDashboard, Package, Settings, ShoppingBag, Sparkles, Store, Truck, Users,
  UserCog, Warehouse, type LucideIcon,
} from "lucide-react";

export interface ItemNav { rota: string; titulo: string; icone: LucideIcon; descricao: string; atalho?: string }
export interface GrupoNav { grupo: string; icone: LucideIcon; itens: ItemNav[] }

export const NAVEGACAO: GrupoNav[] = [
  { grupo: "Operação", icone: LayoutDashboard, itens: [
    { rota: "/overview", titulo: "Overview", icone: LayoutDashboard, descricao: "Resumo da operação em tempo real", atalho: "1" },
    { rota: "/pedidos", titulo: "Pedidos", icone: ShoppingBag, descricao: "Acompanhe e movimente cada pedido", atalho: "2" },
    { rota: "/entregas", titulo: "Entregas", icone: Truck, descricao: "Logística, entregadores e rotas", atalho: "3" },
    { rota: "/pagamentos", titulo: "Pagamentos", icone: CreditCard, descricao: "Transações, recusas e estornos", atalho: "4" },
  ] },
  { grupo: "Gestão", icone: Warehouse, itens: [
    { rota: "/clientes", titulo: "Clientes", icone: Users, descricao: "Quem pede e quanto pede" },
    { rota: "/restaurantes", titulo: "Restaurantes", icone: Store, descricao: "Parceiros e desempenho" },
    { rota: "/produtos", titulo: "Produtos", icone: Package, descricao: "Cardápio e preços" },
    { rota: "/estoque", titulo: "Estoque", icone: Boxes, descricao: "Saldos, mínimos e movimentações" },
  ] },
  { grupo: "Inteligência", icone: Sparkles, itens: [
    { rota: "/relatorios", titulo: "Relatórios", icone: FileBarChart, descricao: "Resultados do período e exportação" },
    { rota: "/analytics", titulo: "Analytics", icone: BarChart3, descricao: "Padrões de demanda e clientes" },
    { rota: "/monitoramento", titulo: "Monitoramento", icone: Activity, descricao: "Nativus System Health" },
  ] },
  { grupo: "Sistema", icone: Settings, itens: [
    { rota: "/usuarios", titulo: "Usuários", icone: UserCog, descricao: "Acessos e perfis" },
    { rota: "/configuracoes", titulo: "Configurações", icone: Settings, descricao: "Loja, taxas e base de dados" },
  ] },
];

export const TODAS_ROTAS = NAVEGACAO.flatMap((g) => g.itens);

/** Grupo e item da rota atual (para o cabeçalho e a navegação inferior). */
export function rotaAtual(caminho: string) {
  for (const g of NAVEGACAO) {
    const i = g.itens.find((x) => caminho === x.rota || caminho.startsWith(x.rota + "/"));
    if (i) return { grupo: g, item: i };
  }
  return null;
}
