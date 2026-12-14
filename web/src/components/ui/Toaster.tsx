import { AnimatePresence, motion } from "framer-motion";
import clsx from "clsx";
import { AlertCircle, Bell, CheckCircle2, X } from "lucide-react";
import { fecharAviso, useAvisos } from "../../lib/store";

export function Toaster() {
  const avisos = useAvisos();
  return (
    <div className="pointer-events-none fixed inset-x-3 top-3 z-[60] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-5 sm:top-[92px]" aria-live="polite">
      <AnimatePresence initial={false}>
        {avisos.map((a) => (
          <motion.div key={a.id} layout initial={{ opacity: 0, y: -16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 40 }}
            transition={{ duration: 0.22 }}
            className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border border-line bg-card p-3.5 pr-2 shadow-md">
            <span className={clsx("mt-0.5 [&_svg]:size-[18px]", a.tipo === "erro" ? "text-danger" : a.tipo === "info" ? "text-info" : "text-green")}>
              {a.tipo === "erro" ? <AlertCircle /> : a.tipo === "info" ? <Bell /> : <CheckCircle2 />}
            </span>
            <div className="min-w-0 flex-1">
              {a.titulo && <p className="text-[13px] font-semibold">{a.titulo}</p>}
              {a.texto && <p className="text-[12.5px] text-muted">{a.texto}</p>}
            </div>
            <button onClick={() => fecharAviso(a.id)} aria-label="Fechar aviso" className="grid size-6 place-items-center rounded text-faint hover:bg-subtle hover:text-ink"><X className="size-3.5" /></button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
