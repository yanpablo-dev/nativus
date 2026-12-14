import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Download, Plus } from "lucide-react";
import { PageHeader } from "../components/layout/Topbar";
import { ChartCard } from "../components/ui/ChartCard";
import { Button } from "../components/ui/Button";
import { TabelaPedidos } from "../components/pedidos/TabelaPedidos";
import { useAcoesPedido } from "../components/pedidos/AcoesPedido";
import { usePeriodo } from "../lib/store";

export default function Pedidos() {
  const [params, setParams] = useSearchParams();
  const { abrirPedido, novoPedido } = useAcoesPedido();
  const [dias] = usePeriodo();

  useEffect(() => {
    const id = Number(params.get("id"));
    if (id) {
      abrirPedido(id);
      params.delete("id");
      setParams(params, { replace: true });
    }
  }, [params, setParams, abrirPedido]);

  return (
    <div>
      <PageHeader titulo="Pedidos" descricao="Busque, filtre, ordene e movimente os pedidos pelo fluxo Pendente → Entregue."
        acoes={<>
          <Button variante="outline" icone={<Download />} onClick={() => { window.location.href = `/api/relatorios/pedidos.csv?dias=${dias}`; }}>
            Exportar {dias} dias
          </Button>
          <Button icone={<Plus />} onClick={novoPedido}>Novo pedido</Button>
        </>} />
      <ChartCard corpo="p-0" titulo="Todos os pedidos" subtitulo="Clique na linha para abrir o pedido · seta verde avança a etapa">
        <TabelaPedidos completo limite={15} buscaInicial={params.get("busca") ?? ""} />
      </ChartCard>
    </div>
  );
}
