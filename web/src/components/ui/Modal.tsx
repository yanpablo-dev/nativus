import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import clsx from "clsx";
import { X } from "lucide-react";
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

const FUNDO = "fixed inset-0 z-50 bg-[rgba(18,24,20,0.38)]";

export function Modal({ aberto, fechar, titulo, subtitulo, children, rodape, largura = "max-w-lg" }: {
  aberto: boolean; fechar: () => void; titulo: ReactNode; subtitulo?: ReactNode; children: ReactNode; rodape?: ReactNode; largura?: string;
}) {
  useEsc(aberto, fechar);
  return createPortal(
    <AnimatePresence>
      {aberto && (
        <motion.div className={clsx(FUNDO, "grid place-items-end p-0 sm:place-items-center sm:p-4")}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}
          onMouseDown={(e) => e.target === e.currentTarget && fechar()}>
          <motion.div role="dialog" aria-modal="true"
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }} transition={{ duration: 0.14 }}
            className={clsx("flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-lg border border-line bg-card shadow-md sm:rounded-lg", largura)}>
            <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-3.5">
              <div>
                <h2 className="text-[15px] font-semibold">{titulo}</h2>
                {subtitulo && <p className="text-[12.5px] text-muted">{subtitulo}</p>}
              </div>
              <button onClick={fechar} aria-label="Fechar" className="-mr-1.5 grid size-7 place-items-center rounded-md text-muted hover:bg-subtle hover:text-ink"><X className="size-4" /></button>
            </header>
            <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
            {rodape && <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-sidebar px-5 py-3">{rodape}</footer>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** Painel lateral para detalhes (pedido, transação, cliente). */
export function Drawer({ aberto, fechar, titulo, subtitulo, children, rodape }: {
  aberto: boolean; fechar: () => void; titulo: ReactNode; subtitulo?: ReactNode; children: ReactNode; rodape?: ReactNode;
}) {
  useEsc(aberto, fechar);
  return createPortal(
    <AnimatePresence>
      {aberto && (
        <motion.div className={FUNDO} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}
          onMouseDown={(e) => e.target === e.currentTarget && fechar()}>
          <motion.aside role="dialog" aria-modal="true"
            initial={{ x: 24, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 24, opacity: 0 }} transition={{ duration: 0.16, ease: "easeOut" }}
            className="absolute right-0 top-0 flex h-full w-full max-w-[500px] flex-col border-l border-line bg-card shadow-md">
            <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
              <div className="min-w-0">{typeof titulo === "string" ? <h2 className="text-[16px] font-semibold">{titulo}</h2> : titulo}
                {subtitulo && <div className="mt-0.5 text-[12.5px] text-muted">{subtitulo}</div>}</div>
              <button onClick={fechar} aria-label="Fechar" className="-mr-1.5 grid size-7 shrink-0 place-items-center rounded-md text-muted hover:bg-subtle hover:text-ink"><X className="size-4" /></button>
            </header>
            <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
            {rodape && <footer className="flex flex-wrap justify-end gap-2 border-t border-line bg-sidebar px-6 py-3">{rodape}</footer>}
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
    <Modal aberto={aberto} fechar={fechar} largura="max-w-md" titulo={titulo}
      rodape={<>
        <Button variante="outline" onClick={fechar}>Voltar</Button>
        <Button variante="primary" className={perigo ? "!border-danger !bg-danger hover:!bg-[#962c24]" : undefined} carregando={carregando} onClick={() => confirmar(motivo)}>{rotulo}</Button>
      </>}>
      <div className="text-[13.5px] text-muted">{texto}</div>
      {pedirMotivo && (
        <div className="mt-4 space-y-2">
          <label className="text-[12.5px] font-medium text-ink" htmlFor="motivo">{pedirMotivo}</label>
          <textarea id="motivo" className="input h-20 resize-none py-2" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Opcional" />
          {motivoSugestoes && (
            <div className="flex flex-wrap gap-1.5">
              {motivoSugestoes.map((m) => (
                <button key={m} type="button" onClick={() => setMotivo(m)}
                  className={clsx("rounded-[4px] border px-2 py-0.5 text-[12px]", motivo === m ? "border-mint-line bg-mint-soft text-green-dark" : "border-line text-muted hover:text-ink")}>{m}</button>
              ))}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
