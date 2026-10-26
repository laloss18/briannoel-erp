import type { ComponentProps } from "react";
import { Phone, MessageCircle, MapPin } from "lucide-react";
import { cn } from "@/lib/cn";
import { urlLlamar, urlWhatsApp, urlMapa } from "@/lib/contacto";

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
  const telHref = telefono ? urlLlamar(telefono) : null;
  const waHref = telefono ? urlWhatsApp(telefono, mensajeWhatsApp) : null;
  const mapaHref = urlMapa(latitud, longitud);

  if (!telHref && !waHref && !mapaHref) {
    return null;
  }

  return (
    <div className={cn("flex items-center gap-2 flex-wrap", className)} {...props}>
      {telHref && (
        <a
          href={telHref}
          aria-label={`Llamar a ${nombre}`}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border/80 bg-surface px-3 py-2 text-xs font-semibold text-foreground/90 transition-colors hover:bg-surface-muted active:scale-[0.98]"
        >
          <Phone className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
          <span>Llamar</span>
        </a>
      )}
      {waHref && (
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`WhatsApp a ${nombre}`}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border/80 bg-surface px-3 py-2 text-xs font-semibold text-foreground/90 transition-colors hover:bg-surface-muted active:scale-[0.98]"
        >
          <MessageCircle className="h-4 w-4 text-success shrink-0" aria-hidden="true" />
          <span>WhatsApp</span>
        </a>
      )}
      {mapaHref && (
        <a
          href={mapaHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Ver mapa de ${nombre}`}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border/80 bg-surface px-3 py-2 text-xs font-semibold text-foreground/90 transition-colors hover:bg-surface-muted active:scale-[0.98]"
        >
          <MapPin className="h-4 w-4 text-warning shrink-0" aria-hidden="true" />
          <span>Mapa</span>
        </a>
      )}
    </div>
  );
}
