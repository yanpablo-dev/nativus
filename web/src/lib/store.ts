import { useSyncExternalStore } from "react";

/** Estado global pequeno e persistente (preferências da interface). */
function criarEstado<T>(chave: string, inicial: T) {
  let valor: T = (() => {
    try {
      const s = localStorage.getItem(chave);
      return s ? (JSON.parse(s) as T) : inicial;
    } catch {
      return inicial;
    }
  })();
  const ouvintes = new Set<() => void>();
  const set = (v: T) => {
    valor = v;
    localStorage.setItem(chave, JSON.stringify(v));
    ouvintes.forEach((f) => f());
  };
  const sub = (f: () => void) => (ouvintes.add(f), () => ouvintes.delete(f));
  return () => [useSyncExternalStore(sub, () => valor), set] as const;
}

export const usePeriodo = criarEstado<number>("nativus.dias", 30);
export const useUsuarioAtualId = criarEstado<number | null>("nativus.usuario", null);

/** Ação feita nesta aba: evita repetir como notificação o aviso que a própria ação já deu. */
let ultimaAcaoLocal = 0;
export const marcarAcaoLocal = () => { ultimaAcaoLocal = Date.now(); };
export const foiAcaoLocal = () => Date.now() - ultimaAcaoLocal < 2500;

/** Avisos (toasts) */
export type Aviso = { id: number; tipo: "ok" | "erro" | "info"; texto: string; titulo?: string };
let avisos: Aviso[] = [];
let seq = 0;
const ouvAvisos = new Set<() => void>();
const emitir = () => ouvAvisos.forEach((f) => f());

export function avisar(texto: string, tipo: Aviso["tipo"] = "ok", titulo?: string) {
  const id = ++seq;
  avisos = [...avisos.slice(-3), { id, tipo, texto, titulo }];
  emitir();
  setTimeout(() => fecharAviso(id), tipo === "erro" ? 6000 : 4000);
}
export function fecharAviso(id: number) {
  avisos = avisos.filter((a) => a.id !== id);
  emitir();
}
export const useAvisos = () =>
  useSyncExternalStore((f) => (ouvAvisos.add(f), () => ouvAvisos.delete(f)), () => avisos);
