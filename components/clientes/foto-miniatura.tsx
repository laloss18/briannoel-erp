import { Store } from "lucide-react";
import { cn } from "@/lib/cn";

export interface FotoMiniaturaProps {
  path: string | null;
  className?: string;
}

/**
 * Miniatura de la foto de fachada. En modo mock solo se conoce la ruta del
 * archivo (sin URL real), por lo que se muestra un marcador según exista o no.
 */
export function FotoMiniatura({ path, className }: FotoMiniaturaProps) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-xl",
        path ? "bg-primary-soft text-primary" : "bg-surface-muted text-muted",
        className,
      )}
      aria-hidden
    >
      <Store className="h-6 w-6" />
    </div>
  );
}
