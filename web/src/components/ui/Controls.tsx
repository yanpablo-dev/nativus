import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import clsx from "clsx";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { num } from "../../lib/format";

/** Campo de busca com atraso (debounce) para não disparar uma consulta por tecla. */
export function SearchInput({ valor, onChange, placeholder = "Buscar…", atraso = 300, className, autoFocus }: {
  valor: string; onChange: (v: string) => void; placeholder?: string; atraso?: number; className?: string; autoFocus?: boolean;
}) {
  const [local, setLocal] = useState(valor);
  useEffect(() => setLocal(valor), [valor]);
  useEffect(() => {
    if (local === valor) return;
    const t = setTimeout(() => onChange(local), atraso);
    return () => clearTimeout(t);
  }, [local, valor, atraso, onChange]);
  return (
    <label className={clsx("relative block", className)}>
      <span className="sr-only">{placeholder}</span>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
      <input autoFocus={autoFocus} className="input pl-9 pr-8" placeholder={placeholder} value={local} onChange={(e) => setLocal(e.target.value)} />
      {local && (
        <button type="button" aria-label="Limpar busca" onClick={() => { setLocal(""); onChange(""); }}
          className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded text-faint hover:bg-subtle hover:text-ink">
          <X className="size-3.5" />
        </button>
      )}
    </label>
  );
}

/** Fecha um popover ao clicar fora ou apertar Esc. */
export function useFora<T extends HTMLElement>(aberto: boolean, fechar: () => void) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!aberto) return;
    const clique = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) fechar(); };
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") fechar(); };
    document.addEventListener("mousedown", clique);
    document.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("mousedown", clique); document.removeEventListener("keydown", tecla); };
  }, [aberto, fechar]);
  return ref;
}

