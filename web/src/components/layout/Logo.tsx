import { useId } from "react";

export function Marca({ className = "h-8 w-[42px]" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 88 66" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`m${id}`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="var(--nv-green)" />
          <stop offset=".6" stopColor="var(--nv-green)" stopOpacity=".85" />
          <stop offset="1" stopColor="var(--nv-mint)" />
        </linearGradient>
      </defs>
      <g stroke="var(--nv-green)" strokeWidth="5" strokeLinecap="round">
        <path d="M8 20h14" /><path d="M3 32h16" opacity=".7" /><path d="M8 44h12" opacity=".45" />
      </g>
      <path d="M27 58 L40 14 Q43 6 49 13 L64 33 L72 8 L80 8 L67 50 Q64 58 58 51 L44 32 L36 58 Z" fill={`url(#m${id})`} />
    </svg>
  );
}

export function Logo({ compacto }: { compacto?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <Marca />
      {!compacto && (
        <div className="leading-none">
          <div className="text-[19px] font-extrabold tracking-tight text-forest">Nativus</div>
          <div className="mt-1 text-[9px] font-bold tracking-[0.28em] text-green">PEDIU. CHEGOU.</div>
        </div>
      )}
    </div>
  );
}
