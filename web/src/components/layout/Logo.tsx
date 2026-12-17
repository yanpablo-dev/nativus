/** Marca do Nativus: quadrado verde com o N em traço contínuo. */
export function Marca({ className = "size-[22px]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect width="24" height="24" rx="5" fill="var(--nv-green)" />
      <path d="M7.5 17V7.4l9 9.2V7" fill="none" stroke="#fff" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <Marca />
      <span className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Nativus</span>
    </div>
  );
}
