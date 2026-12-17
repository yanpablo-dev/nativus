import clsx from "clsx";
import { X } from "lucide-react";
import { fecharAviso, useAvisos } from "../../lib/store";

export function Toaster() {
  const avisos = useAvisos();
  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-4 z-[60] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-5" aria-live="polite">
      {avisos.map((a) => (
        <div key={a.id}
          className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-md border border-line bg-card py-3 pl-3.5 pr-2 shadow-md">
          <span className={clsx("mt-[7px] size-2 shrink-0 rounded-full", a.tipo === "erro" ? "bg-danger-dot" : a.tipo === "info" ? "bg-info-dot" : "bg-green")} />
          <div className="min-w-0 flex-1">
            {a.titulo && <p className="text-[13px] font-semibold">{a.titulo}</p>}
            {a.texto && <p className="text-[13px] text-muted">{a.texto}</p>}
          </div>
          <button onClick={() => fecharAviso(a.id)} aria-label="Fechar aviso" className="grid size-6 place-items-center rounded text-faint hover:bg-subtle hover:text-ink"><X className="size-3.5" /></button>
        </div>
      ))}
    </div>
  );
}
