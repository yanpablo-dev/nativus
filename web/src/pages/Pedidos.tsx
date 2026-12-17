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
      <PageHeader titulo="Pedidos" descricao="Busque, filtre e movimente os pedidos pelo fluxo Pendente → Confirmado → Em preparo → Em rota → Entregue."
        acoes={<>
          <Button variante="outline" icone={<Download />} onClick={() => { window.location.href = `/api/relatorios/pedidos.csv?dias=${dias}`; }}>
            Exportar CSV ({dias} dias)
          </Button>
          <Button icone={<Plus />} onClick={novoPedido}>Novo pedido</Button>
        </>} />
      <ChartCard corpo="p-0 pt-4">
        <TabelaPedidos completo limite={15} buscaInicial={params.get("busca") ?? ""} />
      </ChartCard>
      <p className="mt-3 text-[12px] text-faint">Clique na linha para abrir o pedido. A seta avança para a próxima etapa; o X cancela.</p>
    </div>
  );
}
