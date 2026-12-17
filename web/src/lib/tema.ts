/** Lê os tokens CSS para usar em gráficos (Recharts recebe cores como string). */
const cache = new Map<string, string>();

export function token(nome: string) {
  if (!cache.has(nome)) cache.set(nome, getComputedStyle(document.documentElement).getPropertyValue(nome).trim());
  return cache.get(nome)!;
}

export const cor = {
  get principal() { return token("--nv-chart-1"); },
  get menta() { return token("--nv-chart-2"); },
  get escuro() { return token("--nv-chart-3"); },
  get neutro() { return token("--nv-chart-neutral"); },
  get anterior() { return token("--nv-chart-prev"); },
  get grade() { return token("--nv-chart-grid"); },
  get texto() { return token("--nv-faint"); },
  get perigo() { return token("--nv-danger-dot"); },
  get aviso() { return token("--nv-warning-dot"); },
  get info() { return token("--nv-info-dot"); },
  get violeta() { return token("--nv-violet-dot"); },
};

/** Marcação dos eixos: texto pequeno e claro, sem linha de eixo. */
export const tick = () => ({ fill: cor.texto, fontSize: 11 });
