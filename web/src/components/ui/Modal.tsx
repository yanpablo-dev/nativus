import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import clsx from "clsx";
import { AlertTriangle, X } from "lucide-react";
import { Button } from "./Button";

function useEsc(aberto: boolean, fechar: () => void) {
  useEffect(() => {
    if (!aberto) return;
    const f = (e: KeyboardEvent) => e.key === "Escape" && fechar();
    document.addEventListener("keydown", f);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", f); document.body.style.overflow = overflow; };
  }, [aberto, fechar]);
}

export function Modal({ aberto, fechar, titulo, subtitulo, children, rodape, largura = "max-w-lg" }: {
  aberto: boolean; fechar: () => void; titulo: ReactNode; subtitulo?: ReactNode; children: ReactNode; rodape?: ReactNode; largura?: string;
}) {
  useEsc(aberto, fechar);
  return createPortal(
    <AnimatePresence>
      {aberto && (
        <motion.div className="fixed inset-0 z-50 grid place-items-end bg-ink/30 p-0 backdrop-blur-[2px] sm:place-items-center sm:p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && fechar()}>
          <motion.div role="dialog" aria-modal="true"
            initial={{ opacity: 0, y: 24, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            className={clsx("flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-xl bg-card shadow-md ring-1 ring-line sm:rounded-xl", largura)}>
            <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
              <div>
                <h2 className="text-[16px] font-bold tracking-tight">{titulo}</h2>
                {subtitulo && <p className="mt-0.5 text-[12.5px] text-muted">{subtitulo}</p>}
              </div>
              <button onClick={fechar} aria-label="Fechar" className="grid size-8 place-items-center rounded-md text-muted hover:bg-subtle hover:text-ink"><X className="size-4" /></button>
            </header>
            <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
            {rodape && <footer className="flex flex-wrap justify-end gap-2 border-t border-line bg-subtle/50 px-6 py-3.5">{rodape}</footer>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** Painel lateral para detalhes (pedido, transação). */
export function Drawer({ aberto, fechar, titulo, subtitulo, children, rodape }: {
  aberto: boolean; fechar: () => void; titulo: ReactNode; subtitulo?: ReactNode; children: ReactNode; rodape?: ReactNode;
}) {
  useEsc(aberto, fechar);
  return createPortal(
    <AnimatePresence>
      {aberto && (
        <motion.div className="fixed inset-0 z-50 bg-ink/25 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && fechar()}>
          <motion.aside role="dialog" aria-modal="true"
            initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 380, damping: 40 }}
            className="absolute right-0 top-0 flex h-full w-full max-w-[520px] flex-col bg-card shadow-md ring-1 ring-line">
            <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
              <div className="min-w-0">{typeof titulo === "string" ? <h2 className="text-[17px] font-bold tracking-tight">{titulo}</h2> : titulo}
                {subtitulo && <div className="mt-1 text-[12.5px] text-muted">{subtitulo}</div>}</div>
              <button onClick={fechar} aria-label="Fechar" className="grid size-8 shrink-0 place-items-center rounded-md text-muted hover:bg-subtle hover:text-ink"><X className="size-4" /></button>
            </header>
            <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
            {rodape && <footer className="flex flex-wrap justify-end gap-2 border-t border-line bg-subtle/50 px-6 py-4">{rodape}</footer>}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** Confirmação para ações importantes, com motivo opcional. */
export function ConfirmationModal({ aberto, fechar, titulo, texto, confirmar, rotulo = "Confirmar", perigo, pedirMotivo, motivoSugestoes, carregando }: {
  aberto: boolean; fechar: () => void; titulo: string; texto: ReactNode; confirmar: (motivo: string) => void; rotulo?: string;
  perigo?: boolean; pedirMotivo?: string; motivoSugestoes?: string[]; carregando?: boolean;
}) {
  const [motivo, setMotivo] = useState("");
  useEffect(() => { if (aberto) setMotivo(""); }, [aberto]);
  return (
    <Modal aberto={aberto} fechar={fechar} largura="max-w-md"
      titulo={<span className="flex items-center gap-2">{perigo && <AlertTriangle className="size-[18px] text-danger" />}{titulo}</span>}
      rodape={<>
        <Button variante="outline" onClick={fechar}>Voltar</Button>
        <Button variante={perigo ? "danger" : "primary"} carregando={carregando} onClick={() => confirmar(motivo)}>{rotulo}</Button>
      </>}>
      <div className="text-[13.5px] text-muted">{texto}</div>
      {pedirMotivo && (
        <div className="mt-4 space-y-2">
          <label className="text-[12.5px] font-semibold text-ink" htmlFor="motivo">{pedirMotivo}</label>
          <textarea id="motivo" className="input h-20 resize-none py-2" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Opcional" />
          {motivoSugestoes && (
            <div className="flex flex-wrap gap-1.5">
              {motivoSugestoes.map((m) => (
                <button key={m} type="button" onClick={() => setMotivo(m)}
                  className={clsx("rounded-full border px-2.5 py-1 text-[11.5px]", motivo === m ? "border-mint-line bg-mint-soft text-green-dark" : "border-line text-muted hover:text-ink")}>{m}</button>
              ))}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
