import type { ReactNode } from "react";
import clsx from "clsx";
import { AlertTriangle, Inbox, RotateCw } from "lucide-react";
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

export function EmptyState({ icone, titulo, texto, acao }: { icone?: ReactNode; titulo: string; texto?: string; acao?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 grid size-12 place-items-center rounded-xl bg-mint-soft text-green [&_svg]:size-5">{icone ?? <Inbox />}</div>
      <p className="font-semibold text-ink">{titulo}</p>
      {texto && <p className="mt-1 max-w-sm text-[13px] text-muted">{texto}</p>}
      {acao && <div className="mt-4">{acao}</div>}
    </div>
  );
}

export function ErrorState({ erro, tentar }: { erro: unknown; tentar?: () => void }) {
  const msg = erro instanceof Error ? erro.message : "Algo deu errado ao carregar os dados.";
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      <div className="mb-3 grid size-12 place-items-center rounded-xl bg-danger-bg text-danger [&_svg]:size-5"><AlertTriangle /></div>
      <p className="font-semibold">Não foi possível carregar</p>
      <p className="mt-1 max-w-sm text-[13px] text-muted">{msg}</p>
      {tentar && <Button className="mt-4" variante="outline" tamanho="sm" icone={<RotateCw />} onClick={tentar}>Tentar de novo</Button>}
    </div>
  );
}
