import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { avisar, foiAcaoLocal } from "./store";
import type { Notificacao } from "./types";

export type EstadoConexao = "conectando" | "conectado" | "reconectando";

/** Assina /api/eventos (SSE): atualiza os dados e mostra notificações assim que acontecem. */
export function useTempoReal() {
  const qc = useQueryClient();
  const [estado, setEstado] = useState<EstadoConexao>("conectando");

  useEffect(() => {
    const es = new EventSource("/api/eventos");
    let timer: number | undefined;
    const atualizar = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "saude" }), 350);
    };
    es.onopen = () => setEstado("conectado");
    es.onerror = () => setEstado("reconectando");
    es.addEventListener("notificacao", (e) => {
      const n = JSON.parse((e as MessageEvent).data) as Notificacao;
      if (!foiAcaoLocal()) avisar(n.texto || "", n.tipo === "cancelamento" || n.tipo === "estoque" ? "erro" : "info", n.titulo);
      qc.invalidateQueries({ queryKey: ["notificacoes"] });
    });
    for (const t of ["pedido", "pagamento", "estoque", "entregador", "base"]) es.addEventListener(t, atualizar);
    return () => {
      window.clearTimeout(timer);
      es.close();
    };
  }, [qc]);

  return estado;
}
