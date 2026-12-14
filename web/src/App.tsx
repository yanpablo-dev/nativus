import { lazy, Suspense, type ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "./components/layout/AppLayout";
import { LoadingSkeleton } from "./components/ui/Feedback";

const Overview = lazy(() => import("./pages/Overview"));
const Pedidos = lazy(() => import("./pages/Pedidos"));
const Entregas = lazy(() => import("./pages/Entregas"));
const Pagamentos = lazy(() => import("./pages/Pagamentos"));
const Clientes = lazy(() => import("./pages/Clientes"));
const Restaurantes = lazy(() => import("./pages/Restaurantes"));
const Produtos = lazy(() => import("./pages/Produtos"));
const Estoque = lazy(() => import("./pages/Estoque"));
const Relatorios = lazy(() => import("./pages/Relatorios"));
const Analytics = lazy(() => import("./pages/Analytics"));
const Monitoramento = lazy(() => import("./pages/Monitoramento"));
const Usuarios = lazy(() => import("./pages/Usuarios"));
const Configuracoes = lazy(() => import("./pages/Configuracoes"));

const pagina = (el: ReactNode) => (
  <Suspense fallback={<div className="space-y-4"><div className="skeleton h-10 w-64 rounded-md" /><LoadingSkeleton linhas={6} altura="h-24" /></div>}>{el}</Suspense>
);

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to="/overview" replace />} />
          <Route path="overview" element={pagina(<Overview />)} />
          <Route path="pedidos" element={pagina(<Pedidos />)} />
          <Route path="entregas" element={pagina(<Entregas />)} />
          <Route path="pagamentos" element={pagina(<Pagamentos />)} />
          <Route path="clientes" element={pagina(<Clientes />)} />
          <Route path="restaurantes" element={pagina(<Restaurantes />)} />
          <Route path="produtos" element={pagina(<Produtos />)} />
          <Route path="estoque" element={pagina(<Estoque />)} />
          <Route path="relatorios" element={pagina(<Relatorios />)} />
          <Route path="analytics" element={pagina(<Analytics />)} />
          <Route path="monitoramento" element={pagina(<Monitoramento />)} />
          <Route path="usuarios" element={pagina(<Usuarios />)} />
          <Route path="configuracoes" element={pagina(<Configuracoes />)} />
          <Route path="*" element={<Navigate to="/overview" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