export function Popover({ gatilho, children, alinhar = "left", largura = "w-56" }: {
  gatilho: (p: { aberto: boolean; alternar: () => void }) => ReactNode; children: (fechar: () => void) => ReactNode;
  alinhar?: "left" | "right"; largura?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const fechar = () => setAberto(false);
  const ref = useFora<HTMLDivElement>(aberto, fechar);
  return (
    <div ref={ref} className="relative">
      {gatilho({ aberto, alternar: () => setAberto((a) => !a) })}
      <AnimatePresence>
        {aberto && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className={clsx("absolute z-40 mt-2 overflow-hidden rounded-lg border border-line bg-card shadow-md", largura, alinhar === "right" ? "right-0" : "left-0")}
          >
            {children(fechar)}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export interface Opcao<V extends string> { valor: V; rotulo: string; contagem?: number }

/** Filtro em lista suspensa (seleção única). */
export function FilterDropdown<V extends string>({ rotulo, valor, opcoes, onChange, icone }: {
  rotulo: string; valor: V; opcoes: Opcao<V>[]; onChange: (v: V) => void; icone?: ReactNode;
}) {
  const atual = opcoes.find((o) => o.valor === valor);
  return (
    <Popover
      gatilho={({ aberto, alternar }) => (
        <button type="button" onClick={alternar} aria-expanded={aberto}
          className={clsx("inline-flex h-10 items-center gap-2 rounded-md border bg-card px-3 text-[13px] font-medium transition-colors",
            valor ? "border-mint-line bg-mint-soft text-green-dark" : "border-line text-ink hover:border-line-strong")}>
          {icone && <span className="text-muted [&_svg]:size-4">{icone}</span>}
          <span className="text-muted">{rotulo}:</span>
          <span className="font-semibold">{atual?.rotulo ?? "Todos"}</span>
          <ChevronDown className={clsx("size-4 text-faint transition-transform", aberto && "rotate-180")} />
        </button>
      )}
    >
      {(fechar) => (
        <ul className="max-h-72 overflow-auto p-1">
          {opcoes.map((o) => (
            <li key={o.valor}>
              <button type="button" onClick={() => { onChange(o.valor); fechar(); }}
                className={clsx("flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-[13px] hover:bg-subtle",
                  o.valor === valor && "font-semibold text-green-dark")}>
                <span className="flex items-center gap-2">
                  <Check className={clsx("size-3.5", o.valor === valor ? "opacity-100" : "opacity-0")} />
                  {o.rotulo}
                </span>
                {o.contagem !== undefined && <span className="text-[11.5px] text-faint num">{num(o.contagem)}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Popover>
  );
}

/** Abas/segmentos com indicador animado. */
export function Segmented<V extends string | number>({ opcoes, valor, onChange, tamanho = "md", id }: {
  opcoes: { valor: V; rotulo: ReactNode; contagem?: number }[]; valor: V; onChange: (v: V) => void; tamanho?: "sm" | "md"; id: string;
}) {
  return (
    <div className="inline-flex max-w-full overflow-x-auto rounded-lg border border-line bg-subtle p-1" role="tablist">
      {opcoes.map((o) => {
        const on = o.valor === valor;
        return (
          <button key={String(o.valor)} type="button" role="tab" aria-selected={on} onClick={() => onChange(o.valor)}
            className={clsx("relative whitespace-nowrap rounded-md font-semibold transition-colors duration-200",
              tamanho === "sm" ? "h-7 px-2.5 text-[12px]" : "h-8 px-3 text-[12.5px]", on ? "text-green-dark" : "text-muted hover:text-ink")}>
            {on && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-md bg-card shadow-sm ring-1 ring-line" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            <span className="relative inline-flex items-center gap-1.5">
              {o.rotulo}
              {o.contagem !== undefined && <span className={clsx("rounded-full px-1.5 text-[10.5px] num", on ? "bg-mint text-green-dark" : "bg-line text-muted")}>{num(o.contagem)}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function Pagination({ total, pagina, limite, onChange }: { total: number; pagina: number; limite: number; onChange: (p: number) => void }) {
  const paginas = Math.max(1, Math.ceil(total / limite));
  const de = total ? (pagina - 1) * limite + 1 : 0;
  const ate = Math.min(total, pagina * limite);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 text-[12.5px] text-muted">
      <span className="num">{num(de)}–{num(ate)} de {num(total)}</span>
      <div className="flex items-center gap-1">
        <button className="grid size-8 place-items-center rounded-md border border-line bg-card hover:bg-subtle disabled:opacity-40" disabled={pagina <= 1}
          onClick={() => onChange(pagina - 1)} aria-label="Página anterior"><ChevronLeft className="size-4" /></button>
        <span className="px-2 font-semibold text-ink num">{pagina} / {paginas}</span>
        <button className="grid size-8 place-items-center rounded-md border border-line bg-card hover:bg-subtle disabled:opacity-40" disabled={pagina >= paginas}
          onClick={() => onChange(pagina + 1)} aria-label="Próxima página"><ChevronRight className="size-4" /></button>
      </div>
    </div>
  );
}

export function Field({ rotulo, children, dica, className }: { rotulo: string; children: ReactNode; dica?: string; className?: string }) {
  return (
    <label className={clsx("flex flex-col gap-1.5", className)}>
      <span className="text-[12.5px] font-semibold text-ink">{rotulo}</span>
      {children}
      {dica && <span className="text-[11.5px] text-muted">{dica}</span>}
    </label>
  );
}

export function Switch({ ligado, onChange, rotulo }: { ligado: boolean; onChange: (v: boolean) => void; rotulo: string }) {
  return (
    <button type="button" role="switch" aria-checked={ligado} aria-label={rotulo} onClick={() => onChange(!ligado)}
      className={clsx("relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200", ligado ? "bg-green" : "bg-line-strong")}>
      <motion.span layout transition={{ type: "spring", stiffness: 600, damping: 34 }}
        className={clsx("absolute top-0.5 size-5 rounded-full bg-white shadow-sm", ligado ? "right-0.5" : "left-0.5")} />
    </button>
  );
}
