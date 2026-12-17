import type { ReactNode } from "react";
import clsx from "clsx";
import { RotateCw } from "lucide-react";
import { Button } from "./Button";

export function LoadingSkeleton({ linhas = 1, className, altura = "h-4" }: { linhas?: number; className?: string; altura?: string }) {
  return (
    <div className={clsx("space-y-2.5", className)} aria-busy="true" aria-label="Carregando">
      {Array.from({ length: linhas }, (_, i) => (
        <div key={i} className={clsx("skeleton rounded-md", altura)} style={{ width: `${100 - (i % 3) * 12}%` }} />
      ))}
    </div>
  );
}

/** Estado vazio: texto direto, sem ilustração. O ícone é aceito por compatibilidade e não é exibido. */
export function EmptyState({ titulo, texto, acao }: { icone?: ReactNode; titulo: string; texto?: string; acao?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      <p className="text-[13.5px] font-medium text-ink">{titulo}</p>
      {texto && <p className="mt-1 max-w-sm text-[12.5px] text-muted">{texto}</p>}
      {acao && <div className="mt-4">{acao}</div>}
    </div>
  );
}

export function ErrorState({ erro, tentar }: { erro: unknown; tentar?: () => void }) {
  const msg = erro instanceof Error ? erro.message : "Algo deu errado ao carregar os dados.";
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      <p className="text-[13.5px] font-medium text-danger">Não foi possível carregar</p>
      <p className="mt-1 max-w-sm text-[12.5px] text-muted">{msg}</p>
      {tentar && <Button className="mt-4" variante="outline" tamanho="sm" icone={<RotateCw />} onClick={tentar}>Tentar de novo</Button>}
    </div>
  );
}
