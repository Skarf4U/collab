import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type SettingsRowProps = {
  label: string;
  value?: ReactNode;
  hint?: string;
  action?: ReactNode;
  children?: ReactNode;
  className?: string;
  isLast?: boolean;
};

export function SettingsRow({
  label,
  value,
  hint,
  action,
  children,
  className,
  isLast = false,
}: SettingsRowProps) {
  return (
    <div
      className={cn(
        "px-5 py-4",
        !isLast && "border-b border-border",
        className,
      )}
    >
      {children ? (
        children
      ) : (
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground">{label}</p>
            {value ? (
              <p className="mt-0.5 text-sm text-muted-foreground">{value}</p>
            ) : null}
            {hint ? (
              <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
            ) : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      )}
    </div>
  );
}
