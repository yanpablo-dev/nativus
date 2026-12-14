const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const inteiro = new Intl.NumberFormat("pt-BR");

export const moeda = (v: number | null | undefined) => brl.format(v || 0);
export const num = (v: number | null | undefined) => inteiro.format(Math.round(v || 0));
export const dec = (v: number | null | undefined, casas = 1) =>
  (v || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas, minimumFractionDigits: 0 });

export function moedaCurta(v: number) {
  if (Math.abs(v) >= 1e6) return `R$ ${dec(v / 1e6)} mi`;
  if (Math.abs(v) >= 1e3) return `R$ ${dec(v / 1e3)} mil`;
  return `R$ ${Math.round(v)}`;
}

export const paraData = (s: string | null | undefined) => (s ? new Date(s.replace(" ", "T")) : null);
export const hora = (s: string | null | undefined) =>
  s ? paraData(s)!.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "—";
export const dataHora = (s: string | null | undefined) =>
  s ? paraData(s)!.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—";
export const dataCurta = (s: string) => {
  const [, m, d] = s.slice(0, 10).split("-");
  return `${d}/${m}`;
};
export const minutosDesde = (s: string) => Math.max(0, Math.floor((Date.now() - paraData(s)!.getTime()) / 60000));

export function relativo(s: string) {
  const m = minutosDesde(s);
  if (m < 1) return "agora";
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `há ${h} h`;
  return dataHora(s);
}

/** Variação percentual; null quando não há base de comparação. */
export function variacao(atual: number, anterior: number) {
  if (!anterior) return null;
  return ((atual - anterior) / anterior) * 100;
}

export const iniciais = (n: string) =>
  n.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

export const tx = (id: number) => `TX-${String(id).padStart(6, "0")}`;

export function bytes(b: number | null | undefined) {
  if (b == null) return "—";
  const u = ["B", "KB", "MB", "GB"];
  let i = 0;
  let v = b;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return `${dec(v, 1)} ${u[i]}`;
}

export function duracao(s: number) {
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}min`;
  return `${m}min ${s % 60}s`;
}
