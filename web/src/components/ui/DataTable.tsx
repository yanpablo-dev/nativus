import type { ReactNode } from "react";
import clsx from "clsx";
import { ArrowDown, ArrowUp } from "lucide-react";
import { EmptyState, ErrorState } from "./Feedback";

export interface Coluna<T> {
  chave: string;
  titulo: string;
  render: (linha: T) => ReactNode;
  ordenavel?: boolean;
  alinhar?: "left" | "right";
  largura?: string;
  /** esconde a coluna em telas pequenas (vira linha do cartão no celular) */
  oculta?: "md" | "lg";
  /** aparece como destaque no cartão mobile */
  principal?: boolean;
  /** Só na tabela: omitida nos cartões do celular (ex.: status já exibido no topo do cartão). */
  somenteTabela?: boolean;
}

export type Ordem = { campo: string; dir: "asc" | "desc" };

interface Props<T> {
  colunas: Coluna<T>[];
  linhas: T[] | undefined;
  chave: (l: T) => string | number;
  carregando?: boolean;
  erro?: unknown;
  tentar?: () => void;
  ordem?: Ordem;
  onOrdenar?: (o: Ordem) => void;
  onLinha?: (l: T) => void;
  vazio?: { titulo: string; texto?: string; icone?: ReactNode };
  rodape?: ReactNode;
  /** linhas mais baixas, para listas longas */
  densa?: boolean;
}

/** Tabela com ordenação, estados de carregamento/vazio/erro e modo lista no celular. */
export function DataTable<T>(p: Props<T>) {
  const ordenar = (c: Coluna<T>) => {
    if (!c.ordenavel || !p.onOrdenar) return;
    const dir = p.ordem?.campo === c.chave && p.ordem.dir === "desc" ? "asc" : "desc";
    p.onOrdenar({ campo: c.chave, dir });
  };
  const oculta = (c: Coluna<T>) => (c.oculta === "lg" ? "hidden lg:table-cell" : c.oculta === "md" ? "hidden md:table-cell" : "");
  const py = p.densa ? "h-10 py-1.5" : "h-12 py-2";

  if (p.erro) return <ErrorState erro={p.erro} tentar={p.tentar} />;
  const vazio = !p.carregando && p.linhas && p.linhas.length === 0;

  return (
    <div className="min-w-0">
      {/* Tabela (tablet e desktop) */}
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-line">
              {p.colunas.map((c) => (
                <th key={c.chave} scope="col" style={{ width: c.largura }}
                  aria-sort={p.ordem?.campo === c.chave ? (p.ordem.dir === "asc" ? "ascending" : "descending") : undefined}
                  className={clsx("h-9 whitespace-nowrap bg-sidebar px-3 text-[12px] font-medium text-muted first:pl-5 last:pr-5",
                    c.alinhar === "right" && "text-right", oculta(c))}>
                  {c.ordenavel ? (
                    <button type="button" onClick={() => ordenar(c)}
                      className={clsx("inline-flex items-center gap-1 hover:text-ink", c.alinhar === "right" && "flex-row-reverse", p.ordem?.campo === c.chave && "text-ink")}>
                      {c.titulo}
                      {p.ordem?.campo === c.chave && (p.ordem.dir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                    </button>
                  ) : c.titulo}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {p.carregando && !p.linhas
              ? Array.from({ length: 6 }, (_, i) => (
                  <tr key={i} className="border-b border-line last:border-0">
                    {p.colunas.map((c) => <td key={c.chave} className={clsx("px-3 py-3.5 first:pl-5 last:pr-5", oculta(c))}><div className="skeleton h-3.5 rounded" /></td>)}
                  </tr>
                ))
              : p.linhas?.map((l) => (
                  <tr key={p.chave(l)} onClick={p.onLinha ? () => p.onLinha!(l) : undefined}
                    className={clsx("border-b border-line transition-colors last:border-0", p.onLinha && "cursor-pointer hover:bg-[#F8F9F7]", p.carregando && "opacity-60")}>
                    {p.colunas.map((c) => (
                      <td key={c.chave} className={clsx("px-3 align-middle first:pl-5 last:pr-5", py, c.alinhar === "right" && "text-right", oculta(c))}>{c.render(l)}</td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      {/* Lista (celular) */}
      <ul className="divide-y divide-line sm:hidden">
        {p.carregando && !p.linhas
          ? Array.from({ length: 4 }, (_, i) => <li key={i} className="p-4"><div className="skeleton h-12 rounded-md" /></li>)
          : p.linhas?.map((l) => (
              <li key={p.chave(l)} onClick={p.onLinha ? () => p.onLinha!(l) : undefined} className={clsx("space-y-2 px-4 py-3", p.onLinha && "active:bg-subtle")}>
                {p.colunas.filter((c) => c.principal).map((c) => <div key={c.chave}>{c.render(l)}</div>)}
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[12.5px]">
                  {p.colunas.filter((c) => !c.principal && c.titulo && !c.somenteTabela).map((c) => (
                    <div key={c.chave} className="min-w-0">
                      <dt className="text-[11.5px] text-faint">{c.titulo}</dt>
                      <dd className="min-w-0 truncate">{c.render(l)}</dd>
                    </div>
                  ))}
                </dl>
                {p.colunas.filter((c) => !c.titulo).map((c) => <div key={c.chave} onClick={(e) => e.stopPropagation()}>{c.render(l)}</div>)}
              </li>
            ))}
      </ul>
      {vazio && <EmptyState titulo={p.vazio?.titulo ?? "Nada por aqui"} texto={p.vazio?.texto} />}
      {p.rodape}
    </div>
  );
}
