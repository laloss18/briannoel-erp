import { Store } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface PhotoThumbnailProps {
  path: string | null;
  className?: string;
}

/**
 * Facade photo thumbnail placeholder.
 * Renders a visual indicator based on whether a storage path is present.
 */
export function PhotoThumbnail({ path, className }: PhotoThumbnailProps) {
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

export type FotoMiniaturaProps = PhotoThumbnailProps;
export const FotoMiniatura = PhotoThumbnail;
