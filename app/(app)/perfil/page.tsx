"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarCheck, ChevronRight, LogOut, Phone, ShieldCheck } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { MfaSecurityCard } from "@/components/profile/mfa-security-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getDataProvider } from "@/lib/data";
import { ROLE_LABELS } from "@/lib/utils/labels";
import { useSession } from "@/lib/session/session-provider";
import { formatNumber } from "@/lib/utils/format";
import { getPendingBalanceUsd } from "@/types";

interface PromoterExtras {
  attendedToday: boolean;
  withDebtCount: number;
}

function isLocalToday(iso: string): boolean {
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
  const [extras, setExtras] = useState<PromoterExtras | null>(null);

  useEffect(() => {
    if (!user || user.role !== "promotor") return;
    let active = true;
    getDataProvider()
      .listPedidos()
      .then((orders) => {
        if (!active) return;
        const ownOrders = orders.filter((p) => p.promotor_id === user.id && p.deleted_at === null);
        setExtras({
          attendedToday: ownOrders.some((p) => isLocalToday(p.fecha_pedido)),
          withDebtCount: ownOrders.filter((p) => getPendingBalanceUsd(p) > 0).length,
        });
      });
    return () => {
      active = false;
    };
  }, [user]);

  if (!user) return null;

  async function handleSignOut() {
    await signOut();
    router.replace("/login");
  }

  return (
    <div className="flex flex-col gap-5 max-w-2xl mx-auto w-full">
      <PageHeader title="Mi perfil" subtitle="Información de usuario y credenciales" />

      <Card className="flex flex-col items-center gap-3 p-6 text-center border border-border/80 bg-surface shadow-card">
        <Avatar nombre={user.name} size="lg" className="border-2 border-primary/20 shadow-soft" />
        <div className="flex flex-col items-center">
          <h2 className="text-xl font-bold text-foreground">{user.name}</h2>
          <p className="text-xs font-semibold text-primary uppercase tracking-wider">{ROLE_LABELS[user.role]}</p>
        </div>
      </Card>

      <Card className="divide-y divide-border/60 p-0 overflow-hidden border border-border/80 bg-surface shadow-card">
        <div className="flex items-center gap-3.5 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <Phone className="h-5 w-5" aria-hidden />
          </div>
          <div className="flex flex-col">
            <p className="text-xs font-semibold text-muted">Teléfono</p>
            <p className="text-base font-semibold text-foreground font-mono tabular-nums">{user.phone}</p>
          </div>
        </div>
        <div className="flex items-center gap-3.5 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-info-soft text-info">
            <ShieldCheck className="h-5 w-5" aria-hidden />
          </div>
          <div className="flex flex-col">
            <p className="text-xs font-semibold text-muted">Rol asignado</p>
            <p className="text-base font-semibold text-foreground">{ROLE_LABELS[user.role]}</p>
          </div>
        </div>
      </Card>

      <MfaSecurityCard />

      {user.role === "promotor" ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-base font-bold text-foreground">Mi desempeño</h2>
          {extras ? (
            <div className="grid grid-cols-2 gap-3">
              <Card className="p-4 border border-border/80 bg-surface shadow-card">
                <p className="text-xs font-semibold text-muted">Asistencia hoy</p>
                <p className="mt-1 flex items-center gap-1.5 text-lg font-bold text-foreground">
                  <CalendarCheck className="h-5 w-5 text-success" aria-hidden />
                  {extras.attendedToday ? "Activa" : "Sin registros"}
                </p>
              </Card>
              <Card className="p-4">
                <p className="text-xs font-semibold text-muted">Pedidos con deuda</p>
                <p className="mt-1 text-lg font-bold text-foreground font-mono tabular-nums">{formatNumber(extras.withDebtCount)}</p>
              </Card>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <Skeleton className="h-[92px] rounded-2xl w-full" />
              <Skeleton className="h-[92px] rounded-2xl w-full" />
            </div>
          )}
          <Link
            href="/pedidos"
            className="flex min-h-[48px] items-center gap-2 rounded-2xl border border-border bg-surface px-4 py-3 text-sm font-semibold text-primary hover:border-border-strong hover:bg-surface-hover transition-colors cursor-pointer"
          >
            <span>Ver mis pedidos y su estado de deuda</span>
            <ChevronRight className="ml-auto h-5 w-5 shrink-0" aria-hidden />
          </Link>
        </section>
      ) : null}

      <Button variant="danger" size="lg" fullWidth onClick={handleSignOut} className="rounded-2xl min-h-[48px]">
        <LogOut className="h-5 w-5 mr-1" aria-hidden />
        Cerrar sesión
      </Button>

      <p className="text-center text-xs text-muted pb-2">
        Sistema de uso interno corporativo — actividad sujeta a auditoría. Soporte TI:
        soporte@briannoel.com
      </p>
    </div>
  );
}
