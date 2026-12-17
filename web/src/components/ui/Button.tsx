import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import clsx from "clsx";
import { Loader2 } from "lucide-react";

type Variante = "primary" | "secondary" | "ghost" | "danger" | "outline";
type Tamanho = "sm" | "md" | "icon" | "icon-sm";

const VAR: Record<Variante, string> = {
  primary: "bg-green text-white border border-green hover:bg-green-dark hover:border-green-dark",
  secondary: "bg-card text-ink border border-line hover:bg-subtle hover:border-line-strong",
  outline: "bg-card text-ink border border-line hover:bg-subtle hover:border-line-strong",
  ghost: "text-muted border border-transparent hover:text-ink hover:bg-subtle",
  danger: "bg-card text-danger border border-line hover:border-danger/40 hover:bg-danger-bg",
};
const TAM: Record<Tamanho, string> = {
  sm: "h-7 px-2.5 text-[12.5px] gap-1.5 rounded-md [&_svg]:size-3.5",
  md: "h-9 px-3.5 text-[13px] gap-2 rounded-md [&_svg]:size-4",
  icon: "h-9 w-9 rounded-md [&_svg]:size-4",
  "icon-sm": "h-7 w-7 rounded-md [&_svg]:size-3.5",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante;
  tamanho?: Tamanho;
  carregando?: boolean;
  icone?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variante = "primary", tamanho = "md", carregando, icone, children, className, disabled, type = "button", ...rest }, ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || carregando}
      className={clsx(
        "inline-flex select-none items-center justify-center whitespace-nowrap font-medium transition-colors duration-150 disabled:opacity-50",
        VAR[variante], TAM[tamanho], className,
      )}
      {...rest}
    >
      {carregando ? <Loader2 className="animate-spin" /> : icone}
      {children}
    </button>
  );
});

export function IconButton(props: ButtonHTMLAttributes<HTMLButtonElement> & { rotulo: string; children: ReactNode; ativo?: boolean }) {
  const { rotulo, children, className, ativo, type = "button", ...rest } = props;
  return (
    <button
      type={type}
      aria-label={rotulo}
      title={rotulo}
      className={clsx(
        "relative inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors duration-150 hover:bg-subtle hover:text-ink [&_svg]:size-4",
        ativo && "bg-subtle text-ink", className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
