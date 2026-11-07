import { cn } from "@/lib/utils/cn";
import { getInitials } from "@/lib/utils/format";

const SIZE_CLASSES = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-14 w-14 text-lg",
} as const;

export interface AvatarProps {
  nombre: string;
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
}

export function Avatar({ nombre, size = "md", className }: AvatarProps) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground",
        SIZE_CLASSES[size],
        className,
      )}
      aria-hidden
    >
      {getInitials(nombre)}
    </span>
  );
}
