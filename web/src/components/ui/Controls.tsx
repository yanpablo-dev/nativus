import { useEffect, useRef, useState, type ReactNode } from "react";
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
      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-[15px] -translate-y-1/2 text-faint" />
      <input autoFocus={autoFocus} className="input pl-8 pr-8" placeholder={placeholder} value={local} onChange={(e) => setLocal(e.target.value)} />
      {local && (
        <button type="button" aria-label="Limpar busca" onClick={() => { setLocal(""); onChange(""); }}
          className="absolute right-1.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded text-faint hover:bg-subtle hover:text-ink">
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

export function Popover({ gatilho, children, alinhar = "left", largura = "w-56", lado = "baixo" }: {
  gatilho: (p: { aberto: boolean; alternar: () => void }) => ReactNode; children: (fechar: () => void) => ReactNode;
  alinhar?: "left" | "right"; largura?: string; lado?: "baixo" | "cima";
}) {
  const [aberto, setAberto] = useState(false);
  const fechar = () => setAberto(false);
  const ref = useFora<HTMLDivElement>(aberto, fechar);
  return (
    <div ref={ref} className="relative">
      {gatilho({ aberto, alternar: () => setAberto((a) => !a) })}
      {aberto && (
        <div className={clsx("absolute z-40 overflow-hidden rounded-md border border-line bg-card shadow-md", largura,
          alinhar === "right" ? "right-0" : "left-0", lado === "cima" ? "bottom-full mb-1.5" : "mt-1.5")}>
          {children(fechar)}
        </div>
      )}
    </div>
  );
}

export interface Opcao<V extends string> { valor: V; rotulo: string; contagem?: number }

/** Filtro em lista suspensa (seleção única). */
export function FilterDropdown<V extends string>({ rotulo, valor, opcoes, onChange }: {
  rotulo: string; valor: V; opcoes: Opcao<V>[]; onChange: (v: V) => void; icone?: ReactNode;
}) {
  const atual = opcoes.find((o) => o.valor === valor);
  return (
    <Popover
      gatilho={({ aberto, alternar }) => (
        <button type="button" onClick={alternar} aria-expanded={aberto}
          className={clsx("inline-flex h-9 items-center gap-1.5 rounded-md border bg-card pl-3 pr-2 text-[13px] transition-colors",
            valor ? "border-mint-line bg-mint-soft" : "border-line hover:border-line-strong")}>
          <span className="text-muted">{rotulo}</span>
          <span className="font-medium text-ink">{atual?.rotulo ?? "Todos"}</span>
          <ChevronDown className="size-3.5 text-faint" />
        </button>
      )}
    >
      {(fechar) => (
        <ul className="max-h-72 overflow-auto py-1">
          {opcoes.map((o) => (
            <li key={o.valor}>
              <button type="button" onClick={() => { onChange(o.valor); fechar(); }}
                className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-[13px] hover:bg-subtle">
                <span className="flex items-center gap-2">
                  <Check className={clsx("size-3.5 text-green", o.valor === valor ? "opacity-100" : "opacity-0")} />
                  {o.rotulo}
                </span>
                {o.contagem !== undefined && <span className="text-[12px] text-faint num">{num(o.contagem)}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Popover>
  );
}

/** Controle segmentado (filtro de estado, período, escala). */
export function Segmented<V extends string | number>({ opcoes, valor, onChange, tamanho = "md" }: {
  opcoes: { valor: V; rotulo: ReactNode; contagem?: number }[]; valor: V; onChange: (v: V) => void; tamanho?: "sm" | "md"; id?: string;
}) {
  return (
    <div className="inline-flex max-w-full self-start overflow-x-auto rounded-md border border-line bg-subtle p-[2px]" role="tablist">
      {opcoes.map((o) => {
        const on = o.valor === valor;
        return (
          <button key={String(o.valor)} type="button" role="tab" aria-selected={on} onClick={() => onChange(o.valor)}
            className={clsx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-[4px] transition-colors duration-150",
              tamanho === "sm" ? "h-[26px] px-2.5 text-[12.5px]" : "h-[30px] px-3 text-[13px]",
              on ? "bg-card font-medium text-ink shadow-[0_0_0_1px_var(--nv-border),0_1px_2px_rgba(20,28,24,.06)]" : "text-muted hover:text-ink")}>
            {o.rotulo}
            {o.contagem !== undefined && <span className={clsx("text-[11.5px] num", on ? "text-green-dark" : "text-faint")}>{num(o.contagem)}</span>}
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
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-2.5 text-[12.5px] text-muted">
      <span className="num">{num(de)}–{num(ate)} de {num(total)}</span>
      <div className="flex items-center gap-1">
        <span className="mr-2 num">Página {pagina} de {paginas}</span>
        <button className="grid size-7 place-items-center rounded-md border border-line bg-card text-ink hover:bg-subtle disabled:opacity-40" disabled={pagina <= 1}
          onClick={() => onChange(pagina - 1)} aria-label="Página anterior"><ChevronLeft className="size-4" /></button>
        <button className="grid size-7 place-items-center rounded-md border border-line bg-card text-ink hover:bg-subtle disabled:opacity-40" disabled={pagina >= paginas}
          onClick={() => onChange(pagina + 1)} aria-label="Próxima página"><ChevronRight className="size-4" /></button>
      </div>
    </div>
  );
}

export function Field({ rotulo, children, dica, className }: { rotulo: string; children: ReactNode; dica?: string; className?: string }) {
  return (
    <label className={clsx("flex flex-col gap-1.5", className)}>
      <span className="text-[12.5px] font-medium text-ink">{rotulo}</span>
      {children}
      {dica && <span className="text-[12px] text-muted">{dica}</span>}
    </label>
  );
}

export function Switch({ ligado, onChange, rotulo }: { ligado: boolean; onChange: (v: boolean) => void; rotulo: string }) {
  return (
    <button type="button" role="switch" aria-checked={ligado} aria-label={rotulo} title={rotulo} onClick={() => onChange(!ligado)}
      className={clsx("relative h-5 w-9 shrink-0 rounded-full transition-colors duration-150", ligado ? "bg-green" : "bg-line-strong")}>
      <span className={clsx("absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition-[left] duration-150", ligado ? "left-[18px]" : "left-0.5")} />
    </button>
  );
}

/** Linha de configuração: rótulo e descrição à esquerda, controle à direita. */
export function LinhaOpcao({ titulo, descricao, children }: { titulo: string; descricao?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-line pt-4">
      <div>
        <p className="text-[13px] font-medium">{titulo}</p>
        {descricao && <p className="text-[12.5px] text-muted">{descricao}</p>}
      </div>
      {children}
    </div>
  );
}
