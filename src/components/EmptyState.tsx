import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
};

/**
 * Estado vazio padrao do Comanda: icone tinta-300, titulo display,
 * descricao tinta-400 e acao primaria opcional.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center px-6 py-16 text-center",
        className,
      )}
    >
      <Icon
        strokeWidth={2}
        className="h-12 w-12 text-[#C9C2B5]"
        aria-hidden="true"
      />
      <h2 className="mt-4 font-display text-xl font-bold text-foreground">
        {title}
      </h2>
      {description && (
        <p className="mt-2 max-w-sm text-sm text-[#8A8275]">{description}</p>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
