import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { motion, type HTMLMotionProps } from "framer-motion";
import clsx from "clsx";
import { Loader2 } from "lucide-react";

type Variante = "primary" | "secondary" | "ghost" | "danger" | "outline";
type Tamanho = "sm" | "md" | "icon" | "icon-sm";

const VAR: Record<Variante, string> = {
  primary: "bg-green-dark text-white hover:bg-forest shadow-sm",
  secondary: "bg-mint-soft text-green-dark border border-mint-line hover:bg-mint/60",
  outline: "bg-card text-ink border border-line hover:border-line-strong hover:bg-subtle",
  ghost: "text-muted hover:text-ink hover:bg-subtle",
  danger: "bg-danger-bg text-danger border border-danger/15 hover:bg-danger/10",
};
const TAM: Record<Tamanho, string> = {
  sm: "h-8 px-3 text-[12.5px] gap-1.5 rounded-md",
  md: "h-10 px-4 text-[13.5px] gap-2 rounded-md",
  icon: "h-10 w-10 rounded-md",
  "icon-sm": "h-8 w-8 rounded-md",
};

export interface ButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  variante?: Variante;
  tamanho?: Tamanho;
  carregando?: boolean;
  icone?: ReactNode;
  children?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variante = "primary", tamanho = "md", carregando, icone, children, className, disabled, ...rest }, ref,
) {
  return (
    <motion.button
      ref={ref}
      whileTap={{ scale: disabled || carregando ? 1 : 0.97 }}
      transition={{ duration: 0.12 }}
      disabled={disabled || carregando}
      className={clsx(
        "inline-flex select-none items-center justify-center whitespace-nowrap font-semibold transition-colors duration-200 disabled:opacity-50 [&_svg]:size-4",
        VAR[variante], TAM[tamanho], className,
      )}
      {...rest}
    >
      {carregando ? <Loader2 className="animate-spin" /> : icone}
      {children}
    </motion.button>
  );
});

export function IconButton(props: ButtonHTMLAttributes<HTMLButtonElement> & { rotulo: string; children: ReactNode; ativo?: boolean }) {
  const { rotulo, children, className, ativo, ...rest } = props;
  return (
    <button
      aria-label={rotulo}
      title={rotulo}
      className={clsx(
        "relative inline-flex h-10 w-10 items-center justify-center rounded-md text-muted transition-colors duration-200 hover:bg-subtle hover:text-ink [&_svg]:size-[18px]",
        ativo && "bg-subtle text-ink", className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
