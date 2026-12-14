/** Cliente HTTP único da aplicação. Todas as telas falam com o backend por aqui. */
export class ErroApi extends Error {
  status: number;
  constructor(msg: string, status: number) {
    super(msg);
    this.status = status;
  }
}

type Params = Record<string, string | number | boolean | null | undefined>;

export function qs(params?: Params) {
  if (!params) return "";
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") u.set(k, String(v));
  const s = u.toString();
  return s ? `?${s}` : "";
}

async function req<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(caminho, {
      method: metodo,
      headers: corpo !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    });
  } catch {
    throw new ErroApi("Sem conexão com o servidor. Verifique se o Nativus está rodando.", 0);
  }
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new ErroApi((j && j.erro) || `Erro ${r.status} ao falar com o servidor.`, r.status);
  return j as T;
}

export const api = {
  get: <T>(caminho: string, params?: Params) => req<T>("GET", caminho + qs(params)),
  post: <T>(caminho: string, corpo: unknown = {}) => req<T>("POST", caminho, corpo),
  put: <T>(caminho: string, corpo: unknown) => req<T>("PUT", caminho, corpo),
};
