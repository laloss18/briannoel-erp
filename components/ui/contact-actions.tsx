import type { ComponentProps } from "react";
import { Phone, MessageCircle, MapPin } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { buildCallUrl, buildWhatsAppUrl, buildMapUrl } from "@/lib/utils/contact";

export interface ContactActionsProps extends ComponentProps<"div"> {
  nombre: string;
  telefono?: string | null;
  latitud?: number | null;
  longitud?: number | null;
  mensajeWhatsApp?: string;
}

export function ContactActions({
  nombre,
  telefono,
  latitud,
  longitud,
  mensajeWhatsApp,
  className,
  ...props
}: ContactActionsProps) {
  const telHref = telefono ? buildCallUrl(telefono) : null;
  const waHref = telefono ? buildWhatsAppUrl(telefono, mensajeWhatsApp) : null;
  const mapaHref = buildMapUrl(latitud, longitud);

  if (!telHref && !waHref && !mapaHref) {
    return null;
  }

  return (
    <div className={cn("flex items-center gap-1.5 sm:gap-2 w-full", className)} {...props}>
      {telHref && (
        <a
          href={telHref}
          aria-label={`Llamar a ${nombre}`}
          className="flex-1 min-w-0 inline-flex min-h-11 items-center justify-center gap-1 sm:gap-1.5 rounded-xl border border-border/80 bg-surface px-1.5 sm:px-2.5 py-2 text-xs font-semibold text-foreground/90 transition-colors hover:bg-surface-muted active:scale-[0.98] shadow-2xs overflow-hidden"
        >
          <Phone className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary shrink-0" aria-hidden="true" />
          <span className="truncate">Llamar</span>
        </a>
      )}
      {waHref && (
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`WhatsApp a ${nombre}`}
          className="flex-1 min-w-0 inline-flex min-h-11 items-center justify-center gap-1 sm:gap-1.5 rounded-xl border border-border/80 bg-surface px-1.5 sm:px-2.5 py-2 text-xs font-semibold text-foreground/90 transition-colors hover:bg-surface-muted active:scale-[0.98] shadow-2xs overflow-hidden"
        >
          <MessageCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-success shrink-0" aria-hidden="true" />
          <span className="truncate tracking-tight sm:tracking-normal">WhatsApp</span>
        </a>
      )}
      {mapaHref && (
        <a
          href={mapaHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Ver mapa de ${nombre}`}
          className="flex-1 min-w-0 inline-flex min-h-11 items-center justify-center gap-1 sm:gap-1.5 rounded-xl border border-border/80 bg-surface px-1.5 sm:px-2.5 py-2 text-xs font-semibold text-foreground/90 transition-colors hover:bg-surface-muted active:scale-[0.98] shadow-2xs overflow-hidden"
        >
          <MapPin className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-warning shrink-0" aria-hidden="true" />
          <span className="truncate">Mapa</span>
        </a>
      )}
    </div>
  );
}
