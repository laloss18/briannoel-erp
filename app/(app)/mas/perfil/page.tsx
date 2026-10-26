"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarCheck, ChevronRight, LogOut, Phone, ShieldCheck } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Spinner } from "@/components/ui/spinner";
import { getDataProvider } from "@/lib/data";
import { ROLE_LABELS } from "@/lib/labels";
import { useSession } from "@/lib/session/session-provider";
import { numero } from "@/lib/format";
import { saldoPendienteUsd } from "@/types";

interface ExtrasPromotor {
  asistenciaHoy: boolean;
  conDeuda: number;
}

function esHoy(iso: string): boolean {
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

export default function PerfilPage() {
  const { user, signOut } = useSession();
  const router = useRouter();
  const [extras, setExtras] = useState<ExtrasPromotor | null>(null);

  useEffect(() => {
    if (!user || user.role !== "promotor") return;
    let activo = true;
    getDataProvider()
      .listPedidos()
      .then((pedidos) => {
        if (!activo) return;
        const mios = pedidos.filter((p) => p.promotor_id === user.id && p.deleted_at === null);
        setExtras({
          asistenciaHoy: mios.some((p) => esHoy(p.fecha_pedido)),
          conDeuda: mios.filter((p) => saldoPendienteUsd(p) > 0).length,
        });
      });
    return () => {
      activo = false;
    };
  }, [user]);

  if (!user) return null;

  function cerrarSesion() {
    signOut();
    router.replace("/login");
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Mi perfil" />

      <Card className="flex flex-col items-center gap-3 p-6">
        <Avatar nombre={user.name} size="lg" />
        <div className="flex flex-col items-center">
          <p className="text-xl font-bold text-foreground">{user.name}</p>
          <p className="text-sm text-muted">{ROLE_LABELS[user.role]}</p>
        </div>
      </Card>

      <Card className="divide-y divide-border/60">
        <div className="flex items-center gap-3 p-4">
          <Phone className="h-5 w-5 text-muted" aria-hidden />
          <div className="flex flex-col">
            <p className="text-sm text-muted">Teléfono</p>
            <p className="text-base font-medium text-foreground">{user.phone}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 p-4">
          <ShieldCheck className="h-5 w-5 text-muted" aria-hidden />
          <div className="flex flex-col">
            <p className="text-sm text-muted">Rol</p>
            <p className="text-base font-medium text-foreground">{ROLE_LABELS[user.role]}</p>
          </div>
        </div>
      </Card>

      {user.role === "promotor" ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold text-foreground">Mi desempeño</h2>
          {extras ? (
            <div className="grid grid-cols-2 gap-3">
              <Card className="p-4">
                <p className="text-sm text-muted">Asistencia hoy</p>
                <p className="mt-1 flex items-center gap-1.5 text-xl font-bold text-foreground">
                  <CalendarCheck className="h-5 w-5 text-success" aria-hidden />
                  {extras.asistenciaHoy ? "Activa" : "Sin registros"}
                </p>
              </Card>
              <Card className="p-4">
                <p className="text-sm text-muted">Pedidos con deuda</p>
                <p className="mt-1 text-xl font-bold text-foreground">{numero(extras.conDeuda)}</p>
              </Card>
            </div>
          ) : (
            <Card className="flex h-[92px] items-center justify-center p-4">
              <Spinner />
            </Card>
          )}
          <Link
            href="/pedidos"
            className="flex min-h-12 items-center gap-2 rounded-2xl bg-surface px-4 text-base font-medium text-primary shadow-soft"
          >
            Ver mis pedidos y su estado de deuda
            <ChevronRight className="ml-auto h-5 w-5" aria-hidden />
          </Link>
        </section>
      ) : null}

      <Button variant="danger" size="lg" fullWidth onClick={cerrarSesion}>
        <LogOut className="h-5 w-5" aria-hidden />
        Cerrar sesión
      </Button>
    </div>
  );
}
